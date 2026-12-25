package com.ansiom.api.newsletter;

import static org.assertj.core.api.Assertions.assertThat;

import com.ansiom.api.IntegrationTest;
import com.ansiom.api.user.Role;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

class NewsletterTest extends IntegrationTest {
  @Test
  void signUpCountsOnlyAfterConfirmation() {
    String sales = signIn(Role.SALES);
    String email = UUID.randomUUID() + "@reader.test";
    assertThat(post("/newsletter/subscribe", null, Map.of("email", email)).status()).isEqualTo(202);
    String confirm = token(text(awaitMail(email)));
    assertThat(get("/admin/newsletter/export", sales).body()).doesNotContain(email);

    assertThat(send("unsubscribe", confirm)).isEqualTo(400); // a link works for one purpose only
    assertThat(send("confirm", confirm + "x")).isEqualTo(400);
    assertThat(send("confirm", confirm)).isEqualTo(204);
    String line =
        get("/admin/newsletter/export", sales)
            .body()
            .lines()
            .filter(l -> l.contains(email))
            .findFirst()
            .orElseThrow();

    assertThat(send("unsubscribe", token(line))).isEqualTo(204);
    assertThat(get("/admin/newsletter/export", sales).body()).doesNotContain(email);
  }

  private int send(String action, String token) {
    return post("/newsletter/" + action, null, Map.of("token", token)).status();
  }

  private static String token(String text) {
    Matcher m = Pattern.compile("token=([\\w.-]+)").matcher(text);
    assertThat(m.find()).isTrue();
    return m.group(1);
  }
}
