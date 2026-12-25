package com.ansiom.api.common;

import java.nio.charset.StandardCharsets;
import java.util.List;

/** Builds CSV files that Excel opens correctly and safely. */
public final class Csv {
  private static final String FORMULA_START = "=+-@\t\r";

  private final StringBuilder out = new StringBuilder("\uFEFF"); // tells Excel the text is UTF-8

  /** Adds one line. Use {@link #safe} on every value a visitor could have typed. */
  public Csv row(List<String> cells) {
    for (int i = 0; i < cells.size(); i++) {
      String cell = cells.get(i) == null ? "" : cells.get(i);
      out.append(i == 0 ? "" : ",").append('"').append(cell.replace("\"", "\"\"")).append('"');
    }
    out.append("\r\n");
    return this;
  }

  public byte[] bytes() {
    return out.toString().getBytes(StandardCharsets.UTF_8);
  }

  /** Stops a spreadsheet from running typed text such as =HYPERLINK(...) as a formula. */
  public static String safe(String value) {
    boolean risky =
        value != null && !value.isEmpty() && FORMULA_START.indexOf(value.charAt(0)) >= 0;
    return risky ? "'" + value : value;
  }
}
