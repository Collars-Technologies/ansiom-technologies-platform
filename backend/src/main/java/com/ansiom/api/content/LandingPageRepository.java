package com.ansiom.api.content;

import com.ansiom.api.common.Status;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LandingPageRepository extends JpaRepository<LandingPage, Long> {
  Optional<LandingPage> findBySlugAndStatus(String slug, Status status);

  List<LandingPage> findByStatusOrderById(Status status);
}
