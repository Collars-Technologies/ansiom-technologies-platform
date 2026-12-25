package com.ansiom.api.content;

import com.ansiom.api.common.BaseEntity;
import com.ansiom.api.common.Sortable;
import com.ansiom.api.common.Status;
import com.ansiom.api.media.MediaAsset;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "banners")
public class Banner extends BaseEntity implements Sortable {
  @ManyToOne(fetch = FetchType.LAZY)
  private MediaAsset media;

  private String titleEn;
  private String titleHi;
  private String linkUrl;
  private Instant startsAt;
  private Instant endsAt;
  private int sortOrder;

  @Enumerated(EnumType.STRING)
  private Status status = Status.DRAFT;
}
