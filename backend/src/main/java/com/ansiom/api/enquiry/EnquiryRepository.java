package com.ansiom.api.enquiry;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface EnquiryRepository
    extends JpaRepository<Enquiry, Long>, JpaSpecificationExecutor<Enquiry> {
  Optional<Enquiry> findByIdempotencyKey(UUID key);
}
