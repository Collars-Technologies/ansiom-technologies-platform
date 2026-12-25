package com.ansiom.api.common.crud;

import com.ansiom.api.common.IdList;
import com.ansiom.api.common.PageResponse;
import com.ansiom.api.common.Versioned;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;

/** Standard admin endpoints. Who may call them is decided in SecurityConfig. */
@RequiredArgsConstructor
public abstract class CrudController<Q extends Versioned, R> {
  private final CrudService<?, Q, R> service;

  @GetMapping
  public PageResponse<R> list(@ParameterObject Pageable page) {
    return service.list(page);
  }

  @GetMapping("/{id:\\d+}")
  public R get(@PathVariable long id) {
    return service.get(id);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public R create(@Valid @RequestBody Q request) {
    return service.create(request);
  }

  @PutMapping("/{id:\\d+}")
  public R update(@PathVariable long id, @Valid @RequestBody Q request) {
    return service.update(id, request);
  }

  @DeleteMapping("/{id:\\d+}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void delete(@PathVariable long id) {
    service.delete(id);
  }

  /** The same endpoints plus PUT /order, for lists with a manual order. */
  public abstract static class WithOrder<Q extends Versioned, R> extends CrudController<Q, R> {
    private final CrudService<?, Q, R> service;

    protected WithOrder(CrudService<?, Q, R> service) {
      super(service);
      this.service = service;
    }

    @PutMapping("/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reorder(@Valid @RequestBody IdList order) {
      service.reorder(order.ids());
    }
  }
}
