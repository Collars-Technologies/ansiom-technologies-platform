package com.ansiom.api.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import com.ansiom.api.IntegrationTest;
import com.ansiom.api.user.Role;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class MachineAdminTest extends IntegrationTest {
  private String token;

  @BeforeEach
  void signIn() {
    token = signIn(Role.CONTENT);
  }

  @Test
  void draftIsFinishedPublishedAndMoved() {
    String slug = "test-" + UUID.randomUUID();
    Reply created = post("/admin/machines", token, machine(slug, null, "Test lathe"));
    assertThat(created.status()).isEqualTo(201);
    long id = created.id();
    assertThat(get("/machines/" + slug).status()).isEqualTo(404);

    Reply tooEarly = post("/admin/machines/" + id + "/publish", token, null);
    assertThat(tooEarly.status()).isEqualTo(422);
    assertThat(tooEarly.<String>read("$.code")).isEqualTo("NOT_READY");

    Map<String, Object> placeholder = text("Test lathe", "[PLACEHOLDER] text");
    Reply saved = translation(id, "en", created.number("$.version"), placeholder);
    assertThat(post("/admin/machines/" + id + "/publish", token, null).status()).isEqualTo(422);
    saved = translation(id, "en", saved.number("$.version"), text("Test lathe", "Real text"));
    assertThat(saved.status()).isEqualTo(200);
    Reply published = post("/admin/machines/" + id + "/publish", token, null);
    assertThat(published.status()).isEqualTo(200);
    assertThat(get("/machines/" + slug).status()).isEqualTo(200);

    // Moving twice and back must never leave a chain or a loop.
    String oldPath = published.read("$.path");
    long version = published.number("$.version");
    for (String next : List.of(slug + "-b", slug + "-c", slug)) {
      Map<String, Object> body = machine(next, version, "Test lathe");
      body.put("translations", Map.of("en", text("Test lathe", "Real text")));
      Reply moved = put("/admin/machines/" + id, token, body);
      assertThat(moved.status()).isEqualTo(200);
      version = moved.number("$.version");
    }
    Reply redirects = get("/redirects");
    assertThat(redirects.<List<String>>read("$[*].from"))
        .contains(oldPath + "-b", oldPath + "-c")
        .doesNotContain(oldPath);
    assertThat(redirects.<List<String>>read("$[?(@.from=='" + oldPath + "-b')].to"))
        .containsExactly(oldPath);

    // A live page cannot be made incomplete.
    Reply emptied = translation(id, "en", version, text("Test lathe", ""));
    assertThat(emptied.status()).isEqualTo(422);
    assertThat(get("/machines/" + slug).<String>read("$.description")).isEqualTo("Real text");

    assertThat(delete("/admin/machines/" + id, token).status()).isEqualTo(204);
    assertThat(get("/machines/" + slug).status()).isEqualTo(404);
    assertThat(get("/admin/machines/" + id, token).<String>read("$.status")).isEqualTo("ARCHIVED");
  }

  @Test
  void onlyAnArchivedUnusedMachineIsErasedForGood() {
    long id = publishedMachine("test-" + UUID.randomUUID()).id();
    String admin = signIn(Role.SUPER_ADMIN);
    String erase = "/admin/machines/" + id + "/permanent";
    assertThat(delete(erase, token).status()).isEqualTo(403);
    assertThat(delete(erase, admin).<String>read("$.code")).isEqualTo("NOT_ARCHIVED");
    assertThat(delete("/admin/machines/" + id, admin).status()).isEqualTo(204);

    // A guide keeps its machines in order, so a gap must not appear.
    long page = jdbc.sql("select min(id) from landing_pages").query(Long.class).single();
    jdbc.sql(
            "insert into landing_page_machines (page_id, sort_order, machine_id) values (?, 999, ?)")
        .params(page, id)
        .update();
    assertThat(delete(erase, admin).<String>read("$.code")).isEqualTo("IN_USE");
    jdbc.sql("delete from landing_page_machines where machine_id = ?").param(id).update();

    assertThat(delete(erase, admin).status()).isEqualTo(204);
    assertThat(get("/admin/machines/" + id, admin).status()).isEqualTo(404);
  }

  @Test
  void hindiAppearsOnlyWhenComplete() {
    String slug = "test-" + UUID.randomUUID();
    Reply m = publishedMachine(slug);
    Map<String, Object> hindi = text("परीक्षण खराद", "हिंदी विवरण");
    hindi.put("complete", false);
    m = translation(m.id(), "hi", m.number("$.version"), hindi);
    Reply page = get("/machines/" + slug + "?locale=hi");
    assertThat(page.<String>read("$.locale")).isEqualTo("en");
    assertThat(page.<String>read("$.card.name")).isEqualTo("Test lathe");
    hindi.put("complete", true);
    assertThat(translation(m.id(), "hi", m.number("$.version"), hindi).status()).isEqualTo(200);
    page = get("/machines/" + slug + "?locale=hi");
    assertThat(page.<String>read("$.locale")).isEqualTo("hi");
    assertThat(page.<String>read("$.card.name")).isEqualTo("परीक्षण खराद");
  }

  @Test
  void twoEditorsCannotOverwriteEachOther() {
    Reply m = publishedMachine("test-" + UUID.randomUUID());
    long version = m.number("$.version");
    Map<String, Object> specs =
        Map.of("version", version, "items", List.of(spec("Power", "5 kW", false)));
    assertThat(put("/admin/machines/" + m.id() + "/specs", token, specs).status()).isEqualTo(200);
    Reply second = put("/admin/machines/" + m.id() + "/specs", token, specs);
    assertThat(second.status()).isEqualTo(409);
    assertThat(second.<String>read("$.code")).isEqualTo("STALE_VERSION");
  }

  @Test
  void specsKeepTheirOrderAndDoubtfulOnesStayPrivate() {
    String slug = "test-" + UUID.randomUUID();
    Reply m = publishedMachine(slug);
    List<Object> items =
        List.of(spec("C", "3", false), spec("A", "1", true), spec("B", "2", false));
    Reply saved =
        put(
            "/admin/machines/" + m.id() + "/specs",
            token,
            Map.of("version", m.number("$.version"), "items", items));
    assertThat(saved.<List<String>>read("$.specs[*].labelEn")).containsExactly("C", "A", "B");
    assertThat(get("/machines/" + slug).<List<String>>read("$.specs[*].label"))
        .containsExactly("C", "B");
    Reply invalid =
        put(
            "/admin/machines/" + m.id() + "/specs",
            token,
            Map.of("version", saved.number("$.version"), "items", List.of(spec("", "x", false))));
    assertThat(invalid.status()).isEqualTo(400);
    assertThat(invalid.<String>read("$.errors[0].field")).isEqualTo("items[0].labelEn");
  }

  @Test
  void mediaRolesAreChecked() {
    Reply m = publishedMachine("test-" + UUID.randomUUID());
    List<Long> images =
        jdbc.sql("select id from media_assets where kind = 'IMAGE' order by id limit 2")
            .query(Long.class)
            .list();
    String path = "/admin/machines/" + m.id() + "/media";
    long version = m.number("$.version");
    assertThat(put(path, token, links(version, images, "HERO", "HERO")).status()).isEqualTo(400);
    assertThat(put(path, token, links(version, images, "MODEL_3D", "HERO")).status())
        .isEqualTo(400);
    Reply ok = put(path, token, links(version, images, "HERO", "GALLERY"));
    assertThat(ok.status()).isEqualTo(200);
    // Swapping the two in one save must not trip the "one main image" rule in the database.
    Reply swapped = put(path, token, links(ok.number("$.version"), images, "GALLERY", "HERO"));
    assertThat(swapped.status()).isEqualTo(200);
    Reply inUse = delete("/admin/media/" + images.getFirst(), token);
    assertThat(inUse.status()).isEqualTo(409);
    assertThat(inUse.<String>read("$.code")).isEqualTo("IN_USE");
  }

  @Test
  void duplicateIsADraftWithAFreeAddress() {
    long id =
        jdbc.sql("select id from machines where legacy_id is not null order by id limit 1")
            .query(Long.class)
            .single();
    Reply original = get("/admin/machines/" + id, token);
    Reply first = post("/admin/machines/" + id + "/duplicate", token, null);
    Reply second = post("/admin/machines/" + id + "/duplicate", token, null);
    assertThat(first.status()).isEqualTo(201);
    assertThat(second.<String>read("$.slug")).isNotEqualTo(first.read("$.slug"));
    assertThat(first.<String>read("$.status")).isEqualTo("DRAFT");
    assertThat(first.<List<Object>>read("$.specs")).isEqualTo(original.read("$.specs"));
  }

  @Test
  void orderCanBeChanged() {
    Reply list = get("/admin/machines?size=100", token);
    List<Long> ids = new ArrayList<>();
    list.<List<Number>>read("$.items[*].id").forEach(n -> ids.add(n.longValue()));
    List<Long> reversed = ids.reversed();
    assertThat(put("/admin/machines/order", token, Map.of("ids", reversed)).status())
        .isEqualTo(204);
    assertThat(get("/admin/machines?size=1", token).number("$.items[0].id"))
        .isEqualTo(reversed.getFirst());
    put("/admin/machines/order", token, Map.of("ids", ids));
  }

  @Test
  void badInputIsExplained() {
    Map<String, Object> body = machine("Bad Slug!", null, "x");
    Reply reply = post("/admin/machines", token, body);
    assertThat(reply.status()).isEqualTo(400);
    assertThat(reply.<List<String>>read("$.errors[*].field")).containsExactly("slug");
    body = machine("test-" + UUID.randomUUID(), null, "x");
    body.put("categoryId", 999_999);
    assertThat(post("/admin/machines", token, body).status()).isEqualTo(400);
    body.put("translations", Map.of("hi", text("x", "x")));
    assertThat(post("/admin/machines", token, body).<String>read("$.errors[0].field"))
        .startsWith("translations");
  }

  @Test
  void categoryWithMachinesCannotBeDeleted() {
    Reply reply = delete("/admin/categories/" + categoryId(), token);
    assertThat(reply.status()).isEqualTo(409);
    assertThat(reply.<String>read("$.code")).isEqualTo("IN_USE");
  }

  private Reply publishedMachine(String slug) {
    Map<String, Object> body = machine(slug, null, "Test lathe");
    body.put("translations", Map.of("en", text("Test lathe", "Real text")));
    long id = post("/admin/machines", token, body).id();
    return post("/admin/machines/" + id + "/publish", token, null);
  }

  private Reply translation(long id, String locale, long version, Map<String, Object> text) {
    return put(
        "/admin/machines/" + id + "/translations/" + locale,
        token,
        Map.of("version", version, "text", text));
  }

  private long categoryId() {
    return jdbc.sql(
            "select category_id from machines where legacy_id is not null order by id limit 1")
        .query(Long.class)
        .single();
  }

  private Map<String, Object> machine(String slug, Long version, String name) {
    Map<String, Object> body = new HashMap<>();
    body.put("categoryId", categoryId());
    body.put("slug", slug);
    body.put("availability", "AVAILABLE");
    body.put("featured", false);
    body.put("pricePublic", false);
    body.put("translations", Map.of("en", Map.of("name", name, "complete", false)));
    body.put("industryIds", List.of());
    body.put("version", version);
    return body;
  }

  private static Map<String, Object> text(String name, String description) {
    Map<String, Object> text = new HashMap<>();
    text.put("name", name);
    text.put("summary", "Summary");
    text.put("description", description);
    text.put("seoTitle", "SEO title");
    text.put("seoDescription", "SEO description");
    text.put("complete", true);
    return text;
  }

  private static Map<String, Object> spec(String label, String value, boolean review) {
    return Map.of("labelEn", label, "valueEn", value, "highlight", false, "needsReview", review);
  }

  private static Map<String, Object> links(
      long version, List<Long> media, String first, String second) {
    return Map.of(
        "version",
        version,
        "items",
        List.of(
            Map.of("mediaId", media.get(0), "role", first),
            Map.of("mediaId", media.get(1), "role", second)));
  }
}
