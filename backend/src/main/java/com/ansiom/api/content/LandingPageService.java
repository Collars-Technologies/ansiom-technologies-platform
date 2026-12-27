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
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

@Service
public class LandingPageService
    extends PublishService<
        LandingPage, LandingPageService.PageRequestBody, LandingPageService.PageAdminView> {
  private final MachineRepository machines;

  public record PageRequestBody(
      @NotNull LandingPage.Kind kind,
      @NotBlank @Size(max = 120) @Pattern(regexp = Patterns.SLUG, message = Patterns.SLUG_MESSAGE)
          String slug,
      @Size(max = 120) String city,
      boolean indexable,
      @RequiresEnglish Map<Lang, @Valid PageText> translations,
      @NotNull @Size(max = 30) List<@NotNull Long> machineIds,
      Long version)
      implements Addressed {}

  public record PageAdminView(
      long id,
      LandingPage.Kind kind,
      String slug,
      String path,
      String city,
      boolean indexable,
      Status status,
      Map<Lang, PageText> translations,
      List<Long> machineIds,
      String publishBlocker,
      Instant updatedAt,
      long version) {}

  LandingPageService(LandingPageRepository pages, MachineRepository machines, CrudTools tools) {
    super("page", pages, Sort.by("kind", "id"), tools);
    this.machines = machines;
  }

  @Override
  protected ContentChanged ownChange(LandingPage p) {
    return new ContentChanged(Set.of("page-" + p.getSlug()), List.of(p.path()), false);
  }

  @Override
  protected LandingPage newEntity() {
    return new LandingPage();
  }

  @Override
  protected void apply(LandingPage p, PageRequestBody r) {
    if (r.kind() == LandingPage.Kind.CITY && (r.city() == null || r.city().isBlank())) {
      throw ApiException.invalid("city", "Enter the city");
    }
    Map<Long, Machine> found =
        machines.findAllById(r.machineIds()).stream()
            .collect(Collectors.toMap(Machine::getId, Function.identity()));
    if (!found.keySet().containsAll(r.machineIds())) {
      throw ApiException.invalid("machineIds", "Unknown machine");
    }
    p.setKind(r.kind());
    p.setSlug(r.slug());
    p.setCity(r.city());
    p.setIndexable(r.indexable());
    p.getTranslations().keySet().retainAll(r.translations().keySet());
    r.translations().forEach((lang, text) -> p.getTranslations().put(lang, text.cleaned()));
    p.getMachines().clear();
    r.machineIds().stream().distinct().map(found::get).forEach(p.getMachines()::add);
  }

  @Override
  protected PageAdminView toView(LandingPage p) {
    return new PageAdminView(
        p.getId(),
        p.getKind(),
        p.getSlug(),
        p.path(),
        p.getCity(),
        p.isIndexable(),
        p.getStatus(),
        Map.copyOf(p.getTranslations()),
        p.getMachines().stream().map(Machine::getId).toList(),
        p.publishBlocker(),
        p.getUpdatedAt(),
        p.getVersion());
  }
}
