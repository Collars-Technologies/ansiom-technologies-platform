package com.ansiom.api.content;

import com.ansiom.api.catalogue.Machine;
import com.ansiom.api.common.Lang;
import com.ansiom.api.common.crud.PublishableEntity;
import com.ansiom.api.media.MediaAsset;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.MapKeyEnumerated;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "blog_posts")
public class BlogPost extends PublishableEntity {
  @ManyToOne(fetch = FetchType.LAZY)
  private BlogCategory category;

  @ManyToOne(fetch = FetchType.LAZY)
  private BlogAuthor author;

  @ManyToOne(fetch = FetchType.LAZY)
  private MediaAsset coverMedia;

  private Instant publishedAt;

  @ElementCollection
  @CollectionTable(name = "blog_post_translations", joinColumns = @JoinColumn(name = "post_id"))
  @MapKeyColumn(name = "locale")
  @MapKeyEnumerated(EnumType.STRING)
  private Map<Lang, PostText> translations = new EnumMap<>(Lang.class);

  @ManyToMany
  @JoinTable(
      name = "blog_post_machines",
      joinColumns = @JoinColumn(name = "post_id"),
      inverseJoinColumns = @JoinColumn(name = "machine_id"))
  private Set<Machine> machines = new HashSet<>();

  @Override
  public String path() {
    return "/blog/" + getSlug();
  }

  @Override
  protected String outline() {
    return getStatus().name()
        + path()
        + category.getId()
        + (author == null ? "" : author.getId())
        + (coverMedia == null ? "" : "|" + coverMedia.getId())
        + shownLanguage(Lang.hi)
        + translations.entrySet().stream()
            .map(e -> e.getKey() + "=" + e.getValue().title() + "|" + e.getValue().excerpt())
            .toList();
  }

  @Override
  public boolean everPublic() {
    return publishedAt != null || super.everPublic();
  }

  public Lang shownLanguage(Lang asked) {
    PostText text = translations.get(asked);
    return text != null && text.complete() ? asked : Lang.en;
  }

  @Override
  public String publishBlocker() {
    PostText en = translations.get(Lang.en);
    if (en == null || missing(en.excerpt()) || missing(en.bodyHtml())) {
      return "Add an English excerpt and body first";
    }
    if (missing(en.seoTitle()) || missing(en.seoDescription())) {
      return "Add an English title and description for Google first";
    }
    if (hasPlaceholder(en.title(), en.excerpt(), en.bodyHtml())) {
      return "Replace the [PLACEHOLDER] text first";
    }
    return author == null ? "Choose an author first" : null;
  }

  @Override
  protected void onPublish() {
    if (publishedAt == null) {
      publishedAt = Instant.now();
    }
  }
}
