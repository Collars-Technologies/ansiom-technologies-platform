package com.ansiom.api.config;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * A public website must not run with the settings of a developer's computer. With an https SITE_URL
 * the application refuses to start until all of them are safe.
 */
@Component
class ProductionCheck {
  private static final String HTTPS = "https://";

  ProductionCheck(AppProperties props, @Value("${springdoc.api-docs.enabled}") boolean swagger) {
    List<String> problems = problems(props, swagger);
    if (props.siteUrl().startsWith(HTTPS) && !problems.isEmpty()) {
      throw new IllegalStateException(
          "Unsafe settings for a public website: " + String.join("; ", problems));
    }
  }

  static List<String> problems(AppProperties props, boolean swagger) {
    List<String> found = new ArrayList<>();
    AppProperties.Media media = props.media();
    if (!props.secureCookies()) {
      found.add("SECURE_COOKIES must be true");
    }
    if (swagger) {
      found.add("SWAGGER_ENABLED must be false");
    }
    if (!props.allowedOrigins().stream().allMatch(o -> o.startsWith(HTTPS))) {
      found.add("ALLOWED_ORIGINS must only have https addresses");
    }
    if (!media.publicUrl().startsWith(HTTPS)) {
      found.add("MEDIA_PUBLIC_URL must be an https address");
    }
    // A relative folder would be inside the program and vanish with the next version.
    if (media.storage() == AppProperties.Storage.LOCAL
        && !Path.of(media.localPath()).isAbsolute()) {
      found.add("MEDIA_LOCAL_PATH must be the full path of a folder that is kept, or use s3");
    }
    if (props.email().provider() == AppProperties.EmailProvider.LOCAL) {
      found.add("EMAIL_PROVIDER must be resend or smtp");
    }
    if (props.revalidate().url().isBlank() || props.revalidate().secret().isBlank()) {
      found.add("REVALIDATE_URL and REVALIDATE_SECRET are missing");
    }
    return found;
  }
}
