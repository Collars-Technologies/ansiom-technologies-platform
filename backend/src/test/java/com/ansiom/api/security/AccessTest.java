package com.ansiom.api.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.ansiom.api.IntegrationTest;
import com.ansiom.api.user.Role;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

/** Checks every admin area against every role. */
class AccessTest extends IntegrationTest {
  @Autowired private ApplicationContext beans;

  private static final List<String> SALES_AREAS =
      List.of(
          "/admin/enquiries",
          "/admin/enquiries/assignees",
          "/admin/dashboard/enquiries",
          "/admin/newsletter",
          "/admin/newsletter/export");
  private static final List<String> CONTENT_AREAS =
      List.of(
          "/admin/dashboard/content",
          "/admin/media",
          "/admin/pages",
          "/admin/blog/posts",
          "/admin/blog/categories",
          "/admin/blog/authors",
          "/admin/testimonials",
          "/admin/faqs",
          "/admin/banners",
          "/admin/redirects");
  private static final List<String> CATALOGUE_AREAS =
      List.of("/admin/machines", "/admin/divisions", "/admin/categories", "/admin/industries");
  private static final List<String> SYSTEM_AREAS =
      List.of("/admin/users", "/admin/settings", "/admin/audit-log");

  @Test
  void eachRoleSeesOnlyItsOwnAreas() {
    String admin = signIn(Role.SUPER_ADMIN);
    String sales = signIn(Role.SALES);
    String content = signIn(Role.CONTENT);
    check(SALES_AREAS, admin, 200, sales, 200, content, 403);
    check(CONTENT_AREAS, admin, 200, sales, 403, content, 200);
    check(CATALOGUE_AREAS, admin, 200, sales, 200, content, 200);
    check(SYSTEM_AREAS, admin, 200, sales, 403, content, 403);
  }

  private void check(
      List<String> paths, String admin, int a, String sales, int s, String content, int c) {
    for (String path : paths) {
      assertThat(get(path).status()).as("visitor " + path).isEqualTo(401);
      assertThat(get(path, admin).status()).as("admin " + path).isEqualTo(a);
      assertThat(get(path, sales).status()).as("sales " + path).isEqualTo(s);
      assertThat(get(path, content).status()).as("content " + path).isEqualTo(c);
    }
  }

  @Test
  void salesCannotChangeTheCatalogueOrEraseEnquiries() {
    String sales = signIn(Role.SALES);
    for (String path : CATALOGUE_AREAS) {
      assertThat(post(path, sales, "{}").status()).as(path).isEqualTo(403);
      assertThat(delete(path + "/1", sales).status()).as(path).isEqualTo(403);
    }
    Reply refused = delete("/admin/enquiries/1/permanent", sales);
    assertThat(refused.status()).isEqualTo(403);
    assertThat(refused.<String>read("$.code")).isEqualTo("FORBIDDEN");
  }

  @Test
  void unlistedPathsAreClosed() {
    assertThat(get("/admin/something-new", signIn(Role.SUPER_ADMIN)).status()).isEqualTo(403);
    assertThat(send(MockMvcRequestBuilders.get("/actuator/env")).status()).isEqualTo(401);
    assertThat(send(MockMvcRequestBuilders.get("/actuator/health")).status()).isEqualTo(200);
    // Hosts ask every few seconds. A question to the database would never let it sleep.
    assertThat(beans.containsBean("dbHealthContributor")).isFalse();
  }

  @Test
  void apiDocumentationListsThePublicAndAdminEndpoints() {
    Reply docs = send(MockMvcRequestBuilders.get("/v3/api-docs"));
    assertThat(docs.status()).isEqualTo(200);
    assertThat(docs.body())
        .contains("/api/v1/enquiries", "/api/v1/admin/machines/{id}/specs", "\"bearer\"");
  }

  @Test
  void errorsShareOneFormat() {
    Reply broken = post("/enquiries", null, "{not json");
    assertThat(broken.status()).isEqualTo(400);
    assertThat(broken.<String>read("$.code")).isEqualTo("BAD_REQUEST");
    assertThat(broken.<String>read("$.traceId")).isEqualTo(broken.raw().getHeader("X-Trace-Id"));
    assertThat(get("/machines?locale=xx").status()).isEqualTo(400);
    assertThat(get("/nothing-here").status()).isEqualTo(404);
    assertThat(call(HttpMethod.DELETE, "/enquiries", null, null).status()).isEqualTo(405);
  }
}
