package com.ansiom.api.newsletter;

import com.ansiom.api.common.Lang;
import com.ansiom.api.common.PageResponse;
import com.ansiom.api.common.web.RateLimiter;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
class NewsletterController {
  private static final MediaType CSV = MediaType.parseMediaType("text/csv;charset=UTF-8");

  private final NewsletterService newsletter;
  private final RateLimiter limiter;

  record SubscribeRequest(
      @NotBlank @Email @Size(max = 254) String email,
      Lang locale,
      @Size(max = 500) String website) {}

  record TokenRequest(@NotBlank @Size(max = 200) String token) {}

  /** The same answer for new, known and trapped addresses. */
  @PostMapping("/newsletter/subscribe")
  @ResponseStatus(HttpStatus.ACCEPTED)
  void subscribe(@Valid @RequestBody SubscribeRequest request) {
    limiter.check("newsletter");
    if (request.website() == null || request.website().isBlank()) {
      newsletter.subscribe(request.email(), request.locale() == null ? Lang.en : request.locale());
    }
  }

  @PostMapping("/newsletter/confirm")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void confirm(@Valid @RequestBody TokenRequest request) {
    newsletter.confirm(request.token());
  }

  @PostMapping("/newsletter/unsubscribe")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void unsubscribe(@Valid @RequestBody TokenRequest request) {
    newsletter.unsubscribe(request.token());
  }

  @GetMapping("/admin/newsletter")
  PageResponse<NewsletterService.Subscriber> list(@ParameterObject Pageable page) {
    return newsletter.list(page);
  }

  @GetMapping("/admin/newsletter/export")
  ResponseEntity<byte[]> export() {
    return ResponseEntity.ok()
        .contentType(CSV)
        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"newsletter.csv\"")
        .body(newsletter.export());
  }

  @DeleteMapping("/admin/newsletter/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void delete(@PathVariable long id) {
    newsletter.delete(id);
  }
}
