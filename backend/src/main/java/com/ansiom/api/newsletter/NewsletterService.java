package com.ansiom.api.newsletter;

import com.ansiom.api.audit.AuditService;
import com.ansiom.api.common.Csv;
import com.ansiom.api.common.Lang;
import com.ansiom.api.common.PageResponse;
import com.ansiom.api.common.Tokens;
import com.ansiom.api.common.error.ApiException;
import com.ansiom.api.config.AppProperties;
import com.ansiom.api.mail.Mailer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Sign-ups count only after the person clicks the link in the confirmation email. */
@Service
@RequiredArgsConstructor
public class NewsletterService {
  private static final String CONFIRM = "newsletter-confirm";
  private static final String UNSUBSCRIBE = "newsletter-unsubscribe";

  private final JdbcClient jdbc;
  private final Mailer mailer;
  private final AuditService audit;
  private final AppProperties props;

  public record Subscriber(
      long id,
      String email,
      Lang locale,
      Instant consentAt,
      Instant confirmedAt,
      Instant unsubscribedAt) {}

  @Transactional
  public void subscribe(String email, Lang lang) {
    String address = email.trim();
    // Returns no row for someone already subscribed, who needs no new email.
    jdbc.sql(
            """
            insert into newsletter_subscribers as s (email, locale, consent_at)
            values (:email, :locale, now())
            on conflict (lower(email)) do update
               set locale = excluded.locale, consent_at = now(), updated_at = now()
             where s.confirmed_at is null or s.unsubscribed_at is not null
            returning id\
            """)
        .param("email", address)
        .param("locale", lang.name())
        .query(Long.class)
        .optional()
        .ifPresent(
            id -> mailer.sendLater(CONFIRM, lang, address, Map.of("link", link(CONFIRM, id))));
  }

  @Transactional
  public void confirm(String token) {
    jdbc.sql(
            """
            update newsletter_subscribers
               set confirmed_at = now(), unsubscribed_at = null, updated_at = now() where id = ?\
            """)
        .param(readToken(CONFIRM, token))
        .update();
  }

  @Transactional
  public void unsubscribe(String token) {
    jdbc.sql(
            """
            update newsletter_subscribers
               set unsubscribed_at = now(), updated_at = now() where id = ?\
            """)
        .param(readToken(UNSUBSCRIBE, token))
        .update();
  }

  @Transactional(readOnly = true)
  public PageResponse<Subscriber> list(Pageable page) {
    List<Subscriber> items =
        jdbc.sql("select * from newsletter_subscribers order by id desc limit ? offset ?")
            .params(page.getPageSize(), page.getOffset())
            .query((row, i) ->
                new Subscriber(
                    row.getLong("id"),
                    row.getString("email"),
                    Lang.valueOf(row.getString("locale")),
                    instant(row.getTimestamp("consent_at")),
                    instant(row.getTimestamp("confirmed_at")),
                    instant(row.getTimestamp("unsubscribed_at"))))
            .list();
    long total = jdbc.sql("select count(*) from newsletter_subscribers").query(Long.class).single();
    int pages = (int) Math.ceilDiv(total, page.getPageSize());
    return new PageResponse<>(items, page.getPageNumber(), page.getPageSize(), total, pages);
  }

  /** Active subscribers only, each with an unsubscribe link to put into the mailing. */
  @Transactional
  public byte[] export() {
    Csv csv = new Csv().row(List.of("Email", "Language", "Unsubscribe link"));
    List<List<String>> rows =
        jdbc.sql(
                """
                select id, email, locale from newsletter_subscribers
                 where confirmed_at is not null and unsubscribed_at is null order by id\
                """)
            .query((row, i) ->
                List.of(
                    Csv.safe(row.getString("email")),
                    row.getString("locale"),
                    link(UNSUBSCRIBE, row.getLong("id"))))
            .list();
    rows.forEach(csv::row);
    audit.record("EXPORT", "newsletter", null, Map.of("rows", rows.size()));
    return csv.bytes();
  }

  @Transactional
  public void delete(long id) {
    int rows = jdbc.sql("delete from newsletter_subscribers where id = ?").param(id).update();
    if (rows == 0) {
      throw ApiException.notFound("subscriber");
    }
    audit.record("DELETE", "newsletter", id, null);
  }

  private static Instant instant(Timestamp time) {
    return time == null ? null : time.toInstant();
  }

  private String link(String purpose, long id) {
    String page = purpose.equals(CONFIRM) ? "confirm" : "unsubscribe";
    return props.siteUrl() + "/newsletter/" + page + "?token=" + id + "." + sign(purpose, id);
  }

  /** The purpose is part of the signature, so one kind of link cannot be used as the other. */
  private String sign(String purpose, long id) {
    return Tokens.hmac(props.jwtSecret(), purpose + ":" + id);
  }

  private long readToken(String purpose, String token) {
    String[] parts = token.split("\\.", 2);
    if (parts.length == 2 && parts[0].matches("\\d{1,18}")) {
      long id = Long.parseLong(parts[0]);
      byte[] expected = sign(purpose, id).getBytes(StandardCharsets.UTF_8);
      if (MessageDigest.isEqual(expected, parts[1].getBytes(StandardCharsets.UTF_8))) {
        return id;
      }
    }
    throw ApiException.invalid("token", "This link is not valid");
  }
}
