package com.ansiom.api.security;

import com.ansiom.api.common.Lang;
import com.ansiom.api.common.Tokens;
import com.ansiom.api.common.error.ApiException;
import com.ansiom.api.config.AppProperties;
import com.ansiom.api.mail.Mailer;
import com.ansiom.api.user.User;
import com.ansiom.api.user.UserRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class PasswordResetService {
  private static final Duration RESET_VALID = Duration.ofHours(1);
  private static final Duration INVITE_VALID = Duration.ofDays(3);

  private final UserRepository users;
  private final PasswordResetTokenRepository tokens;
  private final RefreshTokenRepository refreshTokens;
  private final PasswordEncoder encoder;
  private final Mailer mailer;
  private final AppProperties props;

  /** Does nothing for unknown addresses. The caller must not reveal which case it was. */
  @Transactional
  public void requestReset(String email) {
    users
        .findByEmailIgnoreCase(email.trim())
        .filter(User::isActive)
        .ifPresent(user -> send(user, "password-reset", RESET_VALID));
  }

  @Transactional
  public void sendInvite(User user) {
    send(user, "password-invite", INVITE_VALID);
  }

  @Transactional
  public void reset(String token, String newPassword) {
    PasswordPolicy.check(newPassword);
    User user =
        tokens
            .findByTokenHash(Tokens.sha256(token))
            .filter(t -> t.getUsedAt() == null && t.getExpiresAt().isAfter(Instant.now()))
            .map(PasswordResetToken::getUser)
            .filter(User::isActive)
            .orElseThrow(
                () -> ApiException.invalid("token", "This link has expired. Ask for a new one."));
    setPassword(user, newPassword);
    tokens.cancelAllForUser(user.getId());
  }

  /** Signs the person out everywhere. */
  @Transactional
  public void setPassword(User user, String newPassword) {
    PasswordPolicy.check(newPassword);
    user.setPasswordHash(encoder.encode(newPassword));
    user.setFailedLogins(0);
    user.setLockedUntil(null);
    user.cancelAccessTokens();
    users.saveAndFlush(user);
    refreshTokens.revokeAllForUser(user.getId());
  }

  private void send(User user, String template, Duration valid) {
    String token = Tokens.random();
    PasswordResetToken entity = new PasswordResetToken();
    entity.setUser(user);
    entity.setTokenHash(Tokens.sha256(token));
    entity.setExpiresAt(Instant.now().plus(valid));
    tokens.save(entity);
    String link = props.siteUrl() + "/admin/reset-password?token=" + token;
    mailer.sendLater(
        template, Lang.en, user.getEmail(), Map.of("name", user.getFullName(), "link", link));
  }
}
