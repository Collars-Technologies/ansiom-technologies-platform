package com.ansiom.api.enquiry;

import com.ansiom.api.common.PageResponse;
import com.ansiom.api.user.UserService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/enquiries")
@RequiredArgsConstructor
class EnquiryController {
  private static final MediaType XLSX =
      MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  private static final MediaType CSV = MediaType.parseMediaType("text/csv;charset=UTF-8");

  private final EnquiryService enquiries;
  private final EnquiryExport export;
  private final UserService users;

  record BulkResult(int changed) {}

  @GetMapping
  PageResponse<EnquiryService.EnquiryRow> list(
      @ParameterObject EnquiryFilter filter, @ParameterObject Pageable page) {
    return enquiries.list(filter, page);
  }

  @GetMapping("/assignees")
  List<UserService.Assignee> assignees() {
    return users.assignees();
  }

  @GetMapping("/export")
  ResponseEntity<byte[]> export(
      @ParameterObject EnquiryFilter filter,
      @RequestParam(defaultValue = "xlsx") EnquiryExport.Format format) {
    String file = "enquiries-" + LocalDate.now(EnquirySubmission.INDIA) + "." + format;
    return ResponseEntity.ok()
        .contentType(format == EnquiryExport.Format.csv ? CSV : XLSX)
        .header(
            HttpHeaders.CONTENT_DISPOSITION,
            ContentDisposition.attachment().filename(file).build().toString())
        .body(export.export(filter, format));
  }

  @PostMapping("/bulk")
  BulkResult bulk(@Valid @RequestBody EnquiryService.BulkRequest request) {
    return new BulkResult(enquiries.bulk(request));
  }

  @GetMapping("/{id}")
  EnquiryService.EnquiryDetail get(@PathVariable long id) {
    return enquiries.get(id);
  }

  @PatchMapping("/{id}")
  EnquiryService.EnquiryDetail update(
      @PathVariable long id, @Valid @RequestBody EnquiryService.EnquiryUpdate request) {
    return enquiries.update(id, request);
  }

  @PostMapping("/{id}/notes")
  @ResponseStatus(HttpStatus.CREATED)
  EnquiryService.Note addNote(
      @PathVariable long id, @Valid @RequestBody EnquiryService.NoteRequest request) {
    return enquiries.addNote(id, request);
  }

  @PostMapping("/{id}/emails/{emailId}/retry")
  EnquiryService.EnquiryDetail retryEmail(@PathVariable long id, @PathVariable long emailId) {
    return enquiries.retryEmail(id, emailId);
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void delete(@PathVariable long id) {
    enquiries.delete(id);
  }

  @PostMapping("/{id}/restore")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void restore(@PathVariable long id) {
    enquiries.restore(id);
  }

  @DeleteMapping("/{id}/permanent")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void deletePermanently(@PathVariable long id) {
    enquiries.deletePermanently(id);
  }
}
