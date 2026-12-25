package com.ansiom.api.catalogue;

import com.ansiom.api.common.Status;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface IndustryRepository extends JpaRepository<Industry, Long> {
  List<Industry> findByStatusOrderBySortOrder(Status status);

  Optional<Industry> findBySlugAndStatus(String slug, Status status);
}
