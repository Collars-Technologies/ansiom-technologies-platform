package com.ansiom.api.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import com.ansiom.api.IntegrationTest;
import java.util.List;
import org.junit.jupiter.api.Test;

/** The public catalogue, read from the real seed data. */
class CatalogueTest extends IntegrationTest {
  @Test
  void everyPublishedMachineOpensInBothLanguages() {
    List<String> slugs =
        jdbc.sql("select slug from machines where status = 'PUBLISHED' and legacy_id is not null")
            .query(String.class)
            .list();
    assertThat(slugs).hasSizeGreaterThanOrEqualTo(26);
    for (String slug : slugs) {
      for (String locale : List.of("en", "hi")) {
        Reply reply = get("/machines/" + slug + "?locale=" + locale);
        assertThat(reply.status()).as(slug).isEqualTo(200);
        assertThat(reply.<String>read("$.card.name")).as(slug).isNotBlank();
        assertThat(reply.<String>read("$.seoTitle")).as(slug).hasSizeLessThan(60);
        assertThat(reply.<String>read("$.seoDescription")).as(slug).hasSizeLessThan(155);
      }
    }
  }

  @Test
  void doubtfulSpecsAndDraftsStayHidden() {
    String slug =
        jdbc.sql(
                """
                select m.slug from machines m join machine_specs s on s.machine_id = m.id
                 where s.needs_review and m.status = 'PUBLISHED' order by m.id limit 1\
                """)
            .query(String.class)
            .single();
    String doubtful =
        jdbc.sql(
                """
                select s.label_en from machines m join machine_specs s on s.machine_id = m.id
                 where s.needs_review and m.slug = ? order by s.sort_order limit 1\
                """)
            .param(slug)
            .query(String.class)
            .single();
    List<String> shown = get("/machines/" + slug).read("$.specs[*].label");
    assertThat(shown).isNotEmpty().doesNotContain(doubtful);

    String draft =
        jdbc.sql(
                "select slug from machines where status = 'DRAFT' and legacy_id is not null limit 1")
            .query(String.class)
            .single();
    assertThat(get("/machines/" + draft).status()).isEqualTo(404);
  }

  @Test
  void pricesAreNotPublishedUntilConfirmed() {
    Long withPrice =
        jdbc.sql("select count(*) from machines where price_public and legacy_id is not null")
            .query(Long.class)
            .single();
    assertThat(withPrice).isZero();
  }

  @Test
  void filtersAndSearchNarrowTheList() {
    long all = get("/machines?size=1").number("$.totalItems");
    Reply divisions = get("/divisions");
    long sum = 0;
    for (String slug : divisions.<List<String>>read("$[*].slug")) {
      Reply filtered = get("/machines?size=100&division=" + slug);
      sum += filtered.number("$.totalItems");
      assertThat(filtered.<List<String>>read("$.items[*].division.slug")).allMatch(slug::equals);
    }
    assertThat(sum).isEqualTo(all);

    Reply lathes = get("/machines?size=100&q=LATHE");
    assertThat(lathes.number("$.totalItems")).isBetween(1L, all - 1);
    assertThat(lathes.<List<String>>read("$.items[*].name"))
        .allMatch(n -> n.toLowerCase(java.util.Locale.ROOT).contains("lathe"));
    // A percent sign is searched for literally, not used as a wildcard.
    assertThat(get("/machines?q=%25").number("$.totalItems")).isZero();
    assertThat(get("/machines?size=5000").number("$.size")).isEqualTo(100);

    String industry = get("/industries").read("$[0].slug");
    assertThat(get("/industries/" + industry).status()).isEqualTo(200);
    assertThat(get("/machines?industry=" + industry).number("$.totalItems")).isPositive();
  }

  @Test
  void sitemapListsOnlyPagesThatOpen() {
    List<String> paths = get("/sitemap").read("$[*].path");
    assertThat(paths).doesNotHaveDuplicates().anyMatch(p -> p.startsWith("/machines/stone-cnc/"));
    for (String path : paths) {
      String slug = path.substring(path.lastIndexOf('/') + 1);
      if (path.contains("/category/")) {
        assertThat(get("/categories/" + slug).status()).as(path).isEqualTo(200);
      } else if (path.startsWith("/machines/") && path.split("/").length == 4) {
        assertThat(get("/machines/" + slug).<String>read("$.card.path")).isEqualTo(path);
      }
    }
  }

  @Test
  void oldMachineAddressesLeadToRealPages() {
    Reply redirects = get("/redirects");
    List<String> targets = redirects.read("$[*].to");
    List<String> sources = redirects.read("$[*].from");
    List<String> sitemap = get("/sitemap").read("$[*].path");
    assertThat(sources).hasSizeGreaterThanOrEqualTo(37).doesNotContainAnyElementsOf(targets);
    assertThat(targets.stream().filter(t -> t.startsWith("/machines/")).toList())
        .isNotEmpty()
        .allMatch(path -> sitemap.contains(path) || path.equals("/machines/wood-cnc"));
    // The wood page opens, but stays out of the sitemap until it has a machine.
    assertThat(get("/divisions").<List<String>>read("$[*].slug")).contains("wood-cnc");
    assertThat(sitemap).doesNotContain("/machines/wood-cnc");
  }
}
