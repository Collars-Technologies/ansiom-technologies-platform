package com.ansiom.api.common;

/** A save request. {@code version} is the value last read; it is null only when creating. */
public interface Versioned {
  Long version();
}
