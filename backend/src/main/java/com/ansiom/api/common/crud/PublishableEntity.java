package com.ansiom.api.common.crud;

import com.ansiom.api.common.BaseEntity;
import com.ansiom.api.common.Status;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.MappedSuperclass;
import lombok.Getter;
import lombok.Setter;

/** Something with its own public page: a machine, a blog post or a landing page. */
@Getter
@Setter
@MappedSuperclass
public abstract class PublishableEntity extends BaseEntity {
  private String slug;

  @Enumerated(EnumType.STRING)
  private Status status = Status.DRAFT;

  /** Public address, without the /hi prefix. */
  public abstract String path();

  /** What still blocks publishing, in words an editor understands; null when ready. */
  public abstract String publishBlocker();

  protected void onPublish() {}

  protected static boolean missing(String text) {
    return text == null || text.isBlank();
  }

  protected static boolean hasPlaceholder(String... texts) {
    for (String text : texts) {
      if (text != null && text.contains("[PLACEHOLDER")) {
        return true;
      }
    }
    return false;
  }
}
