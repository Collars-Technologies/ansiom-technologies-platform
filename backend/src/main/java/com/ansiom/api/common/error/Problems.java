package com.ansiom.api.common.error;

import com.ansiom.api.common.web.TraceFilter;
import java.net.URI;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;

/** Builds the one error format used everywhere (RFC 9457). */
public final class Problems {
  public record FieldProblem(String field, String message) {}

  private Problems() {}

  public static ProblemDetail of(
      HttpStatusCode status, String code, String title, List<FieldProblem> errors) {
    ProblemDetail problem = ProblemDetail.forStatus(status);
    String name = code.toLowerCase(Locale.ROOT).replace('_', '-');
    problem.setType(URI.create("https://ansiomtech.com/problems/" + name));
    problem.setTitle(title);
    problem.setProperty("code", code);
    problem.setProperty("traceId", TraceFilter.currentId());
    if (!errors.isEmpty()) {
      problem.setProperty("errors", errors);
    }
    return problem;
  }
}
