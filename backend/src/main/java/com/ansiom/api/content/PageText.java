package com.ansiom.api.content;

import com.ansiom.api.common.HtmlCleaner;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** A landing page in one language. */
@Embeddable
public record PageText(
    @NotBlank @Size(max = 200) String h1,
    @Size(max = 2000) String intro,
    @Size(max = 200_000) String bodyHtml,
    @Size(max = 59) String seoTitle,
    @Size(max = 154) String seoDescription,
    @Column(name = "is_complete") boolean complete) {

  PageText cleaned() {
    return new PageText(h1, intro, HtmlCleaner.clean(bodyHtml), seoTitle, seoDescription, complete);
  }
}
