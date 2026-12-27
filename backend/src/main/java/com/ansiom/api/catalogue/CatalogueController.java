package com.ansiom.api.catalogue;

import com.ansiom.api.catalogue.CatalogueQuery.CategoryView;
import com.ansiom.api.catalogue.CatalogueQuery.DivisionView;
import com.ansiom.api.catalogue.CatalogueQuery.IndustryView;
import com.ansiom.api.catalogue.CatalogueQuery.MachineCard;
import com.ansiom.api.catalogue.CatalogueQuery.MachineDetail;
import com.ansiom.api.catalogue.CatalogueQuery.MachineName;
import com.ansiom.api.common.Lang;
import com.ansiom.api.common.PageResponse;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
class CatalogueController {
  private final CatalogueQuery catalogue;

  @GetMapping("/divisions")
  List<DivisionView> divisions(@RequestParam(defaultValue = "en") Lang locale) {
    return catalogue.divisions(locale);
  }

  @GetMapping("/categories")
  List<CategoryView> categories(@RequestParam(defaultValue = "en") Lang locale) {
    return catalogue.categories(locale);
  }

  @GetMapping("/categories/{slug}")
  CategoryView category(@PathVariable String slug, @RequestParam(defaultValue = "en") Lang locale) {
    return catalogue.category(slug, locale);
  }

  @GetMapping("/industries")
  List<IndustryView> industries(@RequestParam(defaultValue = "en") Lang locale) {
    return catalogue.industries(locale);
  }

  @GetMapping("/industries/{slug}")
  IndustryView industry(@PathVariable String slug, @RequestParam(defaultValue = "en") Lang locale) {
    return catalogue.industry(slug, locale);
  }

  @GetMapping("/machines")
  PageResponse<MachineCard> machines(
      @RequestParam(defaultValue = "") String division,
      @RequestParam(defaultValue = "") String category,
      @RequestParam(defaultValue = "") String industry,
      @RequestParam(defaultValue = "false") boolean featured,
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "en") Lang locale,
      @ParameterObject Pageable page) {
    return catalogue.machines(division, category, industry, featured, q, locale, page);
  }

  @GetMapping("/machine-names")
  List<MachineName> machineNames(@RequestParam(defaultValue = "en") Lang locale) {
    return catalogue.machineNames(locale);
  }

  @GetMapping("/machines/{slug}")
  MachineDetail machine(@PathVariable String slug, @RequestParam(defaultValue = "en") Lang locale) {
    return catalogue.machine(slug, locale);
  }
}
