package com.ansiom.api.catalogue;

import com.ansiom.api.catalogue.MachineParts.MachinePart;
import com.ansiom.api.catalogue.MachineParts.MachineText;
import com.ansiom.api.catalogue.MachineParts.MediaLink;
import com.ansiom.api.catalogue.MachineParts.MediaRole;
import com.ansiom.api.catalogue.MachineParts.PointKind;
import com.ansiom.api.common.Lang;
import com.ansiom.api.common.NamedText;
import com.ansiom.api.common.PageResponse;
import com.ansiom.api.common.Status;
import com.ansiom.api.common.error.ApiException;
import com.ansiom.api.media.MediaAsset;
import com.ansiom.api.media.MediaKind;
import com.ansiom.api.media.MediaRepository;
import java.math.BigDecimal;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** What visitors see: published records only, in one language. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CatalogueQuery {
  private static final int RELATED = 4;

  private final DivisionRepository divisions;
  private final CategoryRepository categories;
  private final IndustryRepository industries;
  private final MachineRepository machines;
  private final MediaRepository media;

  public record Link(String slug, String name) {}

  public record CategoryView(
      String slug, String name, String intro, boolean hasPage, String path, long machineCount) {}

  public record DivisionView(
      String code,
      String slug,
      String name,
      String intro,
      long machineCount,
      List<CategoryView> categories) {}

  public record IndustryView(String slug, String name, String body) {}

  public record MediaView(
      MediaKind kind,
      MediaRole role,
      String url,
      Integer width,
      Integer height,
      String alt,
      boolean illustrative) {}

  public record SpecView(String group, String label, String value, boolean highlight) {}

  public record HotspotView(
      MachinePart part, BigDecimal x, BigDecimal y, BigDecimal z, String title, String body) {}

  public record MachineCard(
      String slug,
      String path,
      String name,
      String tagline,
      String summary,
      String modelCode,
      Machine.Availability availability,
      boolean featured,
      Link division,
      Link category,
      List<SpecView> highlights,
      MediaView image,
      String drawnModel) {}

  /** Just enough for a list to choose from. */
  public record MachineName(String slug, String name, Link category) {}

  /**
   * {@code locale} is the language of the texts; it is "en" when Hindi is not ready. Id and version
   * let the admin panel see whether the website already shows the last save.
   */
  public record MachineDetail(
      long id,
      long version,
      MachineCard card,
      Lang locale,
      String description,
      String seoTitle,
      String seoDescription,
      BigDecimal priceFrom,
      List<SpecView> specs,
      List<String> features,
      List<String> applications,
      List<HotspotView> hotspots,
      List<MediaView> media,
      List<Link> industries,
      List<MachineCard> related) {}

  public List<DivisionView> divisions(Lang lang) {
    Map<Long, Long> counts = machines.countsByCategory();
    Map<Long, List<Category>> byDivision =
        categories.findByDivisionStatusOrderBySortOrder(Status.PUBLISHED).stream()
            .collect(Collectors.groupingBy(c -> c.getDivision().getId()));
    return divisions.findByStatusOrderBySortOrder(Status.PUBLISHED).stream()
        .map(d -> {
          NamedText text = NamedText.pick(d.getTranslations(), lang);
          List<CategoryView> list =
              byDivision.getOrDefault(d.getId(), List.of()).stream()
                  .map(c -> categoryView(c, lang, counts))
                  .toList();
          long total = list.stream().mapToLong(CategoryView::machineCount).sum();
          return new DivisionView(d.getCode(), d.getSlug(), text.name(), text.body(), total, list);
        })
        .toList();
  }

  public List<CategoryView> categories(Lang lang) {
    Map<Long, Long> counts = machines.countsByCategory();
    return categories.findByDivisionStatusOrderBySortOrder(Status.PUBLISHED).stream()
        .map(c -> categoryView(c, lang, counts))
        .toList();
  }

  public CategoryView category(String slug, Lang lang) {
    return categories
        .findBySlugAndDivisionStatus(slug, Status.PUBLISHED)
        .map(c -> categoryView(c, lang, machines.countsByCategory()))
        .orElseThrow(() -> ApiException.notFound("category"));
  }

  public List<IndustryView> industries(Lang lang) {
    return industries.findByStatusOrderBySortOrder(Status.PUBLISHED).stream()
        .map(i -> industryView(i, lang))
        .toList();
  }

  public IndustryView industry(String slug, Lang lang) {
    return industries
        .findBySlugAndStatus(slug, Status.PUBLISHED)
        .map(i -> industryView(i, lang))
        .orElseThrow(() -> ApiException.notFound("industry"));
  }

  public PageResponse<MachineCard> machines(
      String division,
      String category,
      String industry,
      boolean onlyFeatured,
      String text,
      Lang lang,
      Pageable page) {
    Pageable unsorted = PageRequest.of(page.getPageNumber(), page.getPageSize());
    Page<Machine> found =
        machines.search(division, category, industry, onlyFeatured, like(text), unsorted);
    Map<Long, MediaAsset> files = files(found.getContent());
    return PageResponse.of(found, m -> card(m, lang, files));
  }

  public List<MachineName> machineNames(Lang asked) {
    return machines
        .findByStatusAndCategoryDivisionStatusOrderBySortOrder(Status.PUBLISHED, Status.PUBLISHED)
        .stream()
        .map(m -> {
          String name = m.getTranslations().get(m.shownLanguage(asked)).name();
          return new MachineName(m.getSlug(), name, categoryLink(m, asked));
        })
        .toList();
  }

  public MachineDetail machine(String slug, Lang asked) {
    Machine m =
        machines
            .findBySlugAndStatusAndCategoryDivisionStatus(slug, Status.PUBLISHED, Status.PUBLISHED)
            .orElseThrow(() -> ApiException.notFound("machine"));
    List<Machine> related =
        machines.related(m.getCategory().getId(), m.getId(), PageRequest.ofSize(RELATED));
    Map<Long, MediaAsset> files = files(List.of(m));
    Map<Long, MediaAsset> relatedFiles = files(related);
    Lang lang = m.shownLanguage(asked);
    MachineText text = m.getTranslations().get(lang);
    return new MachineDetail(
        m.getId(),
        m.getVersion(),
        card(m, asked, files),
        lang,
        text.description(),
        text.seoTitle(),
        text.seoDescription(),
        m.isPricePublic() ? m.getPriceFrom() : null,
        specs(m, lang),
        points(m, PointKind.FEATURE, lang),
        points(m, PointKind.APPLICATION, lang),
        m.getHotspots().stream()
            .map(h ->
                new HotspotView(
                    h.part(),
                    h.posX(),
                    h.posY(),
                    h.posZ(),
                    lang.pick(h.titleEn(), h.titleHi()),
                    lang.pick(h.bodyEn(), h.bodyHi())))
            .toList(),
        // The main photo comes first, wherever it stands in the list.
        m.getMedia().stream()
            .sorted(Comparator.comparing(MediaLink::role))
            .map(link -> mediaView(link, files, text.name(), lang))
            .toList(),
        m.getIndustries().stream()
            .filter(i -> i.getStatus() == Status.PUBLISHED)
            .sorted(Comparator.comparingInt(Industry::getSortOrder))
            .map(i -> new Link(i.getSlug(), NamedText.pick(i.getTranslations(), asked).name()))
            .toList(),
        related.stream().map(r -> card(r, asked, relatedFiles)).toList());
  }

  /** Cards in the order given. Machines that are no longer published are left out. */
  public List<MachineCard> cards(List<Machine> list, Lang lang) {
    List<Machine> live =
        list.stream()
            .filter(m ->
                m.getStatus() == Status.PUBLISHED
                    && m.getCategory().getDivision().getStatus() == Status.PUBLISHED)
            .toList();
    Map<Long, MediaAsset> files = files(live);
    return live.stream().map(m -> card(m, lang, files)).toList();
  }

  private MachineCard card(Machine m, Lang asked, Map<Long, MediaAsset> files) {
    Lang lang = m.shownLanguage(asked);
    MachineText text = m.getTranslations().get(lang);
    Division division = m.getCategory().getDivision();
    // Without a main photo the first extra photo stands in, here and at the top of the page.
    MediaView photo =
        m.getMedia().stream()
            .filter(l -> l.role() == MediaRole.HERO || l.role() == MediaRole.GALLERY)
            .min(Comparator.comparing(MediaLink::role))
            .map(l -> mediaView(l, files, text.name(), lang))
            .orElse(null);
    return new MachineCard(
        m.getSlug(),
        m.path(),
        text.name(),
        text.tagline(),
        text.summary(),
        m.getModelCode(),
        m.getAvailability(),
        m.isFeatured(),
        new Link(division.getSlug(), NamedText.pick(division.getTranslations(), asked).name()),
        categoryLink(m, asked),
        specs(m, lang).stream().filter(SpecView::highlight).toList(),
        photo,
        m.getDrawnModel());
  }

  private static Link categoryLink(Machine m, Lang asked) {
    Category category = m.getCategory();
    return new Link(category.getSlug(), NamedText.pick(category.getTranslations(), asked).name());
  }

  private static List<SpecView> specs(Machine m, Lang lang) {
    return m.getSpecs().stream()
        .filter(s -> !s.needsReview())
        .map(s -> new SpecView(s.specGroup(), s.label(lang), s.value(lang), s.highlight()))
        .toList();
  }

  private static List<String> points(Machine m, PointKind kind, Lang lang) {
    return m.getPoints().stream()
        .filter(p -> p.kind() == kind)
        .map(p -> lang.pick(p.textEn(), p.textHi()))
        .toList();
  }

  /** The machine name stands in for a missing description, so images are never unlabelled. */
  private static MediaView mediaView(
      MediaLink link, Map<Long, MediaAsset> files, String machineName, Lang lang) {
    MediaAsset f = files.get(link.mediaId());
    String alt = f.alt(lang) == null ? machineName : f.alt(lang);
    return new MediaView(
        f.getKind(), link.role(), f.getUrl(), f.getWidth(), f.getHeight(), alt, f.isIllustrative());
  }

  private Map<Long, MediaAsset> files(Collection<Machine> list) {
    List<Long> ids =
        list.stream()
            .flatMap(m -> m.getMedia().stream())
            .map(MediaLink::mediaId)
            .distinct()
            .toList();
    return media.findAllById(ids).stream()
        .collect(Collectors.toMap(MediaAsset::getId, Function.identity()));
  }

  private static CategoryView categoryView(Category c, Lang lang, Map<Long, Long> counts) {
    NamedText text = NamedText.pick(c.getTranslations(), lang);
    long count = counts.getOrDefault(c.getId(), 0L);
    return new CategoryView(c.getSlug(), text.name(), text.body(), c.isHasPage(), c.path(), count);
  }

  private static IndustryView industryView(Industry i, Lang lang) {
    NamedText text = NamedText.pick(i.getTranslations(), lang);
    return new IndustryView(i.getSlug(), text.name(), text.body());
  }

  /** Turns typed text into a LIKE pattern; % and _ are searched for literally. */
  public static String like(String text) {
    String t = text.trim().toLowerCase(Locale.ROOT);
    return t.isEmpty()
        ? ""
        : "%" + t.replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
  }
}
