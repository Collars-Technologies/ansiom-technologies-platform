package com.ansiom.api.mail;

import com.ansiom.api.common.web.HttpClients;
import com.ansiom.api.config.AppProperties;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/** Sends through the web address of resend.com. Works where mail server ports are blocked. */
@Component
@ConditionalOnProperty(name = "app.email.provider", havingValue = "resend")
class ResendSender implements EmailSender {
  private final RestClient http = HttpClients.create();
  private final AppProperties.Email settings;

  ResendSender(AppProperties props) {
    settings = props.email();
    if (settings.resendApiKey().isBlank()) {
      throw new IllegalStateException("EMAIL_PROVIDER=resend needs RESEND_API_KEY");
    }
  }

  private record Problem(String name, String message) {}

  @Override
  public void send(Email email) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("from", Mailer.SENDER + " <" + settings.from() + ">");
    body.put("to", List.of(email.to()));
    body.put("subject", email.subject());
    body.put("html", email.html());
    body.put("text", email.text());
    if (email.replyTo() != null) {
      body.put("reply_to", email.replyTo());
    }
    try {
      http.post()
          .uri(settings.resendUrl() + "/emails")
          .headers(h -> {
            h.setBearerAuth(settings.resendApiKey());
            // Resend sends an email with a known key only once within 24 hours.
            if (email.id() != null) {
              h.set("Idempotency-Key", email.id());
            }
          })
          .contentType(MediaType.APPLICATION_JSON)
          .body(body)
          .retrieve()
          .toBodilessEntity();
    } catch (RestClientResponseException e) {
      HttpStatusCode status = e.getStatusCode();
      // 400 and 422 mean that this email itself is wrong. Everything else can get better: a wrong
      // key is replaced, a limit ends, an outage passes.
      boolean permanent = status.value() == 400 || status.value() == 422;
      throw new EmailFailure("Resend answered " + status.value() + reason(e), permanent, e);
    } catch (RestClientException e) {
      throw new EmailFailure("Resend could not be reached", false, e);
    }
  }

  private static String reason(RestClientResponseException e) {
    try {
      Problem problem = e.getResponseBodyAs(Problem.class);
      return problem == null ? "" : ": " + problem.name() + ", " + problem.message();
    } catch (RuntimeException unreadable) {
      return "";
    }
  }
}
