package com.ansiom.api.media;

import com.ansiom.api.config.AppProperties;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/**
 * Puts the photos that belong to the seed catalogue into an empty local storage, so a fresh
 * installation shows them. S3 storage is filled with {@link MediaTransfer} instead.
 */
@Slf4j
@Component
@Order(0)
@RequiredArgsConstructor
class SeedFiles implements ApplicationRunner {
  private static final String SEED_FOLDER = "/seed/";

  private final MediaRepository media;
  private final FileStorage storage;
  private final AppProperties props;

  @Override
  public void run(ApplicationArguments args) throws IOException {
    Path seed = Path.of(props.media().seedPath());
    if (props.media().storage() != AppProperties.Storage.LOCAL || !Files.isDirectory(seed)) {
      return;
    }
    int added = 0;
    for (MediaAsset asset : media.findAll()) {
      if (!asset.getStorageKey().contains(SEED_FOLDER)) {
        continue;
      }
      for (String key : MediaFiles.copies(asset.getStorageKey())) {
        Path source = seed.resolve(key);
        if (isMissing(key) && Files.exists(source)) {
          storage.put(key, source);
          added++;
        }
      }
    }
    if (added > 0) {
      log.info("Added {} catalogue files to the storage", added);
    }
  }

  private boolean isMissing(String key) throws IOException {
    Optional<InputStream> file = storage.open(key);
    if (file.isPresent()) {
      file.get().close();
    }
    return file.isEmpty();
  }
}
