package com.ansiom.api.common;

import java.util.regex.Pattern;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.safety.Safelist;

/** Removes scripts and unsafe markup from rich text before it is stored. */
public final class HtmlCleaner {
  private static final Safelist ALLOWED =
      Safelist.relaxed()
          .removeTags("h1")
          .addTags("figure", "figcaption", "hr", "s")
          .removeProtocols("a", "href", "ftp", "http")
          .removeProtocols("img", "src", "http")
          .preserveRelativeLinks(true);
  private static final Document.OutputSettings OUTPUT =
      new Document.OutputSettings().prettyPrint(false);
  private static final Pattern SPACES = Pattern.compile("\\s+");
  private static final int WORDS_PER_MINUTE = 200;

  private HtmlCleaner() {}

  public static String clean(String html) {
    // The base address lets relative links such as /machines pass the protocol check.
    return html == null ? null : Jsoup.clean(html, "https://ansiomtech.com", ALLOWED, OUTPUT);
  }

  public static int readingMinutes(String html) {
    String text = html == null ? "" : Jsoup.parse(html).text().trim();
    int words = text.isEmpty() ? 0 : SPACES.split(text).length;
    return Math.max(1, Math.round((float) words / WORDS_PER_MINUTE));
  }
}
