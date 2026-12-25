package com.ansiom.api.security;

import com.ansiom.api.audit.AuditService;
import com.ansiom.api.common.Tokens;
import com.ansiom.api.common.error.ApiException;
import com.ansiom.api.config.AppProperties;
import com.ansiom.api.user.Role;
import com.ansiom.api.user.User;
import com.ansiom.api.user.UserRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
  static final String TOKEN_VERSION = "tv";

  /** Two browser tabs may refresh at once; within this window that is not treated as theft. */
  private static final Duration ROTATION_GRACE = Duration.ofSeconds(10);

  private final UserRepository users;
  private final RefreshTokenRepository refreshTokens;
  private final PasswordResetService passwords;
  private final PasswordEncoder encoder;
  private final JwtEncoder jwt;
  private final AuditService audit;
  private final AppProperties props;
  private final String dummyHash;

  public record Profile(long id, String email, String fullName, Role role) {
    static Profile of(User u) {
      return new Profile(u.getId(), u.getEmail(), u.getFullName(), u.getRole());
    }
  }

  /** {@code refreshToken} goes into an HttpOnly cookie and never into the response body. */
  public record Session(
      String accessToken, long expiresInSeconds, String refreshToken, Profile user) {}

  AuthService(
      UserRepository users,
      RefreshTokenRepository refreshTokens,
      PasswordResetService passwords,
      PasswordEncoder encoder,
      JwtEncoder jwt,
      AuditService audit,
      AppProperties props) {
    this.users = users;
    this.refreshTokens = refreshTokens;
    this.passwords = passwords;
    this.encoder = encoder;
    this.jwt = jwt;
    this.audit = audit;
    this.props = props;
    this.dummyHash = encoder.encode(Tokens.random());
  }

  @Transactional(noRollbackFor = ApiException.class)
  public Session login(String email, String password) {
    User user = users.findByEmailIgnoreCase(email.trim()).orElse(null);
    // Always compare a hash, so response time does not reveal which emails exist.
    String hash = user == null ? null : user.getPasswordHash();
    boolean matches = encoder.matches(password, hash == null ? dummyHash : hash) && hash != null;
    if (user == null || !user.isActive() || user.isLocked() || !matches) {
      if (user != null && !user.isLocked() && !matches) {
        users.recordFailedLogin(user.getId());
      }
      throw ApiException.unauthorized(
          "INVALID_CREDENTIALS",
          "Email or password is wrong, or the account is temporarily locked");
    }
    if (user.getFailedLogins() > 0 || user.getLockedUntil() != null) {
      users.forgetFailedLogins(user.getId());
    }
    audit.record(user.getId(), "LOGIN", "user", user.getId(), null);
    return open(user, UUID.randomUUID());
  }

  @Transactional(noRollbackFor = ApiException.class)
  public Session refresh(String token) {
    RefreshToken old =
        token == null ? null : refreshTokens.findByTokenHash(Tokens.sha256(token)).orElse(null);
    Instant now = Instant.now();
    if (old == null
        || old.getRevokedAt() != null
        || old.getExpiresAt().isBefore(now)
        || !old.getUser().isActive()) {
      throw signedOut();
    }
    if (old.getRotatedAt() != null) {
      if (old.getRotatedAt().plus(ROTATION_GRACE).isBefore(now)) {
        // An already used token came back: someone has a copy. End every session in the family.
        Long userId = old.getUser().getId();
        refreshTokens.revokeFamily(old.getFamilyId());
        audit.record(userId, "REFRESH_TOKEN_REUSED", "user", userId, null);
      }
      throw signedOut();
    }
    old.setRotatedAt(now);
    return open(old.getUser(), old.getFamilyId());
  }

  @Transactional
  public void logout(String token) {
    if (token != null) {
      refreshTokens
          .findByTokenHash(Tokens.sha256(token))
          .ifPresent(t -> refreshTokens.revokeFamily(t.getFamilyId()));
    }
  }

  @Transactional(readOnly = true)
  public Profile profile(long userId) {
    return Profile.of(users.findById(userId).orElseThrow(AuthService::signedOut));
  }

  @Transactional
  public Profile rename(long userId, String fullName) {
    User user = users.findById(userId).orElseThrow(AuthService::signedOut);
    user.setFullName(fullName.trim());
    return Profile.of(user);
  }

  /** Ends all other sessions and returns a fresh one for this device. */
  @Transactional
  public Session changePassword(long userId, String current, String replacement) {
    User user = users.findById(userId).orElseThrow(AuthService::signedOut);
    if (!encoder.matches(current, user.getPasswordHash())) {
      throw ApiException.invalid("currentPassword", "The current password is wrong");
    }
    passwords.setPassword(user, replacement);
    audit.record("CHANGE_PASSWORD", "user", userId, null);
    return open(user, UUID.randomUUID());
  }

  @Scheduled(cron = "0 30 3 * * *", zone = "Asia/Kolkata")
  @Transactional
  public void deleteExpiredTokens() {
    refreshTokens.deleteExpired(Instant.now());
  }

  private Session open(User user, UUID family) {
    Instant now = Instant.now();
    String refresh = Tokens.random();
    RefreshToken entity = new RefreshToken();
    entity.setUser(user);
    entity.setTokenHash(Tokens.sha256(refresh));
    entity.setFamilyId(family);
    entity.setExpiresAt(now.plus(Duration.ofDays(props.refreshTokenDays())));
    refreshTokens.save(entity);

    Duration valid = Duration.ofMinutes(props.accessTokenMinutes());
    JwtClaimsSet claims =
        JwtClaimsSet.builder()
            .issuer(SecurityConfig.ISSUER)
            .subject(String.valueOf(user.getId()))
            .issuedAt(now)
            .expiresAt(now.plus(valid))
            .claim(TOKEN_VERSION, user.getTokenVersion())
            .build();
    JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
    String access = jwt.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    return new Session(access, valid.toSeconds(), refresh, Profile.of(user));
  }

  private static ApiException signedOut() {
    return ApiException.unauthorized("SIGNED_OUT", "Please sign in again");
  }
}
