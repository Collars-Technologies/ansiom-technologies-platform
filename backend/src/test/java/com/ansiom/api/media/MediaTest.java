package com.ansiom.api.media;

import static org.assertj.core.api.Assertions.assertThat;

import com.ansiom.api.IntegrationTest;
import com.ansiom.api.user.Role;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import javax.imageio.ImageIO;
import org.assertj.core.data.Offset;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpMethod;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

class MediaTest extends IntegrationTest {
  private static final String BASE = "http://localhost:8080";
  private static final String LATHE = "dual-pillar-dual-function-cnc-lathe";

  private String token;

  @BeforeEach
  void signIn() {
    token = signIn(Role.CONTENT);
  }

  @Test
  void everyCatalogueFileIsStoredUnchangedAndServedLocally() throws Exception {
    List<Map<String, Object>> rows =
        jdbc.sql("select storage_key, checksum from media_assets where storage_key like '%/seed/%'")
            .query()
            .listOfRows();
    assertThat(rows).hasSize(62);
    LocalStorage storage = new LocalStorage(MEDIA);
    for (Map<String, Object> row : rows) {
      String key = (String) row.get("storage_key");
      String state = MediaTransfer.state(storage, key, (String) row.get("checksum"));
      assertThat(state).as(key).isEqualTo("ok");
      for (String copy : MediaFiles.copies(key)) {
        assertThat(file("/media/" + copy).getStatus()).as(copy).isEqualTo(200);
      }
    }
    Long old = jdbc.sql("select count(*) from media_legacy").query(Long.class).single();
    assertThat(old).isEqualTo(48);
    assertThat(get("/machines?size=100").body()).doesNotContain("ansiomtech.com");
  }

  @Test
  void aPhotoIsStoredInThreeSizesAndServedWithItsRealContent() throws Exception {
    Reply reply = upload("IMAGE", "Bridge Saw.png", Samples.png(3000, 1500, 0x2244CC));
    assertThat(reply.status()).isEqualTo(201);
    assertThat(reply.number("$.width")).isEqualTo(2000);
    assertThat(reply.number("$.height")).isEqualTo(1000);
    String url = reply.read("$.url");
    assertThat(url).startsWith(BASE + "/media/images/").endsWith("/bridge-saw.webp");

    MockHttpServletResponse main = file(url.substring(BASE.length()));
    assertThat(main.getContentType()).startsWith("image/webp");
    assertThat(main.getHeader("Cache-Control")).contains("max-age=31536000", "immutable");
    assertThat(main.getHeader("X-Content-Type-Options")).isEqualTo("nosniff");
    for (int size : Pictures.SIZES) {
      BufferedImage picture =
          picture(size == 2000 ? url : url.replace(".webp", "-" + size + ".webp"));
      assertThat(picture.getWidth()).isEqualTo(size);
      assertColour(picture, 0.25, 0.25, 0xFF0000);
      assertColour(picture, 0.75, 0.75, 0x2244CC);
    }
  }

  @Test
  void phonePhotosAreTurnedUpright() throws Exception {
    Reply reply = upload("IMAGE", "phone.jpg", Samples.sidewaysJpeg(800, 400, 0x118833));
    assertThat(reply.number("$.width")).isEqualTo(400);
    BufferedImage picture = picture(reply.read("$.url"));
    assertColour(picture, 0.75, 0.25, 0xFF0000);
    assertColour(picture, 0.25, 0.25, 0x118833);
  }

  @Test
  void otherFilesAreStoredAsTheyAre() throws Exception {
    Reply pdf = upload("PDF", "Catalogue.pdf", Samples.pdf());
    MockHttpServletResponse stored = file(pdf.<String>read("$.url").substring(BASE.length()));
    assertThat(stored.getContentAsByteArray()).isEqualTo(Samples.pdf());
    assertThat(stored.getContentType()).startsWith("application/pdf");
    assertThat(upload("MODEL_3D", "m.glb", Samples.glb()).status()).isEqualTo(201);
  }

  @Test
  void falseAndDangerousFilesAreRefused() {
    long before = count();
    byte[] page = "<html><script>alert(1)</script></html>".getBytes(StandardCharsets.UTF_8);
    for (String kind : List.of("IMAGE", "VIDEO", "MODEL_3D", "PDF")) {
      assertThat(upload(kind, "photo.png", page).status()).as(kind).isEqualTo(400);
    }
    assertRefused(Arrays.copyOf(Samples.png(800, 800, 5), 60), "damaged");
    assertRefused(Samples.png(100, 900, 5), "too small");
    assertRefused(Samples.hugePng(), "too many pixels");
    byte[] cut = Arrays.copyOf(Samples.pdf(), 30);
    assertThat(upload("PDF", "x.pdf", cut).status()).isEqualTo(400);
    byte[] large = new byte[5 * 1024 * 1024 + 1];
    assertThat(upload("MODEL_3D", "x.glb", large).status()).isEqualTo(413);
    assertThat(count()).isEqualTo(before);
  }

  /** The upload itself arrives complete, but the file on the phone or stick was already cut off. */
  @Test
  void photosThatEndTooEarlyAreRefused() throws Exception {
    byte[] jpeg = Samples.sidewaysJpeg(1600, 1200, 0x118833);
    byte[] png = Samples.png(1600, 1200, 5);
    String url = upload("IMAGE", "whole.png", png).read("$.url");
    byte[] webp = file(url.substring(BASE.length())).getContentAsByteArray();
    long before = count();
    for (byte[] whole : List.of(jpeg, png, webp)) {
      assertRefused(Arrays.copyOf(whole, whole.length / 2), "damaged");
      assertRefused(Arrays.copyOf(whole, whole.length * 9 / 10), "damaged");
    }
    assertThat(count()).isEqualTo(before);
  }

  private void assertRefused(byte[] photo, String reason) {
    Reply reply = upload("IMAGE", "a.png", photo);
    assertThat(reply.status()).isEqualTo(400);
    assertThat(reply.<String>read("$.title")).contains(reason);
  }

  @Test
  void onlyContentStaffMayUpload() {
    byte[] photo = Samples.png(300, 300, 1);
    token = signIn(Role.SALES);
    assertThat(upload("IMAGE", "a.png", photo).status()).isEqualTo(403);
    token = null;
    assertThat(upload("IMAGE", "a.png", photo).status()).isEqualTo(401);
  }

  @Test
  void aReplacedPhotoGetsANewAddressEverywhere() throws Exception {
    Reply old = upload("IMAGE", "old.png", Samples.png(400, 300, 0x0000FF));
    long machine =
        jdbc.sql("select id from machines where slug = ?").param(LATHE).query(Long.class).single();
    String path = "/admin/machines/" + machine;
    var hero = List.of(Map.of("mediaId", old.id(), "role", "HERO"));
    long version = get(path, token).number("$.version");
    var change = Map.of("version", version, "items", hero);
    assertThat(put(path + "/media", token, change).status()).isEqualTo(200);

    byte[] green = Samples.png(400, 300, 0x00AA00);
    Reply fresh = send(request(HttpMethod.PUT, "/" + old.id() + "/file?name=new.png", green));
    assertThat(fresh.status()).isEqualTo(200);
    String url = fresh.read("$.url");
    assertThat(url).isNotEqualTo(old.<String>read("$.url"));
    assertThat(fresh.<List<String>>read("$.usedIn")).containsExactly("machine " + LATHE);
    assertThat(get("/machines/" + LATHE).body()).contains(url);
    assertColour(picture(url), 0.75, 0.75, 0x00AA00);
    assertThat(delete("/admin/media/" + old.id(), token).status()).isEqualTo(409);
  }

  @Test
  void deletingRemovesAllCopies() throws Exception {
    Reply photo = upload("IMAGE", "gone.png", Samples.png(400, 300, 0x0000FF));
    String key = photo.<String>read("$.url").substring((BASE + "/media/").length());
    Path folder = MEDIA.resolve(key).getParent();
    assertThat(filesIn(folder)).isEqualTo(3);
    assertThat(delete("/admin/media/" + photo.id(), token).status()).isEqualTo(204);
    assertThat(filesIn(folder)).isZero();
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "/media/%2e%2e/%2e%2e/etc/passwd",
        "/media/..%2f..%2fetc%2fpasswd",
        "/media/images/",
        "/media/none.webp"
      })
  void nothingOutsideTheStorageIsServed(String path) {
    assertThat(file(path).getStatus()).isBetween(400, 404);
  }

  private static long filesIn(Path folder) throws IOException {
    try (Stream<Path> files = Files.list(folder)) {
      return files.count();
    }
  }

  private long count() {
    return jdbc.sql("select count(*) from media_assets").query(Long.class).single();
  }

  private Reply upload(String kind, String name, byte[] content) {
    String query = "?kind=" + kind + "&name=" + name.replace(" ", "%20");
    return send(request(HttpMethod.POST, query, content));
  }

  private MockHttpServletRequestBuilder request(HttpMethod method, String rest, byte[] content) {
    var request =
        MockMvcRequestBuilders.request(method, URI.create("/api/v1/admin/media" + rest))
            .contentType("application/octet-stream")
            .content(content);
    return token == null ? request : request.header("Authorization", "Bearer " + token);
  }

  private MockHttpServletResponse file(String path) {
    return send(MockMvcRequestBuilders.get(URI.create(path))).raw();
  }

  private BufferedImage picture(String url) throws IOException {
    byte[] content = file(url.substring(BASE.length())).getContentAsByteArray();
    return ImageIO.read(new ByteArrayInputStream(content));
  }

  private static void assertColour(BufferedImage picture, double x, double y, int expected) {
    int found = picture.getRGB((int) (picture.getWidth() * x), (int) (picture.getHeight() * y));
    for (int shift = 0; shift <= 16; shift += 8) {
      assertThat(found >> shift & 255).isCloseTo(expected >> shift & 255, Offset.offset(24));
    }
  }
}
