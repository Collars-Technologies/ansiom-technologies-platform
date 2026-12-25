package com.ansiom.api.common;

import com.ansiom.api.common.error.ApiException;
import com.google.i18n.phonenumbers.NumberParseException;
import com.google.i18n.phonenumbers.PhoneNumberUtil;
import com.google.i18n.phonenumbers.PhoneNumberUtil.PhoneNumberFormat;
import com.google.i18n.phonenumbers.Phonenumber.PhoneNumber;

/** Accepts the many ways people type a number; stores one format, such as +919876543210. */
public final class PhoneNumbers {
  private static final PhoneNumberUtil UTIL = PhoneNumberUtil.getInstance();

  private PhoneNumbers() {}

  public static String normalise(String input, String field) {
    try {
      PhoneNumber number = UTIL.parse(input, "IN");
      if (UTIL.isValidNumber(number)) {
        return UTIL.format(number, PhoneNumberFormat.E164);
      }
    } catch (NumberParseException e) {
      // Reported below, the same way as a number that parses but does not exist.
    }
    throw ApiException.invalid(field, "Enter a valid phone number");
  }

  /** Spaced format for people to read, such as +91 98765 43210. */
  public static String display(String e164) {
    try {
      return UTIL.format(UTIL.parse(e164, "IN"), PhoneNumberFormat.INTERNATIONAL);
    } catch (NumberParseException e) {
      return e164;
    }
  }
}
