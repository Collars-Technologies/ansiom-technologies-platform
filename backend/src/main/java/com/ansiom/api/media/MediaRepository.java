package com.ansiom.api.media;

import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MediaRepository extends JpaRepository<MediaAsset, Long> {
  /** {@code text} is lower case and wrapped in percent signs. No {@code kind} means all. */
  @Query(
      """
      select m from MediaAsset m
       where (:kind is null or m.kind = :kind)
         and (lower(coalesce(m.altEn, '')) like :text or lower(m.storageKey) like :text)\
      """)
  Page<MediaAsset> search(MediaKind kind, String text, Pageable page);

  Optional<MediaAsset> findFirstByChecksumAndIdNot(String checksum, long id);
}
