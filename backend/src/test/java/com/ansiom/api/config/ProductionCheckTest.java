package com.ansiom.api.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatNoException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.ansiom.api.config.AppProperties.EmailProvider;
import com.ansiom.api.config.AppProperties.Storage;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ProductionCheckTest {
  @Test
  void publicWebsiteRefusesDeveloperSettings() {
    AppProperties unsafe = settings("https://a.test", false);
    assertThat(ProductionCheck.problems(unsafe, true)).hasSize(7);
    assertThatThrownBy(() -> new ProductionCheck(unsafe, true))
        .hasMessageContaining("SECURE_COOKIES");
  }

  @Test
  void safeSettingsAndLocalComputersStart() {
    AppProperties safe = settings("https://a.test", true);
    assertThatNoException().isThrownBy(() -> new ProductionCheck(safe, false));
    AppProperties local = settings("http://localhost:3010", false);
    assertThatNoException().isThrownBy(() -> new ProductionCheck(local, true));
  }

  private static AppProperties settings(String site, boolean safe) {
    return new AppProperties(
        site,
        List.of(safe ? "https://a.test" : "http://localhost:3010"),
        "x",
        15,
        7,
        safe,
        new AppProperties.Email(
            safe ? EmailProvider.RESEND : EmailProvider.LOCAL, "a@a.test", "", "https://r", "k"),
        new AppProperties.BootstrapAdmin("", ""),
        new AppProperties.Revalidate(safe ? "https://a.test/refresh" : "", safe ? "s" : ""),
        "",
        new AppProperties.Media(
            safe ? Storage.S3 : Storage.LOCAL,
            "media",
            safe ? "https://media.a.test" : "http://localhost:8080/media",
            "seed",
            new AppProperties.S3("", "", "", "", "auto")),
        Map.of());
  }
}
