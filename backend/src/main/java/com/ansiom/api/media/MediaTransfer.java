package com.ansiom.api.media;

import com.ansiom.api.config.AppProperties;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/**
 * Work on all files at once, started from the command line:
 *
 * <pre>
 * --media=inventory              lists every file of the catalogue and whether it is there
 * --media=copy --from=local --to=s3 [--dry-run]
 * --media=verify --in=s3         reads every file back and compares it
 * --media=orphans --in=s3 [--delete]
 * </pre>
 *
 * The database only knows storage keys. So moving to other storage means: copy, verify, then change
 * MEDIA_STORAGE and MEDIA_PUBLIC_URL. Going back means changing the two settings back.
 */
@Slf4j
@Component
@Order(1)
@RequiredArgsConstructor
public class MediaTransfer implements ApplicationRunner {
  public static final String OPTION = "media";

  /** Files of uploads that are running right now have no record yet. */
  private static final int ORPHAN_HOURS = 24;

  private final MediaRepository media;
  private final AppProperties props;
  private final ConfigurableApplicationContext context;

  @Override
  public void run(ApplicationArguments args) throws IOException {
    if (!args.containsOption(OPTION)) {
      return;
    }
    String task = option(args, OPTION);
    long problems =
        switch (task) {
          case "inventory" -> inventory(storage(args, "in"));
          case "copy" ->
              copy(storage(args, "from"), storage(args, "to"), args.containsOption("dry-run"));
          case "verify" -> verify(storage(args, "in"));
          case "orphans" -> orphans(storage(args, "in"), args.containsOption("delete"));
          default -> throw new IllegalArgumentException("Unknown task: " + task);
        };
    System.exit(SpringApplication.exit(context, () -> problems == 0 ? 0 : 1));
  }

  long inventory(FileStorage storage) throws IOException {
    say("id,key,bytes,sha256,state");
    long problems = 0;
    for (MediaAsset a : media.findAll()) {
      String state = state(storage, a.getStorageKey(), a.getChecksum());
      say(
          "%d,%s,%d,%s,%s"
              .formatted(a.getId(), a.getStorageKey(), a.getBytes(), a.getChecksum(), state));
      problems += state.equals("ok") ? 0 : 1;
    }
    return problems;
  }

  /** Safe to run again: files that already arrived in full are skipped. */
  long copy(FileStorage from, FileStorage to, boolean dryRun) throws IOException {
    int copied = 0;
    int present = 0;
    int problems = 0;
    for (MediaAsset a : media.findAll()) {
      for (String key : MediaFiles.copies(a.getStorageKey())) {
        String expected = key.equals(a.getStorageKey()) ? a.getChecksum() : null;
        Path file = Files.createTempFile("media", null);
        try {
          Optional<InputStream> source = from.open(key);
          if (source.isEmpty()) {
            say("MISSING " + key);
            problems++;
            continue;
          }
          try (InputStream in = source.get()) {
            Files.copy(in, file, StandardCopyOption.REPLACE_EXISTING);
          }
          String checksum = MediaFiles.sha256(Files.newInputStream(file));
          if (expected != null && !expected.equals(checksum)) {
            say("DAMAGED " + key);
            problems++;
          } else if (state(to, key, checksum).equals("ok")) {
            present++;
          } else if (dryRun) {
            say("would copy " + key + " (" + Files.size(file) + " bytes)");
            copied++;
          } else {
            to.put(key, file);
            if (state(to, key, checksum).equals("ok")) {
              copied++;
            } else {
              say("NOT ARRIVED " + key);
              problems++;
            }
          }
        } catch (IOException e) {
          say("FAILED " + key + ": " + e.getMessage());
          problems++;
        } finally {
          Files.delete(file);
        }
      }
    }
    String done = dryRun ? "to copy" : "copied and checked";
    say("%d %s, %d already there, %d problems".formatted(copied, done, present, problems));
    return problems;
  }

  long verify(FileStorage storage) throws IOException {
    long problems = 0;
    long good = 0;
    for (MediaAsset a : media.findAll()) {
      for (String key : MediaFiles.copies(a.getStorageKey())) {
        String expected = key.equals(a.getStorageKey()) ? a.getChecksum() : null;
        String state = state(storage, key, expected);
        if (state.equals("ok")) {
          good++;
        } else {
          say(state.toUpperCase(Locale.ROOT) + " " + key);
          problems++;
        }
      }
    }
    say("%d files are fine, %d problems".formatted(good, problems));
    return problems;
  }

  /** Files that no record uses, for example after an upload that was cut off. */
  long orphans(FileStorage storage, boolean delete) throws IOException {
    Set<String> known =
        media.findAll().stream()
            .flatMap(a -> MediaFiles.copies(a.getStorageKey()).stream())
            .collect(Collectors.toCollection(HashSet::new));
    List<String> unused =
        storage.keys(ORPHAN_HOURS).stream().filter(k -> !known.contains(k)).toList();
    for (String key : unused) {
      say((delete ? "deleted " : "unused ") + key);
      if (delete) {
        storage.delete(key);
      }
    }
    say(unused.size() + " files without a record");
    return 0;
  }

  /** Reads the whole file. {@code checksum} may be null when it is not known. */
  static String state(FileStorage storage, String key, String checksum) throws IOException {
    Optional<InputStream> file = storage.open(key);
    if (file.isEmpty()) {
      return "missing";
    }
    String found = MediaFiles.sha256(file.get());
    return checksum == null || checksum.equals(found) ? "ok" : "damaged";
  }

  private FileStorage storage(ApplicationArguments args, String option) {
    String name = args.containsOption(option) ? option(args, option) : null;
    AppProperties.Storage which =
        name == null
            ? props.media().storage()
            : AppProperties.Storage.valueOf(name.toUpperCase(Locale.ROOT));
    return StorageConfig.open(props.media(), which);
  }

  private static String option(ApplicationArguments args, String name) {
    return Optional.ofNullable(args.getOptionValues(name)).stream()
        .flatMap(List::stream)
        .map(Function.identity())
        .findFirst()
        .orElseThrow(() -> new IllegalArgumentException("--" + name + " needs a value"));
  }

  private static void say(String line) {
    log.info("{}", line);
  }
}
