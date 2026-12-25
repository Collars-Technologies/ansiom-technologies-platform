package com.ansiom.api.catalogue;

import com.ansiom.api.catalogue.MachineParts.Hotspot;
import com.ansiom.api.catalogue.MachineParts.MachineText;
import com.ansiom.api.catalogue.MachineParts.MediaLink;
import com.ansiom.api.catalogue.MachineParts.Point;
import com.ansiom.api.catalogue.MachineParts.Spec;
import com.ansiom.api.catalogue.MachineService.MachineAdminView;
import com.ansiom.api.catalogue.MachineService.MachineRequest;
import com.ansiom.api.common.IdList;
import com.ansiom.api.common.Lang;
import com.ansiom.api.common.crud.PublishController;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/machines")
class MachineController extends PublishController<MachineRequest, MachineAdminView> {
  private final MachineService machines;

  MachineController(MachineService machines) {
    super(machines);
    this.machines = machines;
  }

  record TranslationRequest(@NotNull Long version, @NotNull @Valid MachineText text) {}

  record SpecsRequest(
      @NotNull Long version, @NotNull @Size(max = 100) List<@NotNull @Valid Spec> items) {}

  record PointsRequest(
      @NotNull Long version, @NotNull @Size(max = 100) List<@NotNull @Valid Point> items) {}

  record HotspotsRequest(
      @NotNull Long version, @NotNull @Size(max = 20) List<@NotNull @Valid Hotspot> items) {}

  record MediaLinksRequest(
      @NotNull Long version, @NotNull @Size(max = 60) List<@NotNull @Valid MediaLink> items) {}

  @PutMapping("/order")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void reorder(@Valid @RequestBody IdList order) {
    machines.reorder(order.ids());
  }

  @PostMapping("/{id}/duplicate")
  @ResponseStatus(HttpStatus.CREATED)
  MachineAdminView duplicate(@PathVariable long id) {
    return machines.duplicate(id);
  }

  @DeleteMapping("/{id}/permanent")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void deletePermanently(@PathVariable long id) {
    machines.deletePermanently(id);
  }

  @PutMapping("/{id}/translations/{locale}")
  MachineAdminView translation(
      @PathVariable long id,
      @PathVariable Lang locale,
      @Valid @RequestBody TranslationRequest request) {
    return machines.saveTranslation(id, locale, request.version(), request.text());
  }

  @PutMapping("/{id}/specs")
  MachineAdminView specs(@PathVariable long id, @Valid @RequestBody SpecsRequest request) {
    return machines.saveSpecs(id, request.version(), request.items());
  }

  @PutMapping("/{id}/points")
  MachineAdminView points(@PathVariable long id, @Valid @RequestBody PointsRequest request) {
    return machines.savePoints(id, request.version(), request.items());
  }

  @PutMapping("/{id}/hotspots")
  MachineAdminView hotspots(@PathVariable long id, @Valid @RequestBody HotspotsRequest request) {
    return machines.saveHotspots(id, request.version(), request.items());
  }

  @PutMapping("/{id}/media")
  MachineAdminView media(@PathVariable long id, @Valid @RequestBody MediaLinksRequest request) {
    return machines.saveMedia(id, request.version(), request.items());
  }
}
