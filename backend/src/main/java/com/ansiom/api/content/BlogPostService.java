package com.ansiom.api.content;

import com.ansiom.api.catalogue.Machine;
import com.ansiom.api.catalogue.MachineRepository;
import com.ansiom.api.common.Lang;
import com.ansiom.api.common.Patterns;
import com.ansiom.api.common.RequiresEnglish;
import com.ansiom.api.common.Status;
import com.ansiom.api.common.crud.Addressed;
import com.ansiom.api.common.crud.ContentChanged;
import com.ansiom.api.common.crud.CrudTools;
import com.ansiom.api.common.crud.PublishService;
import com.ansiom.api.common.error.ApiException;
import com.ansiom.api.media.MediaAsset;
import com.ansiom.api.media.MediaKind;
import com.ansiom.api.media.MediaRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

@Service
public class BlogPostService
    extends PublishService<BlogPost, BlogPostService.PostRequest, BlogPostService.PostAdminView> {
  private final BlogCategoryRepository categories;
  private final BlogAuthorRepository authors;
  private final MediaRepository media;
  private final MachineRepository machines;

  public record PostRequest(
      @NotBlank @Size(max = 120) @Pattern(regexp = Patterns.SLUG, message = Patterns.SLUG_MESSAGE)
          String slug,
      @NotNull Long categoryId,
      Long authorId,
      Long coverMediaId,
      @RequiresEnglish Map<Lang, @Valid PostText> translations,
      @NotNull Set<@NotNull Long> machineIds,
      Long version)
      implements Addressed {}

  public record PostAdminView(
      long id,
      String slug,
      String path,
      long categoryId,
      Long authorId,
      Long coverMediaId,
      String coverUrl,
      Status status,
      Map<Lang, PostText> translations,
      Set<Long> machineIds,
      String publishBlocker,
      Instant publishedAt,
      Instant updatedAt,
      long version) {}

  BlogPostService(
      BlogPostRepository posts,
      BlogCategoryRepository categories,
      BlogAuthorRepository authors,
      MediaRepository media,
      MachineRepository machines,
      CrudTools tools) {
    super("blog-post", posts, Sort.by("id").descending(), tools);
    this.categories = categories;
    this.authors = authors;
    this.media = media;
    this.machines = machines;
  }

  @Override
  protected ContentChanged ownChange(BlogPost p) {
    return new ContentChanged(Set.of("post-" + p.getSlug()), List.of(p.path()), false);
  }

  @Override
  protected BlogPost newEntity() {
    return new BlogPost();
  }

  @Override
  protected void apply(BlogPost p, PostRequest r) {
    Set<Machine> linked = new HashSet<>(machines.findAllById(r.machineIds()));
    if (linked.size() != r.machineIds().size()) {
      throw ApiException.invalid("machineIds", "Unknown machine");
    }
    p.setSlug(r.slug());
    p.setCategory(
        categories
            .findById(r.categoryId())
            .orElseThrow(() -> ApiException.invalid("categoryId", "Unknown category")));
    p.setAuthor(
        r.authorId() == null
            ? null
            : authors
                .findById(r.authorId())
                .orElseThrow(() -> ApiException.invalid("authorId", "Unknown author")));
    p.setCoverMedia(
        r.coverMediaId() == null ? null : image(media, r.coverMediaId(), "coverMediaId"));
    p.getTranslations().keySet().retainAll(r.translations().keySet());
    r.translations().forEach((lang, text) -> p.getTranslations().put(lang, text.cleaned()));
    p.getMachines().retainAll(linked);
    p.getMachines().addAll(linked);
  }

  static MediaAsset image(MediaRepository media, long id, String field) {
    return media
        .findById(id)
        .filter(m -> m.getKind() == MediaKind.IMAGE)
        .orElseThrow(() -> ApiException.invalid(field, "Choose an image"));
  }

  @Override
  protected PostAdminView toView(BlogPost p) {
    MediaAsset cover = p.getCoverMedia();
    return new PostAdminView(
        p.getId(),
        p.getSlug(),
        p.path(),
        p.getCategory().getId(),
        p.getAuthor() == null ? null : p.getAuthor().getId(),
        cover == null ? null : cover.getId(),
        cover == null ? null : cover.getUrl(),
        p.getStatus(),
        Map.copyOf(p.getTranslations()),
        p.getMachines().stream().map(Machine::getId).collect(Collectors.toSet()),
        p.publishBlocker(),
        p.getPublishedAt(),
        p.getUpdatedAt(),
        p.getVersion());
  }
}
