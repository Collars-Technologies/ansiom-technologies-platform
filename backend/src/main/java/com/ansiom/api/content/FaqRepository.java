package com.ansiom.api.content;

import com.ansiom.api.common.Status;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FaqRepository extends JpaRepository<Faq, Long> {
  List<Faq> findByStatusAndMachineSlugOrderBySortOrder(Status status, String slug);

  List<Faq> findByStatusAndLandingPageSlugOrderBySortOrder(Status status, String slug);

  List<Faq> findByStatusAndMachineIsNullAndLandingPageIsNullOrderBySortOrder(Status status);
}
