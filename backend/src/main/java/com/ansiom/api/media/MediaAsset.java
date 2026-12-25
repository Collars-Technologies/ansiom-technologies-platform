package com.ansiom.api.media;

import com.ansiom.api.common.BaseEntity;
import com.ansiom.api.common.Lang;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "media_assets")
@EntityListeners(MediaUrls.class)
public class MediaAsset extends BaseEntity {
  @Enumerated(EnumType.STRING)
  private MediaKind kind;

  /** Place in the storage. A changed file always gets a new key, so browsers can keep copies. */
  private String storageKey;

  /** Public address, filled in by {@link MediaUrls}. It is not stored, so files can move. */
  @Transient private String url;

  private Integer width;
  private Integer height;
  private long bytes;

  /** SHA-256 of the stored file. */
  private String checksum;

  private String altEn;
  private String altHi;

  /** Someone confirmed that the company may publish this file. */
  private boolean rightsConfirmed;

  /** Made or changed with AI, or shows a similar machine. The website says so next to it. */
  private boolean illustrative;

  public String alt(Lang lang) {
    return lang.pick(altEn, altHi);
  }
}
