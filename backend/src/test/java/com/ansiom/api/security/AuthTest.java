package com.ansiom.api.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.ansiom.api.IntegrationTest;
import com.ansiom.api.user.Role;
import com.ansiom.api.user.User;
import jakarta.servlet.http.Cookie;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

class AuthTest extends IntegrationTest {
  @Test
  void loginReturnsAccessTokenAndKeepsRefreshTokenInSafeCookie() {
    User user = newUser(Role.SALES);
    Reply reply = login(user.getEmail().toUpperCase(java.util.Locale.ROOT), PASSWORD);
    assertThat(reply.status()).isEqualTo(200);
    assertThat(reply.raw().getHeader("Set-Cookie"))
        .contains("HttpOnly", "Secure", "SameSite=Strict", "Path=/api/v1/auth");
    assertThat(reply.body()).doesNotContain(reply.cookie().getValue(), "passwordHash");
    Reply me = get("/auth/me", reply.read("$.accessToken"));
    assertThat(me.<String>read("$.role")).isEqualTo("SALES");
  }

  @Test
  void wrongPasswordAndUnknownEmailLookTheSame() {
    Reply wrong = login(newUser(Role.SALES).getEmail(), "not the password");
    Reply unknown = login("nobody@staff.test", "not the password");
    assertThat(wrong.status()).isEqualTo(401);
    assertThat(unknown.status()).isEqualTo(401);
    assertThat(wrong.<String>read("$.title")).isEqualTo(unknown.<String>read("$.title"));
    assertThat(wrong.<String>read("$.code")).isEqualTo("INVALID_CREDENTIALS");
  }

  @Test
  void fiveWrongPasswordsLockTheAccount() {
    User user = newUser(Role.SALES);
    for (int i = 0; i < 5; i++) {
      login(user.getEmail(), "wrong password");
    }
    assertThat(login(user.getEmail(), PASSWORD).status()).isEqualTo(401);
    jdbc.sql("update users set locked_until = now() - interval '1 second' where id = ?")
        .param(user.getId())
        .update();
    assertThat(login(user.getEmail(), PASSWORD).status()).isEqualTo(200);
  }

  @Test
  void severalSignInsAtTheSameMomentAllWork() {
    User user = newUser(Role.SALES);
    login(user.getEmail(), "wrong password");
    List<Integer> answers =
        IntStream.range(0, 4)
            .mapToObj(
                i -> CompletableFuture.supplyAsync(() -> login(user.getEmail(), PASSWORD).status()))
            .toList()
            .stream()
            .map(CompletableFuture::join)
            .toList();
    assertThat(answers).containsOnly(200);
  }

  @Test
  void tooManyLoginAttemptsFromOneAddressAreRefused() {
    for (int i = 0; i < 10; i++) {
      login("nobody@staff.test", "x");
    }
    Reply reply = login("nobody@staff.test", "x");
    assertThat(reply.status()).isEqualTo(429);
    assertThat(reply.<String>read("$.code")).isEqualTo("RATE_LIMITED");
  }

  @Test
  void refreshReplacesTheTokenAndReuseEndsTheSession() {
    Cookie first = login(newUser(Role.SALES).getEmail(), PASSWORD).cookie();
    Reply second = refresh(first);
    assertThat(second.status()).isEqualTo(200);
    assertThat(second.cookie().getValue()).isNotEqualTo(first.getValue());

    // Immediately reused, as two browser tabs would: refused, but the session survives.
    assertThat(refresh(first).status()).isEqualTo(401);
    Reply third = refresh(second.cookie());
    assertThat(third.status()).isEqualTo(200);

    // Reused later, as a thief would: every token of this sign-in stops working.
    jdbc.sql(
            "update refresh_tokens set rotated_at = now() - interval '1 minute' where rotated_at is not null")
        .update();
    assertThat(refresh(first).status()).isEqualTo(401);
    assertThat(refresh(third.cookie()).status()).isEqualTo(401);
  }

  @Test
  void logoutCancelsTheRefreshToken() {
    Cookie cookie = login(newUser(Role.SALES).getEmail(), PASSWORD).cookie();
    Reply out = call(HttpMethod.POST, "/auth/logout", null, null, cookie);
    assertThat(out.status()).isEqualTo(204);
    assertThat(out.cookie().getMaxAge()).isZero();
    assertThat(refresh(cookie).status()).isEqualTo(401);
  }

  @Test
  void forgottenPasswordCanBeResetOnceByEmail() {
    User user = newUser(Role.CONTENT);
    String oldToken = tokenFor(user);
    assertThat(post("/auth/forgot-password", null, Map.of("email", "nobody@staff.test")).status())
        .isEqualTo(202);
    assertThat(post("/auth/forgot-password", null, Map.of("email", user.getEmail())).status())
        .isEqualTo(202);
    Matcher link = Pattern.compile("token=([\\w-]+)").matcher(text(awaitMail(user.getEmail())));
    assertThat(link.find()).isTrue();

    Map<String, String> tooShort = Map.of("token", link.group(1), "password", "short");
    assertThat(post("/auth/reset-password", null, tooShort).status()).isEqualTo(400);
    Map<String, String> good = Map.of("token", link.group(1), "password", "a brand new password");
    assertThat(post("/auth/reset-password", null, good).status()).isEqualTo(204);
    assertThat(post("/auth/reset-password", null, good).status()).isEqualTo(400);

    assertThat(get("/auth/me", oldToken).status()).isEqualTo(401);
    assertThat(login(user.getEmail(), PASSWORD).status()).isEqualTo(401);
    assertThat(login(user.getEmail(), "a brand new password").status()).isEqualTo(200);
  }

  @Test
  void changingThePasswordSignsOutOtherDevices() {
    User user = newUser(Role.SALES);
    Reply here = login(user.getEmail(), PASSWORD);
    Reply elsewhere = login(user.getEmail(), PASSWORD);
    String token = here.read("$.accessToken");
    Map<String, String> wrong =
        Map.of("currentPassword", "nope", "password", "a brand new password");
    assertThat(put("/auth/me/password", token, wrong).status()).isEqualTo(400);
    Map<String, String> right =
        Map.of("currentPassword", PASSWORD, "password", "a brand new password");
    Reply changed = put("/auth/me/password", token, right);
    assertThat(changed.status()).isEqualTo(200);
    assertThat(get("/auth/me", changed.read("$.accessToken")).status()).isEqualTo(200);
    assertThat(get("/auth/me", elsewhere.read("$.accessToken")).status()).isEqualTo(401);
    assertThat(refresh(elsewhere.cookie()).status()).isEqualTo(401);
  }

  @Test
  void forgedAndBrokenTokensAreRefused() {
    String good = signIn(Role.SUPER_ADMIN);
    String tampered = good.substring(0, good.length() - 4) + "AAAA";
    assertThat(get("/admin/users", tampered).status()).isEqualTo(401);
    assertThat(get("/admin/users", "nonsense").status()).isEqualTo(401);
  }

  @Test
  void onlyOurWebsiteMayCallTheApiFromABrowser() {
    assertThat(preflight("http://localhost:3010").raw().getHeader("Access-Control-Allow-Origin"))
        .isEqualTo("http://localhost:3010");
    assertThat(preflight("https://evil.test").status()).isEqualTo(403);
  }

  private Reply preflight(String origin) {
    return send(
        MockMvcRequestBuilders.options("/api/v1/auth/login")
            .header("Origin", origin)
            .header("Access-Control-Request-Method", "POST"));
  }

  private Reply refresh(Cookie cookie) {
    return call(HttpMethod.POST, "/auth/refresh", null, null, cookie);
  }
}
