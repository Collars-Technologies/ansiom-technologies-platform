package com.ansiom.api.catalogue;

import com.ansiom.api.common.Status;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CategoryRepository extends JpaRepository<Category, Long> {
  List<Category> findByDivisionStatusOrderBySortOrder(Status status);

  Optional<Category> findBySlugAndDivisionStatus(String slug, Status status);
}
