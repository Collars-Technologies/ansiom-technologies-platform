package com.ansiom.api.common.crud;

import java.util.List;
import java.util.Set;

/**
 * Published after an admin edit so the website can refresh the affected pages.
 *
 * @param tags what the website has to read again. Every tag costs one of the few clearing requests
 *     Cloudflare allows per minute, so an edit names as few as possible.
 * @param pages public addresses to draw again first
 * @param widely whether other pages can show it too, so that all have to be looked at
 */
public record ContentChanged(Set<String> tags, List<String> pages, boolean widely) {
  /** Everything that shows this type. */
  public ContentChanged(String type) {
    this(Set.of(type), List.of("/"), true);
  }
}
