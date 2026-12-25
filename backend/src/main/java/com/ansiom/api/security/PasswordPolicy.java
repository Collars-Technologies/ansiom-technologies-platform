package com.ansiom.api.security;

import com.ansiom.api.common.error.ApiException;
import java.nio.charset.StandardCharsets;

public final class PasswordPolicy {
  private static final int MIN_LENGTH = 12;
  private static final int BCRYPT_MAX_BYTES = 72;

  private PasswordPolicy() {}

  public static void check(String password) {
    if (password == null || password.length() < MIN_LENGTH) {
      throw ApiException.invalid("password", "Use at least " + MIN_LENGTH + " characters");
    }
    if (tooLong(password)) {
      throw ApiException.invalid("password", "This password is too long");
    }
  }

  static boolean tooLong(String password) {
    return password.getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES;
  }
}
