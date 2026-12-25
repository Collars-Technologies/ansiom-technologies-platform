package com.ansiom.api.media;

import com.ansiom.api.common.error.ApiException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.util.FileSystemUtils;

/** Checks uploaded files, prepares them and puts them into the storage. */
@Slf4j
@Component
@RequiredArgsConstructor
class MediaFiles {
  private static final String PICTURE = ".webp";
  private static final int NAME_LENGTH = 60;
  private static final int WAIT_SECONDS = 60;
  private static final int PART = 64 * 1024;

  private final FileStorage storage;

  /** Pictures need a lot of memory for a moment, so they are prepared one after another. */
  private final Semaphore onePicture = new Semaphore(1);

  record Stored(String key, Integer width, Integer height, long bytes, String checksum) {}

  /** All files behind one key. Pictures have two smaller copies, named by their size. */
  static List<String> copies(String key) {
    if (!key.endsWith(PICTURE)) {
      return List.of(key);
    }
    String start = key.substring(0, key.length() - PICTURE.length());
    return Pictures.SIZES.stream()
        .map(s -> s.equals(Pictures.SIZES.getFirst()) ? key : start + "-" + s + PICTURE)
        .toList();
  }

  Stored store(MediaKind kind, String name, InputStream content) {
    Path folder = null;
    try {
      folder = Files.createTempDirectory("upload");
      Path source = folder.resolve("source");
      receive(kind, content, source);
      String ending = FileTypes.recognise(kind, source);
      if (ending == null) {
        throw ApiException.invalid(
            "file", "This is not a complete " + kind.getFormats() + " file. Choose another one.");
      }
      String random = UUID.randomUUID().toString().replace("-", "");
      String key = kind.getFolder() + "/" + random + "/" + slug(name) + "." + ending;
      List<Path> files = List.of(source);
      Integer width = null;
      Integer height = null;
      if (kind == MediaKind.IMAGE) {
        Pictures.Prepared picture = prepare(source, folder);
        files = picture.files();
        width = picture.width();
        height = picture.height();
      }
      save(copies(key), files);
      Path main = files.getFirst();
      return new Stored(key, width, height, Files.size(main), sha256(Files.newInputStream(main)));
    } catch (IOException e) {
      log.error("Could not store an upload", e);
      throw new ApiException(
          HttpStatus.BAD_GATEWAY,
          "STORAGE_FAILED",
          "The file could not be saved. Nothing was changed. Please try again.",
          null);
    } finally {
      if (folder != null) {
        FileSystemUtils.deleteRecursively(folder.toFile());
      }
    }
  }

  /** A leftover file is harmless, so a failure here must not undo the request. */
  void remove(String key) {
    copies(key).forEach(this::removeQuietly);
  }

  private void removeQuietly(String key) {
    try {
      storage.delete(key);
    } catch (IOException e) {
      log.warn("Could not remove {} from storage: {}", key, e.getMessage());
    }
  }

  private void save(List<String> keys, List<Path> files) throws IOException {
    List<String> done = new ArrayList<>();
    try {
      // The main file comes last: when it exists, its copies exist too.
      for (int i = keys.size() - 1; i >= 0; i--) {
        done.add(keys.get(i));
        storage.put(keys.get(i), files.get(i));
      }
    } catch (IOException | RuntimeException e) {
      done.forEach(this::removeQuietly);
      throw e;
    }
  }

  private Pictures.Prepared prepare(Path source, Path folder) throws IOException {
    boolean allowed = false;
    try {
      allowed = onePicture.tryAcquire(WAIT_SECONDS, TimeUnit.SECONDS);
      if (!allowed) {
        throw new ApiException(
            HttpStatus.SERVICE_UNAVAILABLE,
            "BUSY",
            "Other pictures are being prepared. Please try again in a minute.",
            null);
      }
      return Pictures.prepare(source, folder);
    } catch (Pictures.BadPicture e) {
      throw ApiException.invalid("file", e.getMessage());
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new IOException(e);
    } finally {
      if (allowed) {
        onePicture.release();
      }
    }
  }

  private static void receive(MediaKind kind, InputStream content, Path target) throws IOException {
    long left = kind.maxBytes();
    try (OutputStream out = Files.newOutputStream(target)) {
      byte[] part = new byte[PART];
      for (int n = content.read(part); n >= 0; n = content.read(part)) {
        left -= n;
        if (left < 0) {
          throw tooLarge(kind);
        }
        out.write(part, 0, n);
      }
    }
  }

  static ApiException tooLarge(MediaKind kind) {
    return new ApiException(
        HttpStatus.CONTENT_TOO_LARGE,
        "FILE_TOO_LARGE",
        "This file is too large. The limit is " + kind.getMaxMegabytes() + " MB.",
        "file");
  }

  /** Readable part of the address. Search engines use the file names of pictures. */
  static String slug(String name) {
    String slug =
        name.toLowerCase(Locale.ROOT)
            .replaceFirst("\\.[a-z0-9]{1,5}$", "")
            .replaceAll("[^a-z0-9]+", "-");
    slug = slug.substring(0, Math.min(slug.length(), NAME_LENGTH)).replaceAll("^-|-$", "");
    return slug.isEmpty() ? "file" : slug;
  }

  /** Reads the stream to its end and closes it. */
  static String sha256(InputStream in) throws IOException {
    try (DigestInputStream reader =
        new DigestInputStream(in, MessageDigest.getInstance("SHA-256"))) {
      reader.transferTo(OutputStream.nullOutputStream());
      return HexFormat.of().formatHex(reader.getMessageDigest().digest());
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
