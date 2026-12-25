package com.ansiom.api.mail;

import com.ansiom.api.common.Lang;
import jakarta.mail.internet.AddressException;
import jakarta.mail.internet.InternetAddress;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.jsoup.Jsoup;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.core.io.ClassPathResource;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.util.HtmlUtils;

/**
 * Sends the emails in {@code templates/mail}. The first line of a template is the subject, the rest
 * is HTML. Values replace {@code {{name}}} and are always escaped.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class Mailer {
  static final String SENDER = "Ansiom Technologies";
  private static final String LINE = "@@LINE@@";

  private final EmailSender sender;
  private final ApplicationEventPublisher events;

  public record Later(String template, Lang lang, String to, Map<String, String> values) {}

  /**
   * Sends once the current transaction is saved. For account emails, which people can ask for
   * again; enquiry emails use the outbox instead.
   */
  public void sendLater(String template, Lang lang, String to, Map<String, String> values) {
    events.publishEvent(new Later(template, lang, to, values));
  }

  @Async
  @TransactionalEventListener
  public void onLater(Later mail) {
    try {
      send(null, mail.template(), mail.lang(), mail.to(), null, mail.values());
    } catch (EmailFailure e) {
      log.error("Email {} could not be sent: {}", mail.template(), e.getMessage());
    }
  }

  /** {@code id} must stay the same when one email is tried again. */
  public void send(
      String id, String template, Lang lang, String to, String replyTo, Map<String, String> values)
      throws EmailFailure {
    String[] parts = load(template + "_" + lang + ".html").split("\n", 2);
    String subject = fill(parts[0], values, false).replaceAll("\\s+", " ").trim();
    String html = fill(parts[1], values, true);
    sender.send(new EmailSender.Email(id, to, usable(replyTo), subject, html, plainText(html)));
  }

  /** The address was typed by a visitor; a strange one must not stop the email itself. */
  private static String usable(String replyTo) {
    try {
      if (replyTo != null) {
        new InternetAddress(replyTo, true).validate();
      }
      return replyTo;
    } catch (AddressException e) {
      log.warn("Ignored an unusable reply address");
      return null;
    }
  }

  static String fill(String text, Map<String, String> values, boolean escape) {
    String result = text;
    for (Map.Entry<String, String> e : values.entrySet()) {
      // Braces in a value are broken up so it can never act as another placeholder.
      String value = e.getValue().replace("{{", "{ {");
      String safe = escape ? HtmlUtils.htmlEscape(value, "UTF-8").replace("\n", "<br>") : value;
      result = result.replace("{{" + e.getKey() + "}}", safe);
    }
    return result;
  }

  static String plainText(String html) {
    var doc = Jsoup.parse(html);
    doc.select("a[href^=http]").forEach(a -> a.text(a.text() + ": " + a.attr("href")));
    doc.select("br").forEach(br -> br.after(LINE));
    doc.select("p, h1").forEach(block -> block.appendText(LINE + LINE));
    return doc.text().replaceAll(" *" + LINE + " *", "\n").trim();
  }

  private static String load(String file) {
    try {
      return new ClassPathResource("templates/mail/" + file)
          .getContentAsString(StandardCharsets.UTF_8)
          .replace("\r", "");
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }
}
