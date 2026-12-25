package com.ansiom.api.media;

import com.ansiom.api.common.PageResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Uploads send the plain file as the request body, so it is never held in memory. */
@RestController
@RequestMapping("/api/v1/admin/media")
@RequiredArgsConstructor
class MediaController {
  private final MediaService media;

  @GetMapping
  PageResponse<MediaService.MediaAdminView> list(
      @RequestParam(required = false) MediaKind kind,
      @RequestParam(defaultValue = "") String q,
      @ParameterObject Pageable page) {
    return media.list(kind, q, page);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  MediaService.MediaAdminView upload(
      @RequestParam MediaKind kind,
      @RequestParam(defaultValue = "") String name,
      @RequestParam(defaultValue = "false") boolean rightsConfirmed,
      HttpServletRequest request)
      throws IOException {
    refuseLarge(kind, request);
    return media.upload(kind, name, rightsConfirmed, request.getInputStream());
  }

  /** Swaps the file but keeps every place that uses it. */
  @PutMapping("/{id}/file")
  MediaService.MediaAdminView replace(
      @PathVariable long id,
      @RequestParam(defaultValue = "") String name,
      @RequestParam(defaultValue = "false") boolean rightsConfirmed,
      HttpServletRequest request)
      throws IOException {
    refuseLarge(media.kindOf(id), request);
    return media.replace(id, name, rightsConfirmed, request.getInputStream());
  }

  @PutMapping("/{id}")
  MediaService.MediaAdminView update(
      @PathVariable long id, @Valid @RequestBody MediaService.MediaUpdateRequest request) {
    return media.update(id, request);
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void delete(@PathVariable long id) {
    media.delete(id);
  }

  private static void refuseLarge(MediaKind kind, HttpServletRequest request) {
    if (request.getContentLengthLong() > kind.maxBytes()) {
      throw MediaFiles.tooLarge(kind);
    }
  }
}
