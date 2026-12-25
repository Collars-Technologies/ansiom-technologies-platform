package com.ansiom.api.media;

import com.ansiom.api.config.AppProperties;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.core.checksums.ResponseChecksumValidation;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.S3Object;

/** Any storage that speaks the S3 language, such as Cloudflare R2. */
class S3Storage implements FileStorage {
  private static final Map<String, String> TYPES =
      Map.of(
          "webp", "image/webp",
          "mp4", "video/mp4",
          "webm", "video/webm",
          "glb", "model/gltf-binary",
          "pdf", "application/pdf");

  private final S3Client client;
  private final String bucket;

  S3Storage(AppProperties.S3 settings) {
    bucket = settings.bucket();
    client =
        S3Client.builder()
            .endpointOverride(URI.create(settings.endpoint()))
            .region(Region.of(settings.region()))
            .credentialsProvider(
                StaticCredentialsProvider.create(
                    AwsBasicCredentials.create(settings.accessKey(), settings.secretKey())))
            .forcePathStyle(true)
            // Not every S3 service knows the newer checksum headers this library adds by default.
            .requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
            .responseChecksumValidation(ResponseChecksumValidation.WHEN_REQUIRED)
            .httpClientBuilder(
                UrlConnectionHttpClient.builder()
                    .connectionTimeout(Duration.ofSeconds(10))
                    .socketTimeout(Duration.ofSeconds(60)))
            .overrideConfiguration(c -> c.apiCallTimeout(Duration.ofMinutes(5)))
            .build();
  }

  @Override
  public void put(String key, Path file) throws IOException {
    String type = TYPES.get(key.substring(key.lastIndexOf('.') + 1));
    try {
      client.putObject(
          r ->
              r.bucket(bucket)
                  .key(key)
                  .contentType(type)
                  .cacheControl("public, max-age=31536000, immutable"),
          file);
    } catch (SdkException e) {
      throw failed(e);
    }
  }

  @Override
  public Optional<InputStream> open(String key) throws IOException {
    try {
      return Optional.of(client.getObject(r -> r.bucket(bucket).key(key)));
    } catch (NoSuchKeyException e) {
      return Optional.empty();
    } catch (SdkException e) {
      throw failed(e);
    }
  }

  @Override
  public void delete(String key) throws IOException {
    try {
      client.deleteObject(r -> r.bucket(bucket).key(key));
    } catch (SdkException e) {
      throw failed(e);
    }
  }

  @Override
  public List<String> keys(int minAgeHours) throws IOException {
    Instant before = Instant.now().minus(Duration.ofHours(minAgeHours));
    try {
      return client.listObjectsV2Paginator(r -> r.bucket(bucket)).contents().stream()
          .filter(o -> !o.lastModified().isAfter(before))
          .map(S3Object::key)
          .toList();
    } catch (SdkException e) {
      throw failed(e);
    }
  }

  private static IOException failed(SdkException e) {
    return new IOException("The file storage did not accept the request: " + e.getMessage(), e);
  }
}
