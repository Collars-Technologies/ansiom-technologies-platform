package com.ansiom.api.enquiry;

import com.ansiom.api.enquiry.EnquirySubmission.EnquiryRequest;
import com.ansiom.api.enquiry.EnquirySubmission.Receipt;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/enquiries")
@RequiredArgsConstructor
class EnquirySubmissionController {
  private final EnquirySubmission submission;

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  Receipt submit(
      @Valid @RequestBody EnquiryRequest request,
      @RequestHeader(name = "Idempotency-Key", required = false) UUID key) {
    return submission.submit(request, key);
  }
}
