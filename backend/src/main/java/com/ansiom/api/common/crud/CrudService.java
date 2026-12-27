package com.ansiom.api.common.crud;

import com.ansiom.api.common.BaseEntity;
import com.ansiom.api.common.PageResponse;
import com.ansiom.api.common.Sortable;
import com.ansiom.api.common.Versioned;
import com.ansiom.api.common.error.ApiException;
import java.util.List;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Create, read, update, delete and reorder for one admin resource, with version checks, the audit
 * log and page refreshes built in.
 *
 * @param <E> entity
 * @param <Q> save request
 * @param <R> response
 */
@RequiredArgsConstructor
public abstract class CrudService<E extends BaseEntity, Q extends Versioned, R> {
  protected final String type;
  protected final JpaRepository<E, Long> repository;
  protected final Sort order;
  protected final CrudTools tools;

  protected abstract E newEntity();

  /** Copies the request onto the entity, or throws when a business rule is broken. */
  protected abstract void apply(E entity, Q request);

  protected abstract R toView(E entity);

  /** Public address while visitors can open this record, otherwise null. */
  protected String livePath(E entity) {
    return null;
  }

  @Transactional(readOnly = true)
  public PageResponse<R> list(Pageable page) {
    Pageable sorted = PageRequest.of(page.getPageNumber(), page.getPageSize(), order);
    return PageResponse.of(repository.findAll(sorted), this::toView);
  }

  @Transactional(readOnly = true)
  public R get(long id) {
    return toView(find(id));
  }

  @Transactional
  public R create(Q request) {
    E entity = newEntity();
    apply(entity, request);
    return save(entity, "CREATE", request);
  }

  @Transactional
  public R update(long id, Q request) {
    E entity = findForUpdate(id, request.version());
    String oldPath = livePath(entity);
    apply(entity, request);
    R view = save(entity, "UPDATE", request);
    String newPath = livePath(entity);
    if (oldPath != null && newPath != null && !oldPath.equals(newPath)) {
      // Old links and search results keep working after an address changes.
      tools.redirects().move(oldPath, newPath);
      tools.events().publishEvent(new ContentChanged("redirect"));
    }
    return view;
  }

  @Transactional
  public void delete(long id) {
    repository.delete(find(id));
    repository.flush();
    changed("DELETE", id, null);
  }

  /** Ids listed first come first. Records that are not listed keep their old position number. */
  @Transactional
  public void reorder(List<Long> ids) {
    for (int i = 0; i < ids.size(); i++) {
      if (find(ids.get(i)) instanceof Sortable sortable) {
        sortable.setSortOrder(i);
      }
    }
    changed("REORDER", null, ids);
  }

  protected E find(long id) {
    return repository.findById(id).orElseThrow(() -> ApiException.notFound(type));
  }

  protected E findForUpdate(long id, Long version) {
    E entity = find(id);
    if (!Objects.equals(version, entity.getVersion())) {
      throw ApiException.staleVersion();
    }
    return entity;
  }

  protected R save(E entity, String action, Object changes) {
    entity.touch();
    E saved = repository.saveAndFlush(entity);
    tools.audit().record(action, type, saved.getId(), changes);
    ContentChanged change = visibleChange(saved);
    if (change != null) {
      tools.events().publishEvent(change);
    }
    return toView(saved);
  }

  /** What the website must refresh after this save; null when visitors cannot see any of it. */
  protected ContentChanged visibleChange(E saved) {
    return new ContentChanged(type);
  }

  protected void changed(String action, Long id, Object changes) {
    tools.audit().record(action, type, id, changes);
    tools.events().publishEvent(new ContentChanged(type));
  }
}
