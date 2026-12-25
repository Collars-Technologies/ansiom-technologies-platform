package com.ansiom.api.media;

import com.ansiom.api.config.AppProperties;
import java.nio.file.Path;
import java.time.Duration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Picks the storage from MEDIA_STORAGE. */
@Configuration
class StorageConfig {
  @Bean
  FileStorage fileStorage(AppProperties props) {
    return open(props.media(), props.media().storage());
  }

  static FileStorage open(AppProperties.Media media, AppProperties.Storage which) {
    if (which == AppProperties.Storage.LOCAL) {
      return new LocalStorage(Path.of(media.localPath()));
    }
    if (!media.s3().configured()) {
      throw new IllegalStateException(
          "S3 storage needs S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY and S3_SECRET_KEY");
    }
    return new S3Storage(media.s3());
  }

  /** Local files are public, like the files of a website. S3 storage serves its files itself. */
  @Configuration
  @ConditionalOnProperty(name = "app.media.storage", havingValue = "local")
  static class LocalFiles implements WebMvcConfigurer {
    private final String folder;

    LocalFiles(AppProperties props) {
      Path path = Path.of(props.media().localPath()).toAbsolutePath().normalize();
      String address = path.toUri().toString();
      folder = address.endsWith("/") ? address : address + "/";
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
      registry
          .addResourceHandler("/media/**")
          .addResourceLocations(folder)
          .setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());
    }
  }
}
