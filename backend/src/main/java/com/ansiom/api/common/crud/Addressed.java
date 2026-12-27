package com.ansiom.api.common.crud;

import com.ansiom.api.common.Versioned;

/** A save request for something with its own public address. */
public interface Addressed extends Versioned {
  String slug();
}
