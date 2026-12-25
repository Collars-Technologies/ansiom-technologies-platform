package com.ansiom.api.catalogue;

import com.ansiom.api.common.Lang;
import com.ansiom.api.common.NamedText;
import com.ansiom.api.common.Patterns;
import com.ansiom.api.common.RequiresEnglish;
import com.ansiom.api.common.Status;
import com.ansiom.api.common.Versioned;
import com.ansiom.api.common.crud.CrudService;
import com.ansiom.api.common.crud.CrudTools;
import com.ansiom.api.common.error.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.Map;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

/** The three ways machines are grouped: divisions, categories and industries. */
public final class GroupServices {
  private static final Sort ORDER = Sort.by("sortOrder", "id");

  private GroupServices() {}

  public record DivisionRequest(
      @NotBlank @Size(max = 10) String code,
      @NotBlank @Size(max = 120) @Pattern(regexp = Patterns.SLUG, message = Patterns.SLUG_MESSAGE)
          String slug,
      @NotNull Status status,
      @RequiresEnglish Map<Lang, @Valid NamedText> translations,
      Long version)
      implements Versioned {}

  public record DivisionAdminView(
      long id,
      String code,
      String slug,
      Status status,
      int sortOrder,
      Map<Lang, NamedText> translations,
      long version) {}

  public record CategoryRequest(
      @NotNull Long divisionId,
      @NotBlank @Size(max = 120) @Pattern(regexp = Patterns.SLUG, message = Patterns.SLUG_MESSAGE)
          String slug,
      boolean hasPage,
      @RequiresEnglish Map<Lang, @Valid NamedText> translations,
      Long version)
      implements Versioned {}

  public record CategoryAdminView(
      long id,
      long divisionId,
      String slug,
      boolean hasPage,
      int sortOrder,
      Map<Lang, NamedText> translations,
      long version) {}

  public record IndustryRequest(
      @NotBlank @Size(max = 120) @Pattern(regexp = Patterns.SLUG, message = Patterns.SLUG_MESSAGE)
          String slug,
      @NotNull Status status,
      @RequiresEnglish Map<Lang, @Valid NamedText> translations,
      Long version)
      implements Versioned {}

  public record IndustryAdminView(
      long id,
      String slug,
      Status status,
      int sortOrder,
      Map<Lang, NamedText> translations,
      long version) {}

  @Service
  public static class Divisions extends CrudService<Division, DivisionRequest, DivisionAdminView> {
    Divisions(DivisionRepository repository, CrudTools tools) {
      super("division", repository, ORDER, tools);
    }

    @Override
    protected Division newEntity() {
      return new Division();
    }

    @Override
    protected void apply(Division d, DivisionRequest r) {
      if (d.getId() != null && !d.getSlug().equals(r.slug())) {
        throw ApiException.invalid(
            "slug", "Cannot change: it is part of the address of every machine in this division");
      }
      d.setCode(r.code());
      d.setSlug(r.slug());
      d.setStatus(r.status());
      replace(d.getTranslations(), r.translations());
    }

    @Override
    protected DivisionAdminView toView(Division d) {
      return new DivisionAdminView(
          d.getId(),
          d.getCode(),
          d.getSlug(),
          d.getStatus(),
          d.getSortOrder(),
          Map.copyOf(d.getTranslations()),
          d.getVersion());
    }
  }

  @Service
  public static class Categories extends CrudService<Category, CategoryRequest, CategoryAdminView> {
    private final DivisionRepository divisions;

    Categories(CategoryRepository repository, DivisionRepository divisions, CrudTools tools) {
      super("category", repository, ORDER, tools);
      this.divisions = divisions;
    }

    @Override
    protected Category newEntity() {
      return new Category();
    }

    @Override
    protected String livePath(Category c) {
      return c.isHasPage() ? c.path() : null;
    }

    @Override
    protected void apply(Category c, CategoryRequest r) {
      if (c.getId() != null && !c.getDivision().getId().equals(r.divisionId())) {
        throw ApiException.invalid("divisionId", "A category cannot move to another division");
      }
      c.setDivision(
          divisions
              .findById(r.divisionId())
              .orElseThrow(() -> ApiException.invalid("divisionId", "Unknown division")));
      c.setSlug(r.slug());
      c.setHasPage(r.hasPage());
      replace(c.getTranslations(), r.translations());
    }

    @Override
    protected CategoryAdminView toView(Category c) {
      return new CategoryAdminView(
          c.getId(),
          c.getDivision().getId(),
          c.getSlug(),
          c.isHasPage(),
          c.getSortOrder(),
          Map.copyOf(c.getTranslations()),
          c.getVersion());
    }
  }

  @Service
  public static class Industries extends CrudService<Industry, IndustryRequest, IndustryAdminView> {
    Industries(IndustryRepository repository, CrudTools tools) {
      super("industry", repository, ORDER, tools);
    }

    @Override
    protected Industry newEntity() {
      return new Industry();
    }

    @Override
    protected String livePath(Industry i) {
      return i.getStatus() == Status.PUBLISHED ? i.path() : null;
    }

    @Override
    protected void apply(Industry i, IndustryRequest r) {
      i.setSlug(r.slug());
      i.setStatus(r.status());
      replace(i.getTranslations(), r.translations());
    }

    @Override
    protected IndustryAdminView toView(Industry i) {
      return new IndustryAdminView(
          i.getId(),
          i.getSlug(),
          i.getStatus(),
          i.getSortOrder(),
          Map.copyOf(i.getTranslations()),
          i.getVersion());
    }
  }

  /** Edits the stored map in place, so only languages that changed are written. */
  static <T> void replace(Map<Lang, T> target, Map<Lang, T> source) {
    target.keySet().retainAll(source.keySet());
    target.putAll(source);
  }
}
