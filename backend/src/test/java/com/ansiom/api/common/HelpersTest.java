package com.ansiom.api.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.ansiom.api.common.error.ApiException;
import com.ansiom.api.security.PasswordPolicy;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class HelpersTest {
  @ParameterizedTest
  @ValueSource(
      strings = {"9876543210", "09876543210", "+91 98765 43210", "98765-43210", "0091 9876543210"})
  void phoneNumbersAreStoredInOneFormat(String typed) {
    assertThat(PhoneNumbers.normalise(typed, "phone")).isEqualTo("+919876543210");
  }

  @ParameterizedTest
  @ValueSource(strings = {"12345", "abc", "", "1234567890123456789"})
  void wrongPhoneNumbersAreRefused(String typed) {
    assertThatThrownBy(() -> PhoneNumbers.normalise(typed, "phone"))
        .isInstanceOf(ApiException.class);
  }

  @Test
  void htmlKeepsFormattingAndLosesScripts() {
    String html =
        HtmlCleaner.clean(
            "<h1>x</h1><h2 onclick='a()'>Title</h2><script>bad()</script>"
                + "<a href='javascript:bad()'>a</a><a href='/machines'>b</a>"
                + "<img src='https://x.test/a.jpg' onerror='bad()' alt='c'><iframe src='//x'></iframe>");
    assertThat(html)
        .contains("<h2>Title</h2>", "href=\"/machines\"", "alt=\"c\"")
        .doesNotContain("<h1", "script", "onclick", "onerror", "iframe", "bad");
  }

  @Test
  void readingTimeIsAtLeastOneMinute() {
    assertThat(HtmlCleaner.readingMinutes(null)).isEqualTo(1);
    assertThat(HtmlCleaner.readingMinutes("<p>" + "word ".repeat(1000) + "</p>")).isEqualTo(5);
  }

  @Test
  void csvCellsCannotBecomeFormulas() {
    assertThat(Csv.safe("=HYPERLINK(1)")).isEqualTo("'=HYPERLINK(1)");
    assertThat(Csv.safe("@x")).isEqualTo("'@x");
    assertThat(Csv.safe("Ramesh")).isEqualTo("Ramesh");
    assertThat(Csv.safe(null)).isNull();
    String csv = new String(new Csv().row(List.of("a\"b", "c,d")).bytes(), StandardCharsets.UTF_8);
    assertThat(csv).isEqualTo("\uFEFF\"a\"\"b\",\"c,d\"\r\n");
  }

  @ParameterizedTest
  @ValueSource(strings = {"", "/machines", "https://wa.me/91"})
  void goodLinksAreAccepted(String link) {
    assertThat(link).matches(Patterns.LINK);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {"javascript:alert(1)", "//evil.test", "http://x.test", "data:text/html,x"})
  void dangerousLinksAreRefused(String link) {
    assertThat(link).doesNotMatch(Patterns.LINK);
  }

  @Test
  void passwordsNeedTwelveCharactersAndFitBcrypt() {
    PasswordPolicy.check("twelve chars");
    assertThatThrownBy(() -> PasswordPolicy.check("too short"));
    // 25 Devanagari letters are 75 bytes, more than BCrypt reads.
    assertThatThrownBy(() -> PasswordPolicy.check("क".repeat(25)));
  }

  @Test
  void hindiFallsBackToEnglish() {
    assertThat(Lang.hi.pick("Lathe", "खराद")).isEqualTo("खराद");
    assertThat(Lang.hi.pick("Lathe", " ")).isEqualTo("Lathe");
    assertThat(Lang.en.pick("Lathe", "खराद")).isEqualTo("Lathe");
  }
}
