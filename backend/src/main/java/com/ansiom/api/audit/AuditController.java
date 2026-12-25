package com.ansiom.api.audit;

import com.ansiom.api.common.PageResponse;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/audit-log")
@RequiredArgsConstructor
class AuditController {
  private final AuditService audit;

  @GetMapping
  PageResponse<AuditService.Entry> list(@ParameterObject Pageable page) {
    return audit.list(page);
  }
}
