package com.ansiom.api.common.crud;

import com.ansiom.api.common.BaseEntity;
import com.ansiom.api.common.Status;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.Transient;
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

  /** {@link #outline()} as it was when this record was read; null for a new one. */
  @Transient private String outlineBefore;

  /** Public address, without the /hi prefix. */
  public abstract String path();

  /** What still blocks publishing, in words an editor understands; null when ready. */
  public abstract String publishBlocker();

  /** What menus, lists and addresses show of it. Only a change here touches the whole website. */
  protected abstract String outline();

  /** True once visitors may have seen or saved the address. */
  public boolean everPublic() {
    return status != Status.DRAFT;
  }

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
