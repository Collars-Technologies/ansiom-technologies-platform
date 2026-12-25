package com.ansiom.api.content;

import com.ansiom.api.common.Status;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BannerRepository extends JpaRepository<Banner, Long> {
  List<Banner> findByStatusOrderBySortOrder(Status status);
}
