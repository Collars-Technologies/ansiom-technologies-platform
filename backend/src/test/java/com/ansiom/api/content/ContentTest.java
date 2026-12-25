package com.ansiom.api.content;

import static org.assertj.core.api.Assertions.assertThat;

import com.ansiom.api.IntegrationTest;
import com.ansiom.api.user.Role;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ContentTest extends IntegrationTest {
  private String token;

  @BeforeEach
  void signIn() {
    token = signIn(Role.CONTENT);
  }

  @Test
  void seededContentIsPublicExceptUnverifiedTestimonials() {
    assertThat(get("/testimonials").<List<Object>>read("$")).isEmpty();
    assertThat(get("/blog/posts").number("$.totalItems")).isGreaterThanOrEqualTo(6);
    assertThat(get("/pages").<List<String>>read("$[?(@.kind=='CITY')].slug")).hasSize(6);
    // City pages without local facts stay away from search engines.
    assertThat(get("/sitemap").<List<String>>read("$[*].path"))
        .contains("/locations/cnc-machine-in-jodhpur", "/solutions/stone-bridge-saw-machine")
        .doesNotContain("/locations/cnc-machine-in-mumbai");
  }

  @Test
  void blogPostIsCleanedPublishedAndListed() {
    String unique = UUID.randomUUID().toString();
    long category =
        post("/admin/blog/categories", token, Map.of("slug", "c-" + unique, "nameEn", "News")).id();
    long author =
        post("/admin/blog/authors", token, Map.of("slug", "a-" + unique, "name", "Writer")).id();
    Map<String, Object> text = new HashMap<>();
    text.put("title", "Post " + unique);
    text.put("excerpt", "Short");
    text.put("bodyHtml", "<h2>Hi</h2><script>bad()</script><p>" + "word ".repeat(600) + "</p>");
    text.put("seoTitle", "T");
    text.put("seoDescription", "D");
    text.put("complete", true);
    Map<String, Object> body = new HashMap<>();
    body.put("slug", "p-" + unique);
    body.put("categoryId", category);
    body.put("translations", Map.of("en", text));
    body.put("machineIds", List.of());
    Reply draft = post("/admin/blog/posts", token, body);
    assertThat(draft.status()).isEqualTo(201);
    String publish = "/admin/blog/posts/" + draft.id() + "/publish";
    assertThat(post(publish, token, null).<String>read("$.title")).contains("author");

    body.put("authorId", author);
    body.put("version", draft.number("$.version"));
    put("/admin/blog/posts/" + draft.id(), token, body);
    assertThat(post(publish, token, null).status()).isEqualTo(200);
    Reply page = get("/blog/posts/p-" + unique);
    assertThat(page.<String>read("$.bodyHtml")).contains("<h2>Hi</h2>").doesNotContain("bad");
    assertThat(page.number("$.post.readingMinutes")).isEqualTo(3);
    assertThat(get("/blog/posts?category=c-" + unique).number("$.totalItems")).isEqualTo(1);
    assertThat(get("/blog/posts?author=a-" + unique).number("$.totalItems")).isEqualTo(1);
    assertThat(get("/blog/posts?q=" + unique).number("$.totalItems")).isEqualTo(1);
    assertThat(get("/sitemap").<List<String>>read("$[*].path")).contains("/blog/p-" + unique);
  }

  @Test
  void readingTimeSentByTheEditorIsIgnored() {
    String unique = UUID.randomUUID().toString();
    long category =
        post("/admin/blog/categories", token, Map.of("slug", "r-" + unique, "nameEn", "News")).id();
    Map<String, Object> text = Map.of("title", "T", "readingMinutes", 99, "complete", true);
    Map<String, Object> body = new HashMap<>();
    body.put("slug", "r-" + unique);
    body.put("categoryId", category);
    body.put("translations", Map.of("en", text));
    body.put("machineIds", List.of());
    Reply draft = post("/admin/blog/posts", token, body);
    assertThat(draft.status()).isEqualTo(201);
    assertThat(draft.number("$.translations.en.readingMinutes")).isEqualTo(1);
  }

  @Test
  void cityPageWithoutRealContentCannotGoLive() {
    Map<String, Object> body = new HashMap<>();
    body.put("kind", "CITY");
    body.put("slug", "city-" + UUID.randomUUID());
    body.put("city", "Udaipur");
    body.put("indexable", false);
    body.put(
        "translations", Map.of("en", Map.of("h1", "CNC Machines in Udaipur", "complete", true)));
    body.put("machineIds", List.of());
    Reply page = post("/admin/pages", token, body);
    assertThat(page.status()).isEqualTo(201);
    assertThat(post("/admin/pages/" + page.id() + "/publish", token, null).status()).isEqualTo(422);
  }

  @Test
  void testimonialNeedsConfirmationBeforePublishing() {
    Map<String, Object> body = new HashMap<>();
    body.put("customerName", "Customer");
    body.put("quoteEn", "Good machine");
    body.put("verified", false);
    body.put("status", "PUBLISHED");
    assertThat(post("/admin/testimonials", token, body).status()).isEqualTo(400);
    body.put("verified", true);
    Reply saved = post("/admin/testimonials", token, body);
    assertThat(saved.status()).isEqualTo(201);
    assertThat(get("/testimonials").<List<Object>>read("$")).hasSize(1);
    assertThat(delete("/admin/testimonials/" + saved.id(), token).status()).isEqualTo(204);
  }

  @Test
  void bannersFollowTheirDatesAndRefuseScriptLinks() {
    Map<String, Object> body = new HashMap<>();
    body.put("titleEn", "Offer " + UUID.randomUUID());
    body.put("status", "PUBLISHED");
    body.put("linkUrl", "javascript:alert(1)");
    assertThat(post("/admin/banners", token, body).status()).isEqualTo(400);
    body.put("linkUrl", "/machines");
    assertThat(post("/admin/banners", token, body).status()).isEqualTo(201);
    assertThat(get("/banners").<List<String>>read("$[*].title"))
        .contains((String) body.get("titleEn"));
    body.put("titleEn", "Later");
    body.put("startsAt", Instant.now().plus(1, ChronoUnit.DAYS).toString());
    assertThat(post("/admin/banners", token, body).status()).isEqualTo(201);
    assertThat(get("/banners").<List<String>>read("$[*].title")).doesNotContain("Later");
  }

  @Test
  void faqsAreGroupedByMachine() {
    long machine =
        jdbc.sql(
                "select id from machines where status = 'PUBLISHED' and legacy_id is not null limit 1")
            .query(Long.class)
            .single();
    String slug =
        jdbc.sql("select slug from machines where id = ?")
            .param(machine)
            .query(String.class)
            .single();
    Map<String, Object> body = new HashMap<>();
    body.put("machineId", machine);
    body.put("questionEn", "Question " + UUID.randomUUID());
    body.put("answerEn", "Answer");
    body.put("status", "PUBLISHED");
    assertThat(post("/admin/faqs", token, body).status()).isEqualTo(201);
    String question = (String) body.get("questionEn");
    assertThat(get("/faqs?machine=" + slug).<List<String>>read("$[*].question")).contains(question);
    assertThat(get("/faqs").<List<String>>read("$[*].question")).doesNotContain(question);
  }

  @Test
  void settingsAreCheckedAndPrivateOnesStayPrivate() {
    String admin = signIn(Role.SUPER_ADMIN);
    assertThat(get("/settings").<Map<String, String>>read("$"))
        .containsEntry("phone", "+918290717287")
        .doesNotContainKey("sales_inbox");
    Reply saved = put("/admin/settings", admin, Map.of("youtube_url", "https://youtube.com/@x"));
    assertThat(saved.<String>read("$.youtube_url")).isEqualTo("https://youtube.com/@x");
    put("/admin/settings", admin, Map.of("youtube_url", ""));
    assertThat(put("/admin/settings", admin, Map.of("phone", "123")).status()).isEqualTo(400);
    assertThat(put("/admin/settings", admin, Map.of("unknown", "x")).status()).isEqualTo(400);
  }
}
