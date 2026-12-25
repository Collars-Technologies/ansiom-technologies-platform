package com.ansiom.api.mail;

import lombok.Getter;

/** An email was not accepted. */
@Getter
public class EmailFailure extends RuntimeException {
  /** Trying again cannot help, for example because the address does not exist. */
  private final boolean permanent;

  public EmailFailure(String message, boolean permanent, Throwable cause) {
    super(message, cause);
    this.permanent = permanent;
  }
}
