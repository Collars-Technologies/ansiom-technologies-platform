package com.ansiom.api.enquiry;

import com.ansiom.api.common.Lang;
import com.ansiom.api.common.PhoneNumbers;
import com.ansiom.api.common.error.ApiException;
import com.ansiom.api.config.AppProperties;
import com.ansiom.api.mail.EmailFailure;
import com.ansiom.api.mail.Mailer;
import com.ansiom.api.settings.SettingsService;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ScheduledFuture;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.stereotype.Component;
import org.springframework.transaction.TransactionException;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Enquiry emails are first stored with the enquiry, then sent from here with retries. A mail outage
 * can therefore delay an email but never lose an enquiry.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class EmailOutbox {
  private static final String TO_SALES = "enquiry-sales";
  private static final String TO_CUSTOMER = "enquiry-customer";

  /** The last attempt is about 17 hours after the first, longer than most outages. */
  private static final int MAX_ATTEMPTS = 10;

  private static final Duration DATABASE_PAUSE = Duration.ofMinutes(1);
  private static final int BATCH = 10;
  private static final int MAX_ERROR = 500;

  private final JdbcClient jdbc;
  private final EnquiryRepository enquiries;
  private final SettingsService settings;
  private final Mailer mailer;
  private final AppProperties props;
  private final TaskScheduler timer;
  private final ApplicationEventPublisher events;
  private ScheduledFuture<?> next;

  record Queued() {}

  public record EmailState(
      long id,
      boolean toSales,
      String recipient,
      String status,
      int attempts,
      String lastError,
      Instant sentAt,
      Instant nextAttemptAt) {}

  record Due(long id, long enquiryId, String template, String recipient, int attempts) {}

  /** Call inside the transaction that stores the enquiry. */
  void add(Enquiry e) {
    String inbox = props.email().enquiryInbox();
    insert(e.getId(), TO_SALES, inbox.isBlank() ? settings.get("sales_inbox") : inbox);
    if (e.getEmail() != null) {
      insert(e.getId(), TO_CUSTOMER, e.getEmail());
    }
    events.publishEvent(new Queued());
  }

  private void insert(long enquiryId, String template, String recipient) {
    jdbc.sql("insert into email_outbox (enquiry_id, template, recipient) values (?, ?, ?)")
        .params(enquiryId, template, recipient)
        .update();
  }

  /** Looks at the database only when an email is due, so an idle database can go to sleep. */
  @EventListener(ApplicationReadyEvent.class)
  public void start() {
    timer.schedule(this::work, Instant.now());
  }

  @TransactionalEventListener
  public void onQueued(Queued event) {
    timer.schedule(this::work, Instant.now());
  }

  /** Sends what is due and comes back when the next email is. */
  private synchronized void work() {
    Instant again;
    try {
      sendDue();
      again =
          jdbc.sql("select min(next_attempt_at) as due from email_outbox where status = 'PENDING'")
              .query((row, i) -> Optional.ofNullable(row.getTimestamp("due")))
              .single()
              .map(Timestamp::toInstant)
              .orElse(null);
    } catch (DataAccessException | TransactionException e) {
      log.warn("The email outbox could not be read: {}", e.getMessage());
      again = Instant.now().plus(DATABASE_PAUSE);
    }
    if (next != null) {
      next.cancel(false);
    }
    next = again == null ? null : timer.schedule(this::work, again.plusSeconds(1));
  }

  /** The emails of one enquiry, newest first. */
  List<EmailState> of(long enquiryId) {
    return jdbc.sql(
            """
            select id, template = 'enquiry-sales' as to_sales, recipient, status, attempts,
                   last_error, sent_at, next_attempt_at
              from email_outbox where enquiry_id = ? order by id desc\
            """)
        .param(enquiryId)
        .query((row, i) -> {
          Timestamp sent = row.getTimestamp("sent_at");
          boolean waiting = row.getString("status").equals("PENDING");
          return new EmailState(
              row.getLong("id"),
              row.getBoolean("to_sales"),
              row.getString("recipient"),
              row.getString("status"),
              row.getInt("attempts"),
              row.getString("last_error"),
              sent == null ? null : sent.toInstant(),
              waiting ? row.getTimestamp("next_attempt_at").toInstant() : null);
        })
        .list();
  }

  /** Starts over with an email that was given up or is waiting. Sent emails are left alone. */
  void retry(long enquiryId, long emailId) {
    int changed =
        jdbc.sql(
                """
                update email_outbox set status = 'PENDING', attempts = 0, next_attempt_at = now()
                 where id = ? and enquiry_id = ? and status <> 'SENT'\
                """)
            .params(emailId, enquiryId)
            .update();
    if (changed == 0) {
      throw ApiException.conflict("ALREADY_SENT", "This email was already sent");
    }
    events.publishEvent(new Queued());
  }

  public void sendDue() {
    List<Due> batch;
    do {
      batch = claim();
      batch.forEach(this::deliver);
    } while (batch.size() == BATCH);
  }

  /**
   * Takes the next emails and sets their retry time first, waiting 2, 4, 8... minutes. If the
   * server stops halfway, they are simply tried again later.
   */
  private List<Due> claim() {
    return jdbc.sql(
            """
            update email_outbox
               set attempts = attempts + 1,
                   next_attempt_at = now() + interval '1 minute' * power(2, attempts + 1)
             where id in (select id from email_outbox
                           where status = 'PENDING' and next_attempt_at <= now()
                           order by next_attempt_at limit :batch
                             for update skip locked)
            returning id, enquiry_id, template, recipient, attempts\
            """)
        .param("batch", BATCH)
        .query(Due.class)
        .list();
  }

  private void deliver(Due due) {
    String id = "enquiry-email-" + due.id();
    try {
      Enquiry e = enquiries.findById(due.enquiryId()).orElseThrow();
      if (due.template().equals(TO_SALES)) {
        mailer.send(id, TO_SALES, Lang.en, due.recipient(), e.getEmail(), salesValues(e));
      } else {
        mailer.send(id, TO_CUSTOMER, e.getLocale(), due.recipient(), null, customerValues(e));
      }
      jdbc.sql("update email_outbox set status = 'SENT', sent_at = now() where id = ?")
          .param(due.id())
          .update();
    } catch (EmailFailure e) {
      boolean giveUp = e.isPermanent() || due.attempts() >= MAX_ATTEMPTS;
      log.warn("Email {} failed, attempt {}: {}", due.id(), due.attempts(), e.getMessage());
      String error = String.valueOf(e.getMessage());
      jdbc.sql("update email_outbox set status = ?, last_error = ? where id = ?")
          .params(
              giveUp ? "FAILED" : "PENDING",
              error.substring(0, Math.min(error.length(), MAX_ERROR)),
              due.id())
          .update();
    }
  }

  private Map<String, String> salesValues(Enquiry e) {
    return Map.ofEntries(
        Map.entry("reference", e.getReference()),
        Map.entry("name", e.getName()),
        Map.entry("phone", PhoneNumbers.display(e.getPhone())),
        Map.entry("tel", e.getPhone()),
        Map.entry("whatsapp", e.getPhone().substring(1)),
        Map.entry("email", orDash(e.getEmail())),
        Map.entry("city", orDash(e.getCity())),
        Map.entry("machine", orDash(e.getMachineLabel())),
        Map.entry("material", orDash(e.getMaterial())),
        Map.entry("message", orDash(e.getMessage())),
        Map.entry("source", orDash(e.getSourcePage())),
        Map.entry("link", props.siteUrl() + "/admin/enquiries/" + e.getId()));
  }

  /**
   * Nothing the visitor typed goes into this email. Otherwise anyone could use the form to send
   * their own text to a stranger's address in our name.
   */
  private Map<String, String> customerValues(Enquiry e) {
    String phone = settings.get("phone");
    return Map.of(
        "reference", e.getReference(),
        "phone", PhoneNumbers.display(phone),
        "tel", phone,
        "whatsapp", settings.get("whatsapp").replace("+", ""));
  }

  private static String orDash(String value) {
    return value == null ? "-" : value;
  }
}
