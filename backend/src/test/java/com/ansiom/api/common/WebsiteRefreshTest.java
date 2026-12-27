package com.ansiom.api.common;

import static org.assertj.core.api.Assertions.assertThat;

import com.ansiom.api.IntegrationTest;
import com.ansiom.api.common.crud.ContentChanged;
import com.ansiom.api.common.crud.SiteRefresher;
import com.ansiom.api.user.Role;
import com.jayway.jsonpath.JsonPath;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.BooleanSupplier;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** What the website is told after an edit. */
class WebsiteRefreshTest extends IntegrationTest {
  private static final String SLUG = "single-head-stone-engraving-cnc";
  @Autowired private SiteRefresher refresher;
  private String token;
  private long id;

  @BeforeEach
  void quiet() throws InterruptedException {
    token = signIn(Role.CONTENT);
    id = jdbc.sql("select id from machines where slug = ?").param(SLUG).query(Long.class).single();
    // Lets the messages of earlier tests pass.
    Thread.sleep(1500);
    WEBSITE.forget();
  }

  @Test
  void anEditSendsOneRefreshThatNamesOnlyWhatShowsTheMachine() throws InterruptedException {
    specs(get("/admin/machines/" + id, token).number("$.version"));
    String path = get("/machines/" + SLUG).read("$.card.path");
    until(() -> WEBSITE.drawn.contains("/from-the-map"));
    Thread.sleep(1500);
    assertThat(WEBSITE.drawn).startsWith(path, "/hi" + path, "/", "/hi", "/machines");
    List<String> texts =
        jdbc.sql(
                "select 'page-' || slug from landing_pages p where exists (select 1 from"
                    + " landing_page_machines where page_id = p.id and machine_id = :id) union all"
                    + " select 'post-' || slug from blog_posts p where exists (select 1 from"
                    + " blog_post_machines where post_id = p.id and machine_id = :id)")
            .param("id", id)
            .query(String.class)
            .list();
    assertThat(texts).isNotEmpty();
    assertThat(WEBSITE.refreshed).hasSize(1);
    assertThat(JsonPath.<List<String>>read(WEBSITE.refreshed.getFirst(), "$.tags"))
        .contains("category-engraving")
        .containsAll(texts)
        .hasSize(texts.size() + 1);
  }

  /** Sent directly, because two saves on a busy computer can be further apart than 0.3 seconds. */
  @Test
  void quickEditsShareTheirRefreshes() throws InterruptedException {
    refresher.collect(new ContentChanged(Set.of("category-one"), List.of("/one"), false));
    refresher.collect(new ContentChanged(Set.of("category-two"), List.of("/two"), false));
    until(() -> WEBSITE.drawn.contains("/hi/two"));
    assertThat(WEBSITE.drawn).containsExactly("/one", "/hi/one", "/two", "/hi/two");
    assertThat(WEBSITE.refreshed)
        .singleElement()
        .satisfies(sent -> assertThat(sent).contains("\"category-one\"", "\"category-two\""));
  }

  @Test
  void aNewNameRefreshesTheWholeCatalogue() throws InterruptedException {
    Reply m = get("/admin/machines/" + id, token);
    Map<String, Object> text = new HashMap<>(m.<Map<String, Object>>read("$.translations.en"));
    Object name = text.put("name", "Another name");
    m = translation(m.number("$.version"), text);
    until(() -> !WEBSITE.refreshed.isEmpty());
    assertThat(WEBSITE.refreshed.getFirst()).contains("\"machine\"");
    text.put("name", name);
    translation(m.number("$.version"), text);
  }

  @Test
  void draftsAndUnusedFilesChangeNothingForVisitors() throws InterruptedException {
    Reply copy = post("/admin/machines/" + id + "/duplicate", token, null);
    long version = copy.number("$.version");
    var body = Map.of("version", version, "items", List.of());
    assertThat(put("/admin/machines/" + copy.id() + "/specs", token, body).status()).isEqualTo(200);
    Thread.sleep(800);
    assertThat(WEBSITE.refreshed).isEmpty();
  }

  @Test
  void aFailedRefreshIsTriedAgain() throws InterruptedException {
    WEBSITE.failures.set(1);
    specs(get("/admin/machines/" + id, token).number("$.version"));
    until(() -> !WEBSITE.refreshed.isEmpty());
    assertThat(WEBSITE.refreshed.getFirst()).contains("\"category-engraving\"");
  }

  @Test
  void aNewEditStopsTheDrawingOfPagesThatItMakesOldAgain() throws InterruptedException {
    WEBSITE.drawingTakes.set(200);
    List<String> many = IntStream.range(0, 40).mapToObj(n -> "/old-" + n).toList();
    refresher.collect(new ContentChanged(Set.of("category-one"), many, false));
    until(() -> WEBSITE.drawn.contains("/old-1"));
    refresher.collect(new ContentChanged(Set.of("category-two"), List.of("/new"), false));
    until(() -> WEBSITE.drawn.contains("/hi/new"));
    assertThat(WEBSITE.drawn).hasSizeLessThan(8);
  }

  @Test
  void theEditorIsToldHonestlyWhetherTheWebsiteAnswered() {
    assertThat(post("/admin/website/refresh?type=machine", token, null).status()).isEqualTo(204);
    WEBSITE.failures.set(1);
    Reply failed = post("/admin/website/refresh?type=machine", token, null);
    assertThat(failed.status()).isEqualTo(502);
    assertThat(failed.<String>read("$.code")).isEqualTo("WEBSITE_UNREACHABLE");
    assertThat(post("/admin/website/refresh?type=other", token, null).status()).isEqualTo(400);
    String sales = signIn(Role.SALES);
    assertThat(post("/admin/website/refresh?type=machine", sales, null).status()).isEqualTo(403);
    assertThat(post("/admin/website/refresh?type=machine", null, null).status()).isEqualTo(401);
  }

  /** Saves the specs as they are. */
  private Reply specs(long version) {
    List<Object> items = get("/admin/machines/" + id, token).read("$.specs");
    Reply saved =
        put("/admin/machines/" + id + "/specs", token, Map.of("version", version, "items", items));
    assertThat(saved.status()).isEqualTo(200);
    return saved;
  }

  private Reply translation(long version, Map<String, Object> text) {
    var body = Map.of("version", version, "text", text);
    Reply saved = put("/admin/machines/" + id + "/translations/en", token, body);
    assertThat(saved.status()).isEqualTo(200);
    return saved;
  }

  private static void until(BooleanSupplier done) throws InterruptedException {
    long end = System.nanoTime() + Duration.ofSeconds(8).toNanos();
    while (!done.getAsBoolean() && System.nanoTime() < end) {
      Thread.sleep(50);
    }
    assertThat(done.getAsBoolean()).isTrue();
  }
}
