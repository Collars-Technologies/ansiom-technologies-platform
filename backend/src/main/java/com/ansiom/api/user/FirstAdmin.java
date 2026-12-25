package com.ansiom.api.user;

import com.ansiom.api.config.AppProperties;
import com.ansiom.api.security.PasswordPolicy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Creates the first SUPER_ADMIN from ADMIN_EMAIL and ADMIN_PASSWORD while there are no users. */
@Slf4j
@Component
@RequiredArgsConstructor
class FirstAdmin implements ApplicationRunner {
  private final UserRepository users;
  private final PasswordEncoder encoder;
  private final AppProperties props;

  @Override
  public void run(ApplicationArguments args) {
    var admin = props.bootstrapAdmin();
    if (users.count() > 0) {
      return;
    }
    if (admin.email().isBlank()) {
      log.warn("No users yet. Set ADMIN_EMAIL and ADMIN_PASSWORD and restart to create one.");
      return;
    }
    PasswordPolicy.check(admin.password());
    User user = new User();
    user.setEmail(admin.email());
    user.setFullName("Administrator");
    user.setRole(Role.SUPER_ADMIN);
    user.setPasswordHash(encoder.encode(admin.password()));
    users.save(user);
    log.info("First admin created");
  }
}
