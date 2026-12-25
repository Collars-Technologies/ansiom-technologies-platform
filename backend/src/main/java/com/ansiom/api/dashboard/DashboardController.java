package com.ansiom.api.dashboard;

import java.time.LocalDate;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/dashboard")
@RequiredArgsConstructor
class DashboardController {
  private final DashboardService dashboard;

  @GetMapping("/enquiries")
  DashboardService.EnquiryDashboard enquiries(
      @RequestParam(required = false) LocalDate from,
      @RequestParam(required = false) LocalDate to) {
    return dashboard.enquiries(from, to);
  }

  @GetMapping("/content")
  DashboardService.ContentDashboard content() {
    return dashboard.content();
  }
}
