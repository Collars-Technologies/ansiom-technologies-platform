package com.ansiom.api.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Everything under {@code app:} in application.yml. Invalid values stop the application at startup.
 */
@Validated
@ConfigurationProperties("app")
public record AppProperties(
    @NotBlank String siteUrl,
    @NotEmpty List<String> allowedOrigins,
    @NotBlank @Size(min = 43, message = "must be at least 32 random bytes in base64")
        String jwtSecret,
    @Min(1) int accessTokenMinutes,
    @Min(1) int refreshTokenDays,
    boolean secureCookies,
    @NotNull @Valid Email email,
    @NotNull BootstrapAdmin bootstrapAdmin,
    @NotNull Revalidate revalidate,
    String turnstileSecret,
    @NotNull @Valid Media media,
    @NotEmpty Map<String, @Valid RateLimit> rateLimits) {

  public record BootstrapAdmin(String email, String password) {}

  public record Revalidate(String url, String secret) {}

  public enum EmailProvider {
    /** The mail catcher on a developer's computer. */
    LOCAL,
    SMTP,
    RESEND
  }

  /** {@code enquiryInbox} replaces the sales inbox of the admin settings when it is not empty. */
  public record Email(
      @NotNull EmailProvider provider,
      @NotBlank String from,
      String enquiryInbox,
      @NotBlank String resendUrl,
      String resendApiKey) {}

  public enum Storage {
    LOCAL,
    S3
  }

  /**
   * {@code publicUrl} is the address in front of the storage keys. {@code seedPath} holds the files
   * that came with the catalogue.
   */
  public record Media(
      @NotNull Storage storage,
      @NotBlank String localPath,
      @NotBlank String publicUrl,
      @NotBlank String seedPath,
      @NotNull S3 s3) {}

  public record S3(
      String endpoint, String bucket, String accessKey, String secretKey, String region) {
    public boolean configured() {
      return !endpoint.isBlank()
          && !bucket.isBlank()
          && !accessKey.isBlank()
          && !secretKey.isBlank();
    }
  }

  public record RateLimit(@Min(1) long requests, @NotNull Duration period) {}
}
