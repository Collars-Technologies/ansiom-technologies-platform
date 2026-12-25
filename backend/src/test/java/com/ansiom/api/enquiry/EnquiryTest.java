package com.ansiom.api.enquiry;

import static org.assertj.core.api.Assertions.assertThat;

import com.ansiom.api.IntegrationTest;
import com.ansiom.api.user.Role;
import com.ansiom.api.user.User;
import jakarta.mail.internet.MimeMessage;
import java.io.ByteArrayInputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.Predicate;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

class EnquiryTest extends IntegrationTest {
  private static final String SALES_INBOX = "contact@ansiomtech.com";

  @Autowired private EmailOutbox outbox;

  @Test
  void enquiryIsStoredAndBothEmailsAreSent() throws Exception {
    String slug =
        jdbc.sql(
                "select slug from machines where status = 'PUBLISHED' and legacy_id is not null limit 1")
            .query(String.class)
            .single();
    String email = UUID.randomUUID() + "@customer.test";
    Map<String, Object> body = enquiry("Ramesh <b>Kumar</b>");
    body.put("email", email);
    body.put("machine", slug);
    body.put("message", "Visit http://spam.test");
    Reply reply = post("/enquiries", null, body);
    assertThat(reply.status()).isEqualTo(201);
    String reference = reply.read("$.reference");
    assertThat(reference).matches("AT-\\d{4}-\\d{5}");

    MimeMessage toCustomer = awaitMail(email);
    awaitText(SALES_INBOX, reference);
    assertThat(toCustomer.getSubject()).contains(reference);
    assertThat(text(toCustomer)).contains(reference).doesNotContain("spam.test", "Ramesh", "{{");
    MimeMessage toSales =
        mailsTo(SALES_INBOX).stream()
            .filter(m -> text(m).contains(reference))
            .findFirst()
            .orElseThrow();
    String html = text(toSales).substring(text(toSales).indexOf("<div"));
    assertThat(html)
        .contains("+91 98765 43210", "&lt;b&gt;Kumar", "https://wa.me/919876543210")
        .doesNotContain("<b>Kumar", "{{");
    assertThat(toSales.getReplyTo()[0].toString()).isEqualTo(email);

    Reply found = get("/admin/enquiries?q=" + reference, signIn(Role.SALES));
    assertThat(found.<String>read("$.items[0].phone")).isEqualTo("+919876543210");
    assertThat(found.<String>read("$.items[0].status")).isEqualTo("NEW");
    assertThat(found.<String>read("$.items[0].machine")).isNotEqualTo(slug);
  }

  @Test
  void hindiVisitorsGetAHindiEmail() throws Exception {
    String email = UUID.randomUUID() + "@customer.test";
    Map<String, Object> body = enquiry("रमेश");
    body.put("email", email);
    body.put("locale", "hi");
    post("/enquiries", null, body);
    outbox.sendDue();
    assertThat(awaitMail(email).getSubject()).contains("पूछताछ");
  }

  @Test
  void phoneAndConsentAreRequired() {
    Map<String, Object> body = enquiry("A");
    body.remove("phone");
    body.put("consent", false);
    Reply reply = post("/enquiries", null, body);
    assertThat(reply.status()).isEqualTo(400);
    assertThat(reply.<List<String>>read("$.errors[*].field"))
        .containsExactlyInAnyOrder("phone", "consent");
    body = enquiry("A");
    body.put("phone", "12345");
    assertThat(post("/enquiries", null, body).<String>read("$.errors[0].field")).isEqualTo("phone");
  }

  @Test
  void botsThatFillTheTrapGetANormalAnswerButNoEmail() {
    Map<String, Object> body = enquiry("Bot");
    body.put("website", "http://spam.test");
    Reply reply = post("/enquiries", null, body);
    assertThat(reply.status()).isEqualTo(201);
    String reference = reply.read("$.reference");
    long emails =
        jdbc.sql(
                """
                select count(*) from email_outbox o join enquiries e on e.id = o.enquiry_id
                 where e.reference = ?\
                """)
            .param(reference)
            .query(Long.class)
            .single();
    assertThat(emails).isZero();
    String sales = signIn(Role.SALES);
    assertThat(get("/admin/enquiries?q=" + reference, sales).number("$.totalItems")).isZero();
    assertThat(get("/admin/enquiries?spam=true&q=" + reference, sales).number("$.totalItems"))
        .isEqualTo(1);
  }

  @Test
  void doubleTapStoresOneEnquiry() throws Exception {
    String key = UUID.randomUUID().toString();
    Callable<Reply> tap = () -> submitWithKey(key);
    try (var pool = Executors.newFixedThreadPool(4)) {
      List<Future<Reply>> replies = pool.invokeAll(List.of(tap, tap, tap, tap));
      String reference = replies.getFirst().get().read("$.reference");
      for (Future<Reply> reply : replies) {
        assertThat(reply.get().status()).isEqualTo(201);
        assertThat(reply.get().<String>read("$.reference")).isEqualTo(reference);
      }
    }
    long stored =
        jdbc.sql("select count(*) from enquiries where idempotency_key = cast(? as uuid)")
            .param(key)
            .query(Long.class)
            .single();
    assertThat(stored).isEqualTo(1);
  }

  @Test
  void sixthEnquiryFromOneAddressIsRefusedButMistakesDoNotCount() {
    Map<String, Object> wrong = enquiry("A");
    wrong.put("phone", "1");
    for (int i = 0; i < 8; i++) {
      assertThat(post("/enquiries", null, wrong).status()).isEqualTo(400);
    }
    for (int i = 0; i < 5; i++) {
      assertThat(post("/enquiries", null, enquiry("A")).status()).isEqualTo(201);
    }
    assertThat(post("/enquiries", null, enquiry("A")).status()).isEqualTo(429);
  }

  @Test
  void mailOutageDelaysTheEmailButKeepsTheEnquiry() {
    String email = UUID.randomUUID() + "@customer.test";
    Map<String, Object> body = enquiry("Outage");
    body.put("email", email);
    MAIL.stop();
    try {
      assertThat(post("/enquiries", null, body).status()).isEqualTo(201);
      Map<String, Object> row = awaitOutbox(email, r -> r.get("last_error") != null);
      assertThat(row).containsEntry("status", "PENDING").containsEntry("attempts", 1);
    } finally {
      MAIL.start();
    }
    jdbc.sql("update email_outbox set next_attempt_at = now() where recipient = ?")
        .param(email)
        .update();
    outbox.sendDue();
    assertThat(outboxRow(email)).containsEntry("status", "SENT");
  }

  @Test
  void salesSeesAFailedEmailAndSendsItAgain() {
    String sales = signIn(Role.SALES);
    String email = UUID.randomUUID() + "@customer.test";
    Map<String, Object> body = enquiry("Retry");
    body.put("email", email);
    String reference = post("/enquiries", null, body).read("$.reference");
    awaitOutbox(email, r -> r.get("status").equals("SENT"));
    jdbc.sql(
            """
            update email_outbox set status = 'FAILED', attempts = 10, last_error = 'x'
             where recipient = ?\
            """)
        .param(email)
        .update();
    long id = get("/admin/enquiries?q=" + reference, sales).number("$.items[0].id");
    Reply detail = get("/admin/enquiries/" + id, sales);
    assertThat(detail.<List<String>>read("$.emails[*].status")).hasSize(2).contains("FAILED");
    String failed = "$.emails[?(@.status == 'FAILED')].id";
    long emailId = detail.<List<Number>>read(failed).getFirst().longValue();

    String path = "/admin/enquiries/" + id + "/emails/" + emailId + "/retry";
    assertThat(post(path, signIn(Role.CONTENT), null).status()).isEqualTo(403);
    assertThat(post(path, sales, null).status()).isEqualTo(200);
    awaitOutbox(email, r -> r.get("status").equals("SENT"));
    assertThat(mailsTo(email)).hasSize(2);
    assertThat(post(path, sales, null).<String>read("$.code")).isEqualTo("ALREADY_SENT");
  }

  @Test
  void salesTeamWorksThroughAnEnquiry() {
    User person = newUser(Role.SALES);
    String sales = tokenFor(person);
    long id = newEnquiry("Workflow", sales);
    Reply detail = get("/admin/enquiries/" + id, sales);
    Map<String, Object> change = new HashMap<>();
    change.put("status", "CONTACTED");
    change.put("assignedToId", person.getId());
    change.put("spam", false);
    change.put("version", detail.number("$.enquiry.version"));
    Reply updated = patch("/admin/enquiries/" + id, sales, change);
    assertThat(updated.status()).isEqualTo(200);
    assertThat(updated.<String>read("$.history[0].toStatus")).isEqualTo("CONTACTED");
    assertThat(updated.<String>read("$.enquiry.assignedTo")).isEqualTo(person.getFullName());
    assertThat(patch("/admin/enquiries/" + id, sales, change).status()).isEqualTo(409);

    change.put("version", updated.number("$.enquiry.version"));
    change.put("assignedToId", newUser(Role.CONTENT).getId());
    assertThat(patch("/admin/enquiries/" + id, sales, change).status()).isEqualTo(400);

    Reply note =
        post("/admin/enquiries/" + id + "/notes", sales, Map.of("body", "Called, wants video"));
    assertThat(note.status()).isEqualTo(201);
    assertThat(get("/admin/enquiries/" + id, sales).<String>read("$.notes[0].body"))
        .isEqualTo("Called, wants video");
  }

  @Test
  void trashRestoreAndPermanentDeletion() {
    String sales = signIn(Role.SALES);
    String admin = signIn(Role.SUPER_ADMIN);
    long id = newEnquiry("Trash", sales);
    assertThat(delete("/admin/enquiries/" + id + "/permanent", admin).status()).isEqualTo(409);
    assertThat(delete("/admin/enquiries/" + id, sales).status()).isEqualTo(204);
    assertThat(ids("/admin/enquiries?size=100", sales)).doesNotContain(id);
    assertThat(ids("/admin/enquiries?size=100&deleted=true", sales)).contains(id);
    assertThat(post("/admin/enquiries/" + id + "/restore", sales, null).status()).isEqualTo(204);
    assertThat(ids("/admin/enquiries?size=100", sales)).contains(id);
    post("/admin/enquiries/" + id + "/notes", sales, Map.of("body", "x"));
    delete("/admin/enquiries/" + id, sales);
    assertThat(delete("/admin/enquiries/" + id + "/permanent", admin).status()).isEqualTo(204);
    assertThat(get("/admin/enquiries/" + id, admin).status()).isEqualTo(404);
  }

  @Test
  void bulkActionsAreAllOrNothing() {
    String sales = signIn(Role.SALES);
    List<Long> two = List.of(newEnquiry("Bulk 1", sales), newEnquiry("Bulk 2", sales));
    Map<String, Object> quoted = Map.of("ids", two, "action", "STATUS", "status", "QUOTED");
    assertThat(post("/admin/enquiries/bulk", sales, quoted).number("$.changed")).isEqualTo(2);
    Map<String, Object> missing =
        Map.of("ids", List.of(two.getFirst(), 999_999_999), "action", "DELETE");
    assertThat(post("/admin/enquiries/bulk", sales, missing).status()).isEqualTo(404);
    for (long id : two) {
      Reply detail = get("/admin/enquiries/" + id, sales);
      assertThat(detail.<String>read("$.enquiry.status")).isEqualTo("QUOTED");
      assertThat(detail.<Object>read("$.enquiry.deletedAt")).isNull();
    }
  }

  @Test
  void filtersFindByPhoneCityAndSource() {
    String sales = signIn(Role.SALES);
    String city = "City" + UUID.randomUUID().toString().substring(0, 8);
    Map<String, Object> body = enquiry("Filter");
    body.put("phone", "+91 91234 56789");
    body.put("city", city);
    body.put("utmSource", "Google");
    post("/enquiries", null, body);
    for (String filter :
        List.of(
            "q=091234%2056789",
            "city=" + city, "source=google&city=" + city, "unassigned=true&city=" + city)) {
      Reply reply = get("/admin/enquiries?size=100&" + filter, sales);
      assertThat(reply.number("$.totalItems")).as(filter).isEqualTo(1);
    }
    String today = java.time.LocalDate.now(EnquirySubmission.INDIA).toString();
    String range = "/admin/enquiries?city=" + city + "&from=" + today + "&to=" + today;
    assertThat(get(range, sales).number("$.totalItems")).isEqualTo(1);
    assertThat(get("/admin/enquiries?to=2020-01-01", sales).number("$.totalItems")).isZero();
    assertThat(get("/admin/enquiries?sort=phone", sales).status()).isEqualTo(400);
  }

  @Test
  void exportsAreSafeToOpenInExcel() throws Exception {
    String sales = signIn(Role.SALES);
    String city = "Exp" + UUID.randomUUID().toString().substring(0, 8);
    Map<String, Object> body = enquiry("=HYPERLINK(\"http://x\")");
    body.put("city", city);
    post("/enquiries", null, body);
    Reply csv = get("/admin/enquiries/export?format=csv&city=" + city, sales);
    assertThat(csv.status()).isEqualTo(200);
    assertThat(csv.body()).contains("\"'=HYPERLINK(\"\"http://x\"\")\"", "\"+91 98765 43210\"");
    assertThat(csv.raw().getHeader("Content-Disposition")).contains(".csv");

    Reply xlsx = get("/admin/enquiries/export?city=" + city, sales);
    try (var book =
        new XSSFWorkbook(new ByteArrayInputStream(xlsx.raw().getContentAsByteArray()))) {
      var row = book.getSheetAt(0).getRow(1);
      assertThat(row.getCell(2).getStringCellValue()).startsWith("=HYPERLINK");
      assertThat(row.getCell(3).getStringCellValue()).isEqualTo("+91 98765 43210");
      assertThat(book.getSheetAt(0).getLastRowNum()).isEqualTo(1);
    }
    long logged =
        jdbc.sql(
                "select count(*) from audit_logs where action = 'EXPORT' and entity_type = 'enquiry'")
            .query(Long.class)
            .single();
    assertThat(logged).isGreaterThanOrEqualTo(2);
  }

  @Test
  void dashboardCountsNewEnquiriesOnce() {
    String sales = signIn(Role.SALES);
    Reply before = get("/admin/dashboard/enquiries", sales);
    long id = newEnquiry("Dashboard", sales);
    Reply after = get("/admin/dashboard/enquiries", sales);
    for (String total : List.of("today", "week", "month", "unassigned")) {
      assertThat(after.number("$.totals." + total))
          .as(total)
          .isEqualTo(before.number("$.totals." + total) + 1);
    }
    assertThat(after.<List<Object>>read("$.daily")).hasSize(30);
    assertThat(after.number("$.daily[29].count")).isEqualTo(after.number("$.totals.today"));
    assertThat(after.number("$.recent[0].id")).isEqualTo(id);
    delete("/admin/enquiries/" + id, sales);
    assertThat(get("/admin/dashboard/enquiries", sales).number("$.totals.today"))
        .isEqualTo(before.number("$.totals.today"));
    assertThat(get("/admin/dashboard/enquiries?from=2020-01-01&to=2026-01-01", sales).status())
        .isEqualTo(400);
  }

  private static void awaitText(String recipient, String text) throws InterruptedException {
    for (int i = 0; i < 200; i++) {
      if (mailsTo(recipient).stream().anyMatch(m -> text(m).contains(text))) {
        return;
      }
      Thread.sleep(50);
    }
  }

  /** Emails are sent in the background. */
  private Map<String, Object> awaitOutbox(String recipient, Predicate<Map<String, Object>> done) {
    long end = System.nanoTime() + 10_000_000_000L;
    while (System.nanoTime() < end) {
      Map<String, Object> row = outboxRow(recipient);
      if (done.test(row)) {
        return row;
      }
      try {
        Thread.sleep(50);
      } catch (InterruptedException e) {
        throw new IllegalStateException(e);
      }
    }
    throw new AssertionError("The email stayed as " + outboxRow(recipient));
  }

  private Map<String, Object> outboxRow(String recipient) {
    return jdbc.sql("select status, attempts, last_error from email_outbox where recipient = ?")
        .param(recipient)
        .query()
        .singleRow();
  }

  private Reply submitWithKey(String key) {
    return send(
        MockMvcRequestBuilders.post("/api/v1/enquiries")
            .with(r -> {
              r.setRemoteAddr(ip);
              return r;
            })
            .header("Idempotency-Key", key)
            .contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(enquiry("Double tap"))));
  }

  private long newEnquiry(String name, String sales) {
    String reference = post("/enquiries", null, enquiry(name)).read("$.reference");
    return get("/admin/enquiries?q=" + reference, sales).number("$.items[0].id");
  }

  private List<Long> ids(String path, String token) {
    return get(path, token).<List<Number>>read("$.items[*].id").stream()
        .map(Number::longValue)
        .toList();
  }

  private Reply patch(String path, String token, Object body) {
    return call(HttpMethod.PATCH, path, token, body);
  }

  private static Map<String, Object> enquiry(String name) {
    Map<String, Object> body = new HashMap<>();
    body.put("name", name);
    body.put("phone", "098765 43210");
    body.put("consent", true);
    return body;
  }
}
