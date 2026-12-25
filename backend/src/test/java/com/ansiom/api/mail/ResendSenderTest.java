package com.ansiom.api.mail;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import com.ansiom.api.config.AppProperties;
import com.ansiom.api.mail.EmailSender.Email;
import com.sun.net.httpserver.HttpServer;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Talks to a small stand-in for resend.com on this computer. */
class ResendSenderTest {
  private static final Email EMAIL =
      new Email("enquiry-email-7", "a@b.test", "c@d.test", "Hi", "<p>Hi</p>", "Hi");

  private HttpServer server;
  private ResendSender sender;
  private volatile int status = 200;
  private volatile long delay;
  private volatile String body;
  private volatile String idempotencyKey;
  private volatile String authorization;

  @BeforeEach
  void start() throws Exception {
    server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
    server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
    server.createContext(
        "/emails",
        exchange -> {
          body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
          idempotencyKey = exchange.getRequestHeaders().getFirst("Idempotency-Key");
          authorization = exchange.getRequestHeaders().getFirst("Authorization");
          try {
            Thread.sleep(delay);
          } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
          }
          String text = status == 200 ? "{\"id\":\"1\"}" : "{\"name\":\"n\",\"message\":\"why\"}";
          byte[] answer = text.getBytes(StandardCharsets.UTF_8);
          exchange.getResponseHeaders().add("Content-Type", "application/json");
          exchange.sendResponseHeaders(status, answer.length);
          exchange.getResponseBody().write(answer);
          exchange.close();
        });
    server.start();
    String url = "http://localhost:" + server.getAddress().getPort();
    var email =
        new AppProperties.Email(
            AppProperties.EmailProvider.RESEND, "from@a.test", "", url, "test-key");
    sender =
        new ResendSender(
            new AppProperties("", null, "", 1, 1, true, email, null, null, "", null, null));
  }

  @AfterEach
  void stop() {
    server.stop(0);
  }

  @Test
  void sendsTheEmailWithAKeyAgainstDuplicates() {
    sender.send(EMAIL);
    assertThat(authorization).isEqualTo("Bearer test-key");
    assertThat(idempotencyKey).isEqualTo("enquiry-email-7");
    assertThat(body)
        .contains("Ansiom Technologies <from@a.test>", "\"a@b.test\"", "\"reply_to\":\"c@d.test\"");
  }

  @ParameterizedTest
  @CsvSource({"400,true", "422,true", "401,false", "403,false", "429,false", "500,false"})
  void onlyAWrongEmailIsGivenUp(int answer, boolean permanent) {
    status = answer;
    EmailFailure failure = failure();
    assertThat(failure.isPermanent()).isEqualTo(permanent);
    assertThat(failure).hasMessage("Resend answered " + answer + ": n, why");
  }

  @Test
  void slowAnswerAndOutageAreTriedAgain() {
    delay = 11_000;
    assertThat(failure().isPermanent()).isFalse();
    server.stop(0);
    assertThat(failure().isPermanent()).isFalse();
  }

  private EmailFailure failure() {
    return catchThrowableOfType(EmailFailure.class, () -> sender.send(EMAIL));
  }
}
