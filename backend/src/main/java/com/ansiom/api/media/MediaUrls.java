package com.ansiom.api.media;

import com.ansiom.api.config.AppProperties;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.PostUpdate;
import org.springframework.stereotype.Component;

/** Turns storage keys into public addresses whenever a file record is read or saved. */
@Component
class MediaUrls {
  private final String base;

  MediaUrls(AppProperties props) {
    base = props.media().publicUrl().replaceAll("/+$", "");
  }

  @PostLoad
  @PostPersist
  @PostUpdate
  void fill(MediaAsset asset) {
    asset.setUrl(base + "/" + asset.getStorageKey());
  }
}
