package com.ansiom.api.user;

import static org.assertj.core.api.Assertions.assertThat;

import com.ansiom.api.IntegrationTest;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class UserTest extends IntegrationTest {
  @Test
  void newPersonChoosesTheirOwnPasswordFromTheInvite() {
    String admin = signIn(Role.SUPER_ADMIN);
    String email = UUID.randomUUID() + "@staff.test";
    Reply created = post("/admin/users", admin, body(email, "SALES", true, null));
    assertThat(created.status()).isEqualTo(201);
    assertThat(created.<Boolean>read("$.passwordSet")).isFalse();
    assertThat(text(awaitMail(email))).contains("/admin/reset-password?token=");
    assertThat(post("/admin/users", admin, body(email, "SALES", true, null)).status())
        .isEqualTo(409);
  }

  @Test
  void roleChangeAndDeactivationApplyAtOnce() {
    String admin = signIn(Role.SUPER_ADMIN);
    User person = newUser(Role.SALES);
    String token = tokenFor(person);
    assertThat(get("/admin/enquiries", token).status()).isEqualTo(200);
    Reply changed =
        put(
            "/admin/users/" + person.getId(),
            admin,
            body(person.getEmail(), "CONTENT", true, versionOf(person)));
    assertThat(changed.status()).isEqualTo(200);
    assertThat(get("/admin/enquiries", token).status()).isEqualTo(403);
    assertThat(delete("/admin/users/" + person.getId(), admin).status()).isEqualTo(204);
    assertThat(get("/auth/me", token).status()).isEqualTo(401);
    assertThat(login(person.getEmail(), PASSWORD).status()).isEqualTo(401);
  }

  @Test
  void adminCannotRemoveTheirOwnAccess() {
    User admin = newUser(Role.SUPER_ADMIN);
    Reply reply = delete("/admin/users/" + admin.getId(), tokenFor(admin));
    assertThat(reply.status()).isEqualTo(409);
    assertThat(reply.<String>read("$.code")).isEqualTo("OWN_ACCOUNT");
  }

  @Test
  void auditLogRecordsWhoDidWhat() {
    User admin = newUser(Role.SUPER_ADMIN);
    String token = tokenFor(admin);
    User other = newUser(Role.SALES);
    delete("/admin/users/" + other.getId(), token);
    Reply log = get("/admin/audit-log?size=1", token);
    assertThat(log.<String>read("$.items[0].action")).isEqualTo("DEACTIVATE");
    assertThat(log.number("$.items[0].userId")).isEqualTo(admin.getId());
    assertThat(log.number("$.items[0].entityId")).isEqualTo(other.getId());
    assertThat(log.<String>read("$.items[0].ipAddress")).isEqualTo(ip);
  }

  private long versionOf(User user) {
    return users.findById(user.getId()).orElseThrow().getVersion();
  }

  private static Map<String, Object> body(String email, String role, boolean active, Long version) {
    Map<String, Object> body = new HashMap<>();
    body.put("email", email);
    body.put("fullName", "New Person");
    body.put("role", role);
    body.put("active", active);
    body.put("version", version);
    return body;
  }
}
