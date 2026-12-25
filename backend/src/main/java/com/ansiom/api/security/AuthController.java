package com.ansiom.api.security;

import com.ansiom.api.common.web.CurrentRequest;
import com.ansiom.api.common.web.RateLimiter;
import com.ansiom.api.config.AppProperties;
import io.swagger.v3.oas.annotations.Parameter;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
class AuthController {
  static final String COOKIE = "at_refresh";

  private final AuthService auth;
  private final PasswordResetService passwords;
  private final RateLimiter limiter;
  private final AppProperties props;

  record LoginRequest(
      @NotBlank @Size(max = 254) String email, @NotBlank @Size(max = 200) String password) {}

  record ForgotPasswordRequest(@NotBlank @Email @Size(max = 254) String email) {}

  record ResetPasswordRequest(
      @NotBlank @Size(max = 100) String token, @NotBlank @Size(max = 200) String password) {}

  record ProfileRequest(@NotBlank @Size(max = 120) String fullName) {}

  record ChangePasswordRequest(
      @NotBlank @Size(max = 200) String currentPassword,
      @NotBlank @Size(max = 200) String password) {}

  record SessionView(String accessToken, long expiresInSeconds, AuthService.Profile user) {}

  @PostMapping("/login")
  ResponseEntity<SessionView> login(@Valid @RequestBody LoginRequest request) {
    limiter.check("login");
    return respond(auth.login(request.email(), request.password()));
  }

  @PostMapping("/refresh")
  ResponseEntity<SessionView> refresh(
      @Parameter(hidden = true) @CookieValue(name = COOKIE, required = false) String token) {
    return respond(auth.refresh(token));
  }

  @PostMapping("/logout")
  ResponseEntity<Void> logout(
      @Parameter(hidden = true) @CookieValue(name = COOKIE, required = false) String token) {
    auth.logout(token);
    return ResponseEntity.noContent()
        .header(HttpHeaders.SET_COOKIE, cookie("", Duration.ZERO))
        .build();
  }

  /** Always the same answer, whether or not the address belongs to someone. */
  @PostMapping("/forgot-password")
  @ResponseStatus(HttpStatus.ACCEPTED)
  void forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
    limiter.check("password");
    passwords.requestReset(request.email());
  }

  @PostMapping("/reset-password")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
    limiter.check("password");
    passwords.reset(request.token(), request.password());
  }

  @GetMapping("/me")
  AuthService.Profile me() {
    return auth.profile(CurrentRequest.userId());
  }

  @PutMapping("/me")
  AuthService.Profile updateMe(@Valid @RequestBody ProfileRequest request) {
    return auth.rename(CurrentRequest.userId(), request.fullName());
  }

  @PutMapping("/me/password")
  ResponseEntity<SessionView> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
    limiter.check("password");
    return respond(
        auth.changePassword(
            CurrentRequest.userId(), request.currentPassword(), request.password()));
  }

  private ResponseEntity<SessionView> respond(AuthService.Session s) {
    Duration age = Duration.ofDays(props.refreshTokenDays());
    return ResponseEntity.ok()
        .header(HttpHeaders.SET_COOKIE, cookie(s.refreshToken(), age))
        .body(new SessionView(s.accessToken(), s.expiresInSeconds(), s.user()));
  }

  private String cookie(String value, Duration age) {
    return ResponseCookie.from(COOKIE, value)
        .httpOnly(true)
        .secure(props.secureCookies())
        .sameSite("Strict")
        .path("/api/v1/auth")
        .maxAge(age)
        .build()
        .toString();
  }
}
