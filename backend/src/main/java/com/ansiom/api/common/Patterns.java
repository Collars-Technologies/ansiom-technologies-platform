package com.ansiom.api.common;

public final class Patterns {
  public static final String SLUG = "[a-z0-9]+(-[a-z0-9]+)*";
  public static final String SLUG_MESSAGE = "Use lowercase letters, numbers and single hyphens";

  /** A path on this site or an https address. Blocks javascript: links. */
  public static final String LINK = "(/(?!/)\\S*|https://\\S+)?";

  public static final String LINK_MESSAGE = "Start with / or https://";

  private Patterns() {}
}
