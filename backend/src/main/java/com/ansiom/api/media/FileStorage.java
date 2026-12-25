package com.ansiom.api.media;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;

/** Where uploaded files live. A key looks like {@code images/3f2a.../bridge-saw.webp}. */
interface FileStorage {
  /** Saves the whole file or nothing. */
  void put(String key, Path file) throws IOException;

  /** Empty when there is no such file. The caller closes the stream. */
  Optional<InputStream> open(String key) throws IOException;

  /** Does nothing when there is no such file. */
  void delete(String key) throws IOException;

  /** All stored files that are older than the given number of hours. */
  List<String> keys(int minAgeHours) throws IOException;
}
