package com.ansiom.api.content;

import com.ansiom.api.common.Status;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface BlogPostRepository extends JpaRepository<BlogPost, Long> {
  Optional<BlogPost> findBySlugAndStatus(String slug, Status status);

  List<BlogPost> findByStatus(Status status);

  @Query(
      """
      select p from BlogPost p
       where p.status = com.ansiom.api.common.Status.PUBLISHED
         and (:category = '' or p.category.slug = :category)
         and (:author = '' or exists (
               select 1 from BlogAuthor a where a = p.author and a.slug = :author))
         and (:title = '' or exists (
               select 1 from BlogPost x join x.translations t
                where x = p and lower(t.title) like :title escape '!'))
       order by p.publishedAt desc, p.id desc\
      """)
  Page<BlogPost> search(String category, String author, String title, Pageable page);

  @Query(
      """
      select p from BlogPost p
       where p.status = com.ansiom.api.common.Status.PUBLISHED
         and p.category.id = :categoryId and p.id <> :excludedId
       order by p.publishedAt desc\
      """)
  List<BlogPost> related(long categoryId, long excludedId, Pageable limit);
}
