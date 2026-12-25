package com.ansiom.api.common;

/** Site languages. The constant names are the locale codes used in URLs, JSON and the database. */
public enum Lang {
  en,
  hi;

  /** Hindi text when asked for and present, otherwise English. */
  public String pick(String english, String hindi) {
    return this == hi && hindi != null && !hindi.isBlank() ? hindi : english;
  }
}
