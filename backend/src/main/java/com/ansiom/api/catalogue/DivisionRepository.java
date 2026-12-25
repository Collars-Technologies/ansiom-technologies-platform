package com.ansiom.api.catalogue;

import com.ansiom.api.common.Status;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DivisionRepository extends JpaRepository<Division, Long> {
  List<Division> findByStatusOrderBySortOrder(Status status);
}
