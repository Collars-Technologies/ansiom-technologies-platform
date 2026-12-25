package com.ansiom.api.common.crud;

import com.ansiom.api.common.Versioned;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;

public abstract class PublishController<Q extends Versioned, R> extends CrudController<Q, R> {
  private final PublishService<?, Q, R> service;

  protected PublishController(PublishService<?, Q, R> service) {
    super(service);
    this.service = service;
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
