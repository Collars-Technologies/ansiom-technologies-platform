package com.ansiom.api.common.error;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/** An expected failure with a stable {@code code} the frontend can rely on. */
@Getter
public class ApiException extends RuntimeException {
  private final HttpStatus status;
  private final String code;
  private final String field;

  public ApiException(HttpStatus status, String code, String message, String field) {
    super(message);
    this.status = status;
    this.code = code;
    this.field = field;
  }

  public static ApiException notFound(String what) {
    return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", what + " not found", null);
  }

  public static ApiException conflict(String code, String message) {
    return new ApiException(HttpStatus.CONFLICT, code, message, null);
  }

  public static ApiException invalid(String field, String message) {
    return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", message, field);
  }

  public static ApiException unauthorized(String code, String message) {
    return new ApiException(HttpStatus.UNAUTHORIZED, code, message, null);
  }

  public static ApiException staleVersion() {
    return conflict("STALE_VERSION", "Someone else changed this record. Reload it and try again.");
  }
}
