package com.ansiom.api.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.ansiom.api.config.AppProperties;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.images.builder.Transferable;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Uses a real S3 server (SeaweedFS) in Docker. */
@Testcontainers
class S3StorageTest {
  private static final int PORT = 8333;
  private static final String USERS =
      """
      {"identities":[{"name":"t","credentials":[{"accessKey":"test","secretKey":"test-secret"}],
       "actions":["Admin","Read","Write","List"]}]}
      """;

  @Container
  private static final GenericContainer<?> SERVER =
      new GenericContainer<>("chrislusf/seaweedfs:latest")
          .withCopyToContainer(Transferable.of(USERS), "/etc/s3.json")
          .withCommand("server", "-s3", "-s3.config=/etc/s3.json", "-ip.bind=0.0.0.0")
          .withExposedPorts(PORT)
          .waitingFor(
              Wait.forHttp("/healthz").forPort(PORT).withStartupTimeout(Duration.ofMinutes(2)));

  @TempDir private Path folder;

  @BeforeAll
  static void createBucket() throws Exception {
    for (int i = 0; ; i++) {
      var made =
          SERVER.execInContainer(
              "sh", "-c", "echo 's3.bucket.create -name media' | weed shell; true");
      if (made.getStdout().contains("create bucket") || i == 30) {
        return;
      }
      Thread.sleep(1000);
    }
  }

  @Test
  void uploadsReadsListsAndDeletes() throws Exception {
    S3Storage storage = storage("test-secret");
    MediaFiles files = new MediaFiles(storage);
    var stored =
        files.store(MediaKind.IMAGE, "a.png", new ByteArrayInputStream(Samples.png(900, 600, 7)));
    assertThat(MediaTransfer.state(storage, stored.key(), stored.checksum())).isEqualTo("ok");
    assertThat(storage.keys(0)).containsAll(MediaFiles.copies(stored.key()));
    assertThat(storage.keys(24)).isEmpty();
    files.remove(stored.key());
    for (String key : MediaFiles.copies(stored.key())) {
      assertThat(storage.open(key)).isEmpty();
    }
  }

  @Test
  void damagedFilesAreNoticed() throws Exception {
    S3Storage storage = storage("test-secret");
    Path file = Files.writeString(folder.resolve("a"), "changed");
    storage.put("documents/x/a.pdf", file);
    assertThat(MediaTransfer.state(storage, "documents/x/a.pdf", "00")).isEqualTo("damaged");
    assertThat(MediaTransfer.state(storage, "documents/x/b.pdf", "00")).isEqualTo("missing");
  }

  @Test
  void aWrongKeyFailsClearly() throws Exception {
    Path file = Files.writeString(folder.resolve("a"), "x");
    assertThatThrownBy(() -> storage("wrong").put("documents/x/w.pdf", file))
        .isInstanceOf(IOException.class)
        .hasMessageContaining("did not accept");
  }

  private static S3Storage storage(String secret) {
    String endpoint = "http://localhost:" + SERVER.getMappedPort(PORT);
    return new S3Storage(new AppProperties.S3(endpoint, "media", "test", secret, "auto"));
  }
}
