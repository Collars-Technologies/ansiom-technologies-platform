package com.ansiom.api.common;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/** Record ids in their new display order. */
public record IdList(@NotEmpty @Size(max = 500) List<@NotNull Long> ids) {}
