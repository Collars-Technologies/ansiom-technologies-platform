package com.ansiom.api.catalogue;

import com.ansiom.api.catalogue.MachineParts.Hotspot;
import com.ansiom.api.catalogue.MachineParts.MachineText;
import com.ansiom.api.catalogue.MachineParts.MediaLink;
import com.ansiom.api.catalogue.MachineParts.Point;
import com.ansiom.api.catalogue.MachineParts.Spec;
import com.ansiom.api.common.Lang;
import com.ansiom.api.common.Sortable;
import com.ansiom.api.common.crud.PublishableEntity;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.MapKeyEnumerated;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "machines")
public class Machine extends PublishableEntity implements Sortable {
  @ManyToOne(fetch = FetchType.LAZY)
  private Category category;

  /** Id on the old website, kept so its links can be traced. */
  private String legacyId;

  private String modelCode;

  @Enumerated(EnumType.STRING)
  private Availability availability = Availability.AVAILABLE;

  @Column(name = "is_featured")
  private boolean featured;

  private int sortOrder;
  private BigDecimal priceFrom;
  private boolean pricePublic;
  private Instant publishedAt;

  /** Name of the 3D drawing the website shows while no real model is uploaded. */
  private String drawnModel;

  @ElementCollection
  @CollectionTable(name = "machine_translations", joinColumns = @JoinColumn(name = "machine_id"))
  @MapKeyColumn(name = "locale")
  @MapKeyEnumerated(EnumType.STRING)
  private Map<Lang, MachineText> translations = new EnumMap<>(Lang.class);

  @ElementCollection
  @CollectionTable(name = "machine_specs", joinColumns = @JoinColumn(name = "machine_id"))
  @OrderColumn(name = "sort_order")
  private List<Spec> specs = new ArrayList<>();

  @ElementCollection
  @CollectionTable(name = "machine_points", joinColumns = @JoinColumn(name = "machine_id"))
  @OrderColumn(name = "sort_order")
  private List<Point> points = new ArrayList<>();

  @ElementCollection
  @CollectionTable(name = "machine_hotspots", joinColumns = @JoinColumn(name = "machine_id"))
  @OrderColumn(name = "sort_order")
  private List<Hotspot> hotspots = new ArrayList<>();

  @ElementCollection
  @CollectionTable(name = "machine_media", joinColumns = @JoinColumn(name = "machine_id"))
  @OrderColumn(name = "sort_order")
  private List<MediaLink> media = new ArrayList<>();

  @ManyToMany
  @JoinTable(
      name = "industry_machines",
      joinColumns = @JoinColumn(name = "machine_id"),
      inverseJoinColumns = @JoinColumn(name = "industry_id"))
  private Set<Industry> industries = new HashSet<>();

  public enum Availability {
    AVAILABLE,
    COMING_SOON
  }

  @Override
  public String path() {
    return category.getDivision().path() + "/" + getSlug();
  }

  @Override
  protected String outline() {
    String names =
        translations.entrySet().stream()
            .map(e -> e.getKey() + "=" + e.getValue().name())
            .collect(Collectors.joining("|"));
    return String.join(
        "|", getStatus().name(), path(), category.getSlug(), shownLanguage(Lang.hi).name(), names);
  }

  @Override
  public boolean everPublic() {
    return publishedAt != null || super.everPublic();
  }

  /** Hindi is shown only once an editor has marked it complete. */
  public Lang shownLanguage(Lang asked) {
    MachineText text = translations.get(asked);
    return text != null && text.complete() ? asked : Lang.en;
  }

  @Override
  public String publishBlocker() {
    MachineText en = translations.get(Lang.en);
    if (en == null || missing(en.summary()) || missing(en.description())) {
      return "Add an English summary and description first";
    }
    if (missing(en.seoTitle()) || missing(en.seoDescription())) {
      return "Add an English title and description for Google first";
    }
    if (hasPlaceholder(en.name(), en.tagline(), en.summary(), en.description())) {
      return "Replace the [PLACEHOLDER] text first";
    }
    return null;
  }

  @Override
  protected void onPublish() {
    if (publishedAt == null) {
      publishedAt = Instant.now();
    }
  }
}
