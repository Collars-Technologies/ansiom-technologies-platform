package com.ansiom.api.content;

import com.ansiom.api.catalogue.Machine;
import com.ansiom.api.common.Lang;
import com.ansiom.api.common.crud.PublishableEntity;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.MapKeyEnumerated;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import lombok.Getter;
import lombok.Setter;

/** A page for one buyer search, or for one city. */
@Getter
@Setter
@Entity
@Table(name = "landing_pages")
public class LandingPage extends PublishableEntity {
  @Enumerated(EnumType.STRING)
  private Kind kind;

  private String city;

  /** False keeps the page out of search engines until it has real local facts. */
  @Column(name = "is_indexable")
  private boolean indexable;

  @ElementCollection
  @CollectionTable(name = "landing_page_translations", joinColumns = @JoinColumn(name = "page_id"))
  @MapKeyColumn(name = "locale")
  @MapKeyEnumerated(EnumType.STRING)
  private Map<Lang, PageText> translations = new EnumMap<>(Lang.class);

  @ManyToMany
  @JoinTable(
      name = "landing_page_machines",
      joinColumns = @JoinColumn(name = "page_id"),
      inverseJoinColumns = @JoinColumn(name = "machine_id"))
  @OrderColumn(name = "sort_order")
  private List<Machine> machines = new ArrayList<>();

  public enum Kind {
    BUYER_INTENT,
    CITY
  }

  @Override
  public String path() {
    return (kind == Kind.CITY ? "/locations/" : "/solutions/") + getSlug();
  }

  @Override
  protected String outline() {
    return getStatus().name()
        + path()
        + city
        + indexable
        + shownLanguage(Lang.hi)
        + translations.entrySet().stream()
            .map(e -> e.getKey() + "=" + e.getValue().h1() + "|" + e.getValue().intro())
            .toList();
  }

  public Lang shownLanguage(Lang asked) {
    PageText text = translations.get(asked);
    return text != null && text.complete() ? asked : Lang.en;
  }

  @Override
  public String publishBlocker() {
    PageText en = translations.get(Lang.en);
    if (en == null || missing(en.intro()) || missing(en.bodyHtml())) {
      return "Add an English intro and body first";
    }
    if (missing(en.seoTitle()) || missing(en.seoDescription())) {
      return "Add an English title and description for Google first";
    }
    if (hasPlaceholder(en.h1(), en.intro(), en.bodyHtml())) {
      return "Replace the [PLACEHOLDER] text first";
    }
    return null;
  }
}
