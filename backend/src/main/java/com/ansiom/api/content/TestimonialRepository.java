package com.ansiom.api.content;

import com.ansiom.api.common.Status;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TestimonialRepository extends JpaRepository<Testimonial, Long> {
  List<Testimonial> findByStatusAndVerifiedTrueOrderBySortOrder(Status status);
}
