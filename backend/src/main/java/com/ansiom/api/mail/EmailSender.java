package com.ansiom.api.mail;

/** Hands one finished email to a mail server or email service. */
interface EmailSender {
  /**
   * {@code id} is the same for every attempt at one email, so a service can recognise a repeat. It
   * is null when there are no repeats. {@code replyTo} may be null as well.
   */
  record Email(String id, String to, String replyTo, String subject, String html, String text) {}

  /** Returns only when the email was accepted. */
  void send(Email email) throws EmailFailure;
}
