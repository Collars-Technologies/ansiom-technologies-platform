package com.ansiom.api.media;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

/** A folder on this computer, or a Docker volume. */
class LocalStorage implements FileStorage {
  private final Path root;

  LocalStorage(Path root) {
    this.root = root.toAbsolutePath().normalize();
  }

  @Override
  public void put(String key, Path file) throws IOException {
    Path target = resolve(key);
    Files.createDirectories(target.getParent());
    // Renaming is a single step, so a crash never leaves half a file under the final name.
    Path unfinished = Files.createTempFile(target.getParent(), "upload", ".part");
    try {
      // This way the file gets the usual access rights instead of those of a temporary file.
      Files.delete(unfinished);
      Files.copy(file, unfinished);
      Files.move(
          unfinished, target, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
    } finally {
      Files.deleteIfExists(unfinished);
    }
  }

  @Override
  public Optional<InputStream> open(String key) throws IOException {
    try {
      return Optional.of(Files.newInputStream(resolve(key)));
    } catch (NoSuchFileException e) {
      return Optional.empty();
    }
  }

  @Override
  public void delete(String key) throws IOException {
    Files.deleteIfExists(resolve(key));
  }

  @Override
  public List<String> keys(int minAgeHours) throws IOException {
    if (!Files.isDirectory(root)) {
      return List.of();
    }
    long before = Instant.now().minus(Duration.ofHours(minAgeHours)).toEpochMilli();
    try (Stream<Path> files = Files.walk(root)) {
      return files
          .filter(Files::isRegularFile)
          .filter(f -> f.toFile().lastModified() <= before)
          .map(f -> root.relativize(f).toString().replace('\\', '/'))
          .toList();
    }
  }

  private Path resolve(String key) {
    Path path = root.resolve(key).normalize();
    if (!path.startsWith(root) || path.equals(root)) {
      throw new IllegalArgumentException("Outside the storage: " + key);
    }
    return path;
  }
}
