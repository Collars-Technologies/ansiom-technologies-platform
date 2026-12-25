package com.ansiom.api.content;

import com.ansiom.api.common.HtmlCleaner;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * A blog post in one language. {@code readingMinutes} is worked out when saving, so requests may
 * leave it out.
 */
@Embeddable
public record PostText(
    @NotBlank @Size(max = 200) String title,
    @Size(max = 500) String excerpt,
    @Size(max = 200_000) String bodyHtml,
    Integer readingMinutes,
    @Size(max = 59) String seoTitle,
    @Size(max = 154) String seoDescription,
    @Column(name = "is_complete") boolean complete) {

  PostText cleaned() {
    String body = HtmlCleaner.clean(bodyHtml);
    return new PostText(
        title, excerpt, body, HtmlCleaner.readingMinutes(body), seoTitle, seoDescription, complete);
  }
}
