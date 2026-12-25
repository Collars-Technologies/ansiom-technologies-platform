package com.ansiom.api.mail;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;

class MailerTest {
  @Test
  void valuesAreEscapedAndCannotActAsPlaceholders() {
    Map<String, String> values = Map.of("name", "<b>{{link}}</b>\nx", "link", "SECRET");
    assertThat(Mailer.fill("{{name}}", values, true))
        .isEqualTo("&lt;b&gt;{ {link}}&lt;/b&gt;<br>x");
  }

  @Test
  void plainTextShowsLinksAndLineBreaks() {
    String text =
        Mailer.plainText("<h1>Hi</h1><p>a<br>b</p><p><a href=\"https://x.test/1\">Open</a></p>");
    assertThat(text).isEqualTo("Hi\n\na\nb\n\nOpen: https://x.test/1");
  }
}
