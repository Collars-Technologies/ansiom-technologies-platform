package com.ansiom.api.common.error;

import com.ansiom.api.common.error.Problems.FieldProblem;
import jakarta.validation.ConstraintViolationException;
import java.sql.SQLException;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

@Slf4j
@RestControllerAdvice
class ApiExceptionHandler extends ResponseEntityExceptionHandler {

  @ExceptionHandler(ApiException.class)
  ResponseEntity<ProblemDetail> expected(ApiException e) {
    List<FieldProblem> errors =
        e.getField() == null ? List.of() : List.of(new FieldProblem(e.getField(), e.getMessage()));
    return respond(e.getStatus(), e.getCode(), e.getMessage(), errors);
  }

  @ExceptionHandler(OptimisticLockingFailureException.class)
  ResponseEntity<ProblemDetail> stale(OptimisticLockingFailureException e) {
    return expected(ApiException.staleVersion());
  }

  @ExceptionHandler(ConstraintViolationException.class)
  ResponseEntity<ProblemDetail> constraint(ConstraintViolationException e) {
    List<FieldProblem> errors =
        e.getConstraintViolations().stream()
            .map(v -> new FieldProblem(v.getPropertyPath().toString(), v.getMessage()))
            .toList();
    return respond(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Validation failed", errors);
  }

  /** The database is the last line of defence; translate its answer without leaking table names. */
  @ExceptionHandler(DataIntegrityViolationException.class)
  ResponseEntity<ProblemDetail> database(DataIntegrityViolationException e) {
    Throwable cause = NestedExceptionUtils.getMostSpecificCause(e);
    String state = cause instanceof SQLException sql ? String.valueOf(sql.getSQLState()) : "";
    log.info("Rejected by the database, SQL state {}", state);
    return switch (state) {
      case "23505" ->
          respond(
              HttpStatus.CONFLICT,
              "DUPLICATE",
              "A record with the same unique value already exists",
              List.of());
      case "23503" ->
          respond(
              HttpStatus.CONFLICT,
              "IN_USE",
              "This record is linked to another one, or the linked record does not exist",
              List.of());
      default ->
          respond(
              HttpStatus.BAD_REQUEST, "INVALID_DATA", "The data breaks a database rule", List.of());
    };
  }

  @ExceptionHandler(Exception.class)
  ResponseEntity<ProblemDetail> unexpected(Exception e) {
    log.error("Unexpected error", e);
    return respond(
        HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Something went wrong", List.of());
  }

  @Override
  protected ResponseEntity<Object> handleMethodArgumentNotValid(
      MethodArgumentNotValidException e,
      HttpHeaders headers,
      HttpStatusCode status,
      WebRequest request) {
    List<FieldProblem> errors =
        e.getBindingResult().getFieldErrors().stream()
            .map(f -> new FieldProblem(f.getField(), f.getDefaultMessage()))
            .toList();
    return ResponseEntity.badRequest()
        .body(Problems.of(status, "VALIDATION_FAILED", "Validation failed", errors));
  }

  /** Framework errors such as broken JSON or a wrong method, put into our format. */
  @Override
  protected ResponseEntity<Object> handleExceptionInternal(
      Exception e, Object body, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
    HttpStatus known = HttpStatus.resolve(status.value());
    String code = known == null ? "ERROR" : known.name();
    String title = known == null ? "Request failed" : known.getReasonPhrase();
    return ResponseEntity.status(status)
        .headers(headers)
        .body(Problems.of(status, code, title, List.of()));
  }

  private static ResponseEntity<ProblemDetail> respond(
      HttpStatus status, String code, String title, List<FieldProblem> errors) {
    return ResponseEntity.status(status).body(Problems.of(status, code, title, errors));
  }
}
