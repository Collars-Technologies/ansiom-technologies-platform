package com.ansiom.api.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.ansiom.api.common.error.ApiException;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class MediaFilesTest {
  @TempDir private Path folder;

  @Test
  void aStorageFailureLeavesNothingBehind() throws IOException {
    FileStorage breaksAtTheEnd =
        new LocalStorage(folder) {
          @Override
          public void put(String key, Path file) throws IOException {
            if (!key.endsWith("-480.webp") && !key.endsWith("-960.webp")) {
              throw new IOException("disk full");
            }
            super.put(key, file);
          }
        };
    byte[] photo = Samples.png(600, 400, 0x3366aa);
    MediaFiles files = new MediaFiles(breaksAtTheEnd);
    assertThatThrownBy(() -> files.store(MediaKind.IMAGE, "x", new ByteArrayInputStream(photo)))
        .isInstanceOfSatisfying(
            ApiException.class, e -> assertThat(e.getCode()).isEqualTo("STORAGE_FAILED"));
    assertThat(breaksAtTheEnd.keys(0)).isEmpty();
  }

  @Test
  void localStorageStaysInsideItsFolder() {
    LocalStorage storage = new LocalStorage(folder.resolve("inside"));
    assertThatThrownBy(() -> storage.open("../secret.txt"))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> storage.delete("images/../../secret.txt"))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void addressesAreReadable() {
    assertThat(MediaFiles.slug("Bridge Saw (5 Axis).JPG")).isEqualTo("bridge-saw-5-axis");
    assertThat(MediaFiles.slug("../../etc/passwd")).isEqualTo("etc-passwd");
    assertThat(MediaFiles.slug("मशीन.png")).isEqualTo("file");
    assertThat(MediaFiles.copies("images/1/a.webp"))
        .containsExactly("images/1/a.webp", "images/1/a-960.webp", "images/1/a-480.webp");
    assertThat(MediaFiles.copies("documents/1/a.pdf")).containsExactly("documents/1/a.pdf");
  }

  @Test
  void contentDecidesTheType() throws IOException {
    Path file = folder.resolve("f");
    Files.writeString(file, "<html>not a video at all</html>");
    for (MediaKind kind : MediaKind.values()) {
      assertThat(FileTypes.recognise(kind, file)).isNull();
    }
    Files.writeString(file, "0000ftypmp42............");
    assertThat(FileTypes.recognise(MediaKind.VIDEO, file)).isEqualTo("mp4");
    Files.writeString(file, "0000ftypheic............");
    assertThat(FileTypes.recognise(MediaKind.VIDEO, file)).isNull();
  }
}
