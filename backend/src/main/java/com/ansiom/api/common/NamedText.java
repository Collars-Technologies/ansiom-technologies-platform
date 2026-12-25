package com.ansiom.api.common;

import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Map;

/** Name and optional intro of a division, category or industry in one language. */
@Embeddable
public record NamedText(@NotBlank @Size(max = 200) String name, @Size(max = 5000) String body) {

  /** The asked-for language, or English when it is missing. */
  public static NamedText pick(Map<Lang, NamedText> texts, Lang lang) {
    return texts.getOrDefault(lang, texts.get(Lang.en));
  }
}
