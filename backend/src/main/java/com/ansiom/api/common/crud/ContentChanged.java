package com.ansiom.api.common.crud;

/** Published after an admin edit so the website can refresh the affected pages. */
public record ContentChanged(String type) {}
