package com.ansiom.api;

import com.ansiom.api.security.RefreshTokenRepository;
import com.ansiom.api.user.Role;
import com.ansiom.api.user.User;
import com.ansiom.api.user.UserRepository;
import com.icegreen.greenmail.util.GreenMail;
import com.icegreen.greenmail.util.ServerSetup;
import com.jayway.jsonpath.JsonPath;
import jakarta.mail.Message;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import jakarta.servlet.http.Cookie;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.ServerSocket;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.json.JsonMapper;

/** Starts the real application once, with a real PostgreSQL and a fake mail server. */
@SpringBootTest
@AutoConfigureMockMvc
public abstract class IntegrationTest {
  protected static final String PASSWORD = "correct horse battery";
  private static final PostgreSQLContainer DATABASE = new PostgreSQLContainer("postgres:18-alpine");
  protected static final GreenMail MAIL =
      new GreenMail(new ServerSetup(freePort(), "127.0.0.1", ServerSetup.PROTOCOL_SMTP));
  protected static final FakeWebsite WEBSITE = new FakeWebsite();
  protected static final Path MEDIA = temporaryFolder();
  private static final AtomicInteger VISITOR = new AtomicInteger();

  static {
    DATABASE.start();
    MAIL.start();
  }

  @Autowired protected MockMvc mvc;
  @Autowired protected JsonMapper json;
  @Autowired protected JdbcClient jdbc;
  @Autowired protected UserRepository users;
  @Autowired protected RefreshTokenRepository refreshTokens;
  @Autowired protected PasswordEncoder encoder;

  /** Visitor address. Each test gets its own, so rate limits do not leak between tests. */
  protected String ip;

  /** A fixed port, so the mail server can be stopped and started again during a test. */
  private static int freePort() {
    try (ServerSocket socket = new ServerSocket(0)) {
      return socket.getLocalPort();
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  private static Path temporaryFolder() {
    try {
      return Files.createTempDirectory("media-test");
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry registry) {
    registry.add("DB_URL", DATABASE::getJdbcUrl);
    registry.add("DB_USER", DATABASE::getUsername);
    registry.add("DB_PASSWORD", DATABASE::getPassword);
    registry.add("SMTP_HOST", () -> "127.0.0.1");
    registry.add("SMTP_PORT", () -> MAIL.getSmtp().getPort());
    registry.add("JWT_SECRET", () -> "dGVzdC1vbmx5LXNlY3JldC10ZXN0LW9ubHktc2VjcmV0LTEyMzQ=");
    registry.add("SWAGGER_ENABLED", () -> "true");
    registry.add("SITE_URL", WEBSITE::address);
    registry.add("REVALIDATE_URL", () -> WEBSITE.address() + "/api/revalidate");
    registry.add("REVALIDATE_SECRET", () -> FakeWebsite.SECRET);
    registry.add("MEDIA_LOCAL_PATH", MEDIA::toString);
  }

  @BeforeEach
  void newVisitor() {
    int n = VISITOR.incrementAndGet();
    ip = "10.0." + n / 250 + "." + (n % 250 + 1);
  }

  /** A response with short ways to look inside. */
  public record Reply(int status, String body, MockHttpServletResponse raw) {
    public <T> T read(String path) {
      return JsonPath.read(body, path);
    }

    public long id() {
      return number("$.id");
    }

    public long number(String path) {
      return JsonPath.<Number>read(body, path).longValue();
    }

    public Cookie cookie() {
      return raw.getCookie("at_refresh");
    }
  }

  protected Reply get(String path, String token) {
    return call(HttpMethod.GET, path, token, null);
  }

  protected Reply get(String path) {
    return get(path, null);
  }

  protected Reply post(String path, String token, Object body) {
    return call(HttpMethod.POST, path, token, body);
  }

  protected Reply put(String path, String token, Object body) {
    return call(HttpMethod.PUT, path, token, body);
  }

  protected Reply delete(String path, String token) {
    return call(HttpMethod.DELETE, path, token, null);
  }

  /** {@code body} may be JSON text or any object. */
  protected Reply call(
      HttpMethod method, String path, String token, Object body, Cookie... cookies) {
    var request =
        MockMvcRequestBuilders.request(method, URI.create("/api/v1" + path))
            .with(r -> {
              r.setRemoteAddr(ip);
              return r;
            });
    if (token != null) {
      request.header("Authorization", "Bearer " + token);
    }
    if (body != null) {
      request
          .contentType(MediaType.APPLICATION_JSON)
          .content(body instanceof String s ? s : json.writeValueAsString(body));
    }
    if (cookies.length > 0) {
      request.cookie(cookies);
    }
    return send(request);
  }

  protected Reply send(
      org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request) {
    try {
      MockHttpServletResponse response = mvc.perform(request).andReturn().getResponse();
      response.setCharacterEncoding("UTF-8");
      return new Reply(response.getStatus(), response.getContentAsString(), response);
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  protected User newUser(Role role) {
    User user = new User();
    user.setEmail(UUID.randomUUID() + "@staff.test");
    user.setFullName("Test " + role);
    user.setRole(role);
    user.setPasswordHash(encoder.encode(PASSWORD));
    return users.save(user);
  }

  protected Reply login(String email, String password) {
    return post("/auth/login", null, java.util.Map.of("email", email, "password", password));
  }

  protected String tokenFor(User user) {
    return login(user.getEmail(), PASSWORD).read("$.accessToken");
  }

  /** Access token of a new staff member with this role. */
  protected String signIn(Role role) {
    return tokenFor(newUser(role));
  }

  protected static List<MimeMessage> mailsTo(String address) {
    return Arrays.stream(MAIL.getReceivedMessages())
        .filter(m -> {
          try {
            return m.getRecipients(Message.RecipientType.TO)[0].toString().equals(address);
          } catch (MessagingException e) {
            throw new IllegalStateException(e);
          }
        })
        .toList();
  }

  /** Waits for an email that is sent in the background. */
  protected static MimeMessage awaitMail(String address) {
    long end = System.nanoTime() + 10_000_000_000L;
    while (System.nanoTime() < end) {
      List<MimeMessage> found = mailsTo(address);
      if (!found.isEmpty()) {
        return found.getLast();
      }
      try {
        Thread.sleep(50);
      } catch (InterruptedException e) {
        throw new IllegalStateException(e);
      }
    }
    throw new AssertionError("No email arrived for " + address);
  }

  /** All text parts of an email, decoded. */
  protected static String text(jakarta.mail.Part part) {
    try {
      if (part.getContent() instanceof jakarta.mail.Multipart parts) {
        StringBuilder all = new StringBuilder();
        for (int i = 0; i < parts.getCount(); i++) {
          all.append(text(parts.getBodyPart(i)));
        }
        return all.toString();
      }
      return part.getContent().toString();
    } catch (IOException | MessagingException e) {
      throw new IllegalStateException(e);
    }
  }
}
