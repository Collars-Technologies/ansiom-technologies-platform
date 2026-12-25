package com.ansiom.api.settings;

import jakarta.validation.constraints.NotNull;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/settings")
@RequiredArgsConstructor
class SettingsController {
  private final SettingsService settings;

  @GetMapping
  Map<String, String> get() {
    return settings.all(false);
  }

  @PutMapping
  Map<String, String> save(@NotNull @RequestBody Map<String, String> values) {
    return settings.save(values);
  }
}
