package com.ansiom.api.common.crud;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Lets an editor ask for a refresh when a saved change does not show up on the website. */
@Validated
@RestController
@RequestMapping("/api/v1/admin/website")
@RequiredArgsConstructor
class WebsiteController {
  private final SiteRefresher website;

  @PostMapping("/refresh")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void refresh(@RequestParam @NotNull @Pattern(regexp = "machine|page|blog-post") String type) {
    website.refreshNow(type);
  }
}
