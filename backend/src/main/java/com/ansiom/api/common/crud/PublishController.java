package com.ansiom.api.common.crud;

import com.ansiom.api.common.Patterns;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;

public abstract class PublishController<Q extends Addressed, R> extends CrudController<Q, R> {
  private final PublishService<?, Q, R> service;

  protected PublishController(PublishService<?, Q, R> service) {
    super(service);
    this.service = service;
  }

  public record AddressRequest(
      @NotNull Long version,
      @NotBlank @Size(max = 120) @Pattern(regexp = Patterns.SLUG, message = Patterns.SLUG_MESSAGE)
          String slug) {}

  @PutMapping("/{id:\\d+}/address")
  public R address(@PathVariable long id, @Valid @RequestBody AddressRequest request) {
    return service.changeAddress(id, request.version(), request.slug());
  }

  @PostMapping("/{id:\\d+}/publish")
  public R publish(@PathVariable long id) {
    return service.publish(id);
  }

  @PostMapping("/{id:\\d+}/unpublish")
  public R unpublish(@PathVariable long id) {
    return service.unpublish(id);
  }
}
