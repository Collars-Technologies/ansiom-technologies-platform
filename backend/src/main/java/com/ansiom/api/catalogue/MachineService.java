package com.ansiom.api.catalogue;

import com.ansiom.api.catalogue.MachineParts.Hotspot;
import com.ansiom.api.catalogue.MachineParts.MachineText;
import com.ansiom.api.catalogue.MachineParts.MediaLink;
import com.ansiom.api.catalogue.MachineParts.MediaRole;
import com.ansiom.api.catalogue.MachineParts.Point;
import com.ansiom.api.catalogue.MachineParts.Spec;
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
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MachineService
    extends PublishService<
        Machine, MachineService.MachineRequest, MachineService.MachineAdminView> {
  private static final Map<MediaRole, MediaKind> KIND_FOR_ROLE =
      Map.of(
          MediaRole.HERO, MediaKind.IMAGE,
          MediaRole.GALLERY, MediaKind.IMAGE,
          MediaRole.VIDEO, MediaKind.VIDEO,
          MediaRole.MODEL_3D, MediaKind.MODEL_3D,
          MediaRole.BROCHURE, MediaKind.PDF);
  private static final Set<MediaRole> ONLY_ONE =
      EnumSet.of(MediaRole.HERO, MediaRole.MODEL_3D, MediaRole.BROCHURE);

  private final MachineRepository machines;
  private final CategoryRepository categories;
  private final IndustryRepository industries;
  private final MediaRepository media;

  public record MachineRequest(
      @NotNull Long categoryId,
      @NotBlank @Size(max = 120) @Pattern(regexp = Patterns.SLUG, message = Patterns.SLUG_MESSAGE)
          String slug,
      @Size(max = 60) String modelCode,
      @NotNull Machine.Availability availability,
      boolean featured,
      @DecimalMin("1") @Digits(integer = 10, fraction = 2) BigDecimal priceFrom,
      boolean pricePublic,
      @RequiresEnglish Map<Lang, @Valid MachineText> translations,
      @NotNull Set<@NotNull Long> industryIds,
      Long version)
      implements Addressed {}

  public record LinkedMedia(
      long mediaId, MediaRole role, MediaKind kind, String url, String altEn) {}

  public record MachineAdminView(
      long id,
      long categoryId,
      String slug,
      String path,
      String legacyId,
      String modelCode,
      Machine.Availability availability,
      Status status,
      boolean featured,
      int sortOrder,
      BigDecimal priceFrom,
      boolean pricePublic,
      Map<Lang, MachineText> translations,
      List<Spec> specs,
      List<Point> points,
      List<Hotspot> hotspots,
      List<LinkedMedia> media,
      Set<Long> industryIds,
      String drawnModel,
      String publishBlocker,
      Instant publishedAt,
      Instant updatedAt,
      long version) {}

  MachineService(
      MachineRepository machines,
      CategoryRepository categories,
      IndustryRepository industries,
      MediaRepository media,
      CrudTools tools) {
    super("machine", machines, Sort.by("sortOrder", "id"), tools);
    this.machines = machines;
    this.categories = categories;
    this.industries = industries;
    this.media = media;
  }

  @Transactional
  public MachineAdminView saveTranslation(long id, Lang lang, Long version, MachineText text) {
    return edit(id, version, "translation", text, m -> m.getTranslations().put(lang, text));
  }

  @Transactional
  public MachineAdminView saveSpecs(long id, Long version, List<Spec> items) {
    return edit(id, version, "specs", items, m -> replace(m.getSpecs(), items));
  }

  @Transactional
  public MachineAdminView savePoints(long id, Long version, List<Point> items) {
    return edit(id, version, "points", items, m -> replace(m.getPoints(), items));
  }

  @Transactional
  public MachineAdminView saveHotspots(long id, Long version, List<Hotspot> items) {
    return edit(id, version, "hotspots", items, m -> replace(m.getHotspots(), items));
  }

  @Transactional
  public MachineAdminView saveMedia(long id, Long version, List<MediaLink> items) {
    Map<Long, MediaAsset> files = load(items);
    Set<MediaRole> used = EnumSet.noneOf(MediaRole.class);
    for (MediaLink item : items) {
      MediaAsset file = files.get(item.mediaId());
      if (file == null) {
        throw ApiException.invalid("items", "File " + item.mediaId() + " does not exist");
      }
      if (file.getKind() != KIND_FOR_ROLE.get(item.role())) {
        throw ApiException.invalid(
            "items", "File " + item.mediaId() + " cannot be used as " + item.role());
      }
      if (!used.add(item.role()) && ONLY_ONE.contains(item.role())) {
        throw ApiException.invalid("items", "Only one file can be the " + item.role());
      }
    }
    return edit(id, version, "media", items, m -> replace(m.getMedia(), items));
  }

  /** Copies everything into a new draft with a free address. */
  @Transactional
  public MachineAdminView duplicate(long id) {
    Machine from = find(id);
    Machine copy = new Machine();
    String base = from.getSlug().substring(0, Math.min(from.getSlug().length(), 100)) + "-copy";
    String slug = base;
    for (int i = 2; machines.existsBySlug(slug); i++) {
      slug = base + "-" + i;
    }
    copy.setSlug(slug);
    copy.setCategory(from.getCategory());
    copy.setModelCode(from.getModelCode());
    copy.setAvailability(from.getAvailability());
    copy.setSortOrder(from.getSortOrder());
    from.getTranslations()
        .forEach((lang, text) ->
            copy.getTranslations().put(lang, text.renamed(text.name() + " (copy)")));
    copy.setDrawnModel(from.getDrawnModel());
    copy.getSpecs().addAll(from.getSpecs());
    copy.getPoints().addAll(from.getPoints());
    copy.getHotspots().addAll(from.getHotspots());
    copy.getMedia().addAll(from.getMedia());
    copy.getIndustries().addAll(from.getIndustries());
    return save(copy, "DUPLICATE", Map.of("from", id));
  }

  /** Removes an archived machine for good. Its files stay in the file list. */
  @Transactional
  public void deletePermanently(long id) {
    Machine machine = find(id);
    if (machine.getStatus() != Status.ARCHIVED) {
      throw ApiException.conflict("NOT_ARCHIVED", "Archive the machine first, then erase it");
    }
    if (machines.isOnLandingPage(id)) {
      throw ApiException.conflict("IN_USE", "Take the machine off its guide or city pages first");
    }
    machines.delete(machine);
    machines.flush();
    changed("ERASE", id, Map.of("slug", machine.getSlug()));
  }

  /** Its cards stand on lists, on pages of its category as "similar", and in some texts. */
  @Override
  protected ContentChanged ownChange(Machine m) {
    Set<String> tags = new HashSet<>(machines.tagsOfTexts(m.getId()));
    tags.add("category-" + m.getCategory().getSlug());
    return new ContentChanged(tags, List.of(m.path(), "/", "/machines"), true);
  }

  @Override
  protected Machine newEntity() {
    Machine machine = new Machine();
    machine.setSortOrder((int) machines.count());
    return machine;
  }

  @Override
  protected void apply(Machine m, MachineRequest r) {
    if (r.pricePublic() && r.priceFrom() == null) {
      throw ApiException.invalid("priceFrom", "Enter a price before making it public");
    }
    Set<Industry> chosen = new HashSet<>(industries.findAllById(r.industryIds()));
    if (chosen.size() != r.industryIds().size()) {
      throw ApiException.invalid("industryIds", "Unknown industry");
    }
    m.setCategory(
        categories
            .findById(r.categoryId())
            .orElseThrow(() -> ApiException.invalid("categoryId", "Unknown category")));
    m.setSlug(r.slug());
    m.setModelCode(r.modelCode());
    m.setAvailability(r.availability());
    m.setFeatured(r.featured());
    m.setPriceFrom(r.priceFrom());
    m.setPricePublic(r.pricePublic());
    GroupServices.replace(m.getTranslations(), r.translations());
    m.getIndustries().retainAll(chosen);
    m.getIndustries().addAll(chosen);
  }

  @Override
  protected MachineAdminView toView(Machine m) {
    Map<Long, MediaAsset> files = load(m.getMedia());
    List<LinkedMedia> links =
        m.getMedia().stream()
            .map(link -> {
              MediaAsset f = files.get(link.mediaId());
              return new LinkedMedia(f.getId(), link.role(), f.getKind(), f.getUrl(), f.getAltEn());
            })
            .toList();
    return new MachineAdminView(
        m.getId(),
        m.getCategory().getId(),
        m.getSlug(),
        m.path(),
        m.getLegacyId(),
        m.getModelCode(),
        m.getAvailability(),
        m.getStatus(),
        m.isFeatured(),
        m.getSortOrder(),
        m.getPriceFrom(),
        m.isPricePublic(),
        Map.copyOf(m.getTranslations()),
        List.copyOf(m.getSpecs()),
        List.copyOf(m.getPoints()),
        List.copyOf(m.getHotspots()),
        links,
        m.getIndustries().stream().map(Industry::getId).collect(Collectors.toSet()),
        m.getDrawnModel(),
        m.publishBlocker(),
        m.getPublishedAt(),
        m.getUpdatedAt(),
        m.getVersion());
  }

  private MachineAdminView edit(
      long id, Long version, String part, Object changes, Consumer<Machine> change) {
    Machine machine = findForUpdate(id, version);
    change.accept(machine);
    return save(machine, "UPDATE", Map.of(part, changes));
  }

  private Map<Long, MediaAsset> load(List<MediaLink> links) {
    return media.findAllById(links.stream().map(MediaLink::mediaId).distinct().toList()).stream()
        .collect(Collectors.toMap(MediaAsset::getId, Function.identity()));
  }

  private static <T> void replace(List<T> target, List<T> source) {
    target.clear();
    target.addAll(source);
  }
}
