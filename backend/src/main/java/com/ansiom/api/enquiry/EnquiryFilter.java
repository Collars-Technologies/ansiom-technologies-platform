package com.ansiom.api.enquiry;

import com.ansiom.api.catalogue.CatalogueQuery;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;

/** Filters of the enquiry table. Empty values mean no filter. Dates are Indian calendar days. */
public record EnquiryFilter(
    String q,
    EnquiryStatus status,
    Long machineId,
    Long assignedToId,
    Boolean unassigned,
    String city,
    String source,
    LocalDate from,
    LocalDate to,
    Boolean spam,
    Boolean deleted) {

  Specification<Enquiry> toSpecification() {
    return (root, query, cb) -> {
      List<Predicate> all = new ArrayList<>();
      all.add(cb.equal(root.get("spam"), Boolean.TRUE.equals(spam)));
      Path<Instant> deletedAt = root.get("deletedAt");
      all.add(Boolean.TRUE.equals(deleted) ? cb.isNotNull(deletedAt) : cb.isNull(deletedAt));
      if (status != null) {
        all.add(cb.equal(root.get("status"), status));
      }
      if (machineId != null) {
        all.add(cb.equal(root.get("machine").get("id"), machineId));
      }
      if (assignedToId != null) {
        all.add(cb.equal(root.get("assignedTo").get("id"), assignedToId));
      }
      if (Boolean.TRUE.equals(unassigned)) {
        all.add(cb.isNull(root.get("assignedTo")));
      }
      Path<Instant> createdAt = root.get("createdAt");
      if (from != null) {
        all.add(cb.greaterThanOrEqualTo(createdAt, startOf(from)));
      }
      if (to != null) {
        all.add(cb.lessThan(createdAt, startOf(to.plusDays(1))));
      }
      if (present(city)) {
        all.add(cb.like(cb.lower(root.get("city")), CatalogueQuery.like(city), '!'));
      }
      if (present(source)) {
        all.add(cb.equal(cb.lower(root.get("utmSource")), source.trim().toLowerCase(Locale.ROOT)));
      }
      if (present(q)) {
        String pattern = CatalogueQuery.like(q);
        List<Predicate> any = new ArrayList<>();
        for (String field : List.of("name", "reference", "email", "city")) {
          any.add(cb.like(cb.lower(root.get(field)), pattern, '!'));
        }
        String digits = q.replaceAll("\\D", "");
        if (digits.length() >= 4) {
          // People write 098765 43210; the stored form is +919876543210.
          any.add(cb.like(root.get("phone"), "%" + digits.replaceFirst("^0+", "") + "%"));
        }
        all.add(cb.or(any.toArray(Predicate[]::new)));
      }
      return cb.and(all.toArray(Predicate[]::new));
    };
  }

  static Instant startOf(LocalDate day) {
    return day.atStartOfDay(EnquirySubmission.INDIA).toInstant();
  }

  private static boolean present(String text) {
    return text != null && !text.isBlank();
  }
}
