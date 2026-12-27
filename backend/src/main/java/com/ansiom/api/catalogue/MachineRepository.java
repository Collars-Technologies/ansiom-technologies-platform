package com.ansiom.api.catalogue;

import com.ansiom.api.common.Status;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MachineRepository extends JpaRepository<Machine, Long> {
  boolean existsBySlug(String slug);

  @Query(
      value = "select exists (select 1 from landing_page_machines where machine_id = :id)",
      nativeQuery = true)
  boolean isOnLandingPage(long id);

  /**
   * The website's names for the guides, city pages and articles that show a card of the machine.
   */
  @Query(
      value =
          "select 'page-' || p.slug from landing_page_machines l"
              + " join landing_pages p on p.id = l.page_id where l.machine_id = :id"
              + " union select 'post-' || p.slug from blog_post_machines b"
              + " join blog_posts p on p.id = b.post_id where b.machine_id = :id",
      nativeQuery = true)
  List<String> tagsOfTexts(long id);

  Optional<Machine> findBySlugAndStatusAndCategoryDivisionStatus(
      String slug, Status status, Status divisionStatus);

  List<Machine> findByStatusAndCategoryDivisionStatusOrderBySortOrder(
      Status status, Status divisionStatus);

  /** Empty strings mean "no filter". {@code name} is a lower-case LIKE pattern. */
  @Query(
      """
      select m from Machine m
       where m.status = com.ansiom.api.common.Status.PUBLISHED
         and m.category.division.status = com.ansiom.api.common.Status.PUBLISHED
         and (:division = '' or m.category.division.slug = :division)
         and (:category = '' or m.category.slug = :category)
         and (:onlyFeatured = false or m.featured = true)
         and (:industry = '' or exists (
               select 1 from Machine x join x.industries i where x = m and i.slug = :industry))
         and (:name = '' or lower(m.modelCode) like :name escape '!' or exists (
               select 1 from Machine x join x.translations t
                where x = m and lower(t.name) like :name escape '!'))
       order by m.sortOrder, m.id\
      """)
  Page<Machine> search(
      String division,
      String category,
      String industry,
      boolean onlyFeatured,
      String name,
      Pageable page);

  @Query(
      """
      select m from Machine m
       where m.status = com.ansiom.api.common.Status.PUBLISHED
         and m.category.id = :categoryId and m.id <> :excludedId
       order by m.sortOrder, m.id\
      """)
  List<Machine> related(long categoryId, long excludedId, Pageable limit);

  /** Published machines per category: rows of [category id, count]. */
  @Query(
      """
      select m.category.id, count(m) from Machine m
       where m.status = com.ansiom.api.common.Status.PUBLISHED group by m.category.id\
      """)
  List<Object[]> countByCategory();

  /** The same as a map. Categories without published machines are missing from it. */
  default Map<Long, Long> countsByCategory() {
    return countByCategory().stream()
        .collect(Collectors.toMap(row -> (Long) row[0], row -> (Long) row[1]));
  }
}
