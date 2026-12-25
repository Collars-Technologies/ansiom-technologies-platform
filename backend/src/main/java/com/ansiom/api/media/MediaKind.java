package com.ansiom.api.media;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/** What may be uploaded, how large, and in which folder it is kept. */
@Getter
@RequiredArgsConstructor
public enum MediaKind {
  IMAGE("images", 10, "JPG, PNG or WebP"),
  VIDEO("videos", 100, "MP4 or WebM"),
  MODEL_3D("models", 5, "GLB"),
  PDF("documents", 20, "PDF");

  private static final long MEGABYTE = 1024L * 1024L;

  private final String folder;
  private final int maxMegabytes;
  private final String formats;

  public long maxBytes() {
    return maxMegabytes * MEGABYTE;
  }
}
