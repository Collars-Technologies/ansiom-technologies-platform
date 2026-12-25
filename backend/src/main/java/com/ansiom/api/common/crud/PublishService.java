package com.ansiom.api.common.crud;

import com.ansiom.api.common.Status;
import com.ansiom.api.common.Versioned;
import com.ansiom.api.common.error.ApiException;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

/** Adds draft, publish and archive for things with their own public page. */
public abstract class PublishService<E extends PublishableEntity, Q extends Versioned, R>
    extends CrudService<E, Q, R> {

  protected PublishService(
      String type, JpaRepository<E, Long> repository, Sort order, CrudTools tools) {
    super(type, repository, order, tools);
  }

  @Override
  protected String livePath(E entity) {
    return entity.getStatus() == Status.PUBLISHED ? entity.path() : null;
  }

  @Transactional
  public R publish(long id) {
    E entity = find(id);
    entity.setStatus(Status.PUBLISHED);
    entity.onPublish();
    tools.redirects().deleteByFromPath(entity.path());
    tools.events().publishEvent(new ContentChanged("redirect"));
    return save(entity, "PUBLISH", null);
  }

  @Transactional
  public R unpublish(long id) {
    E entity = find(id);
    entity.setStatus(Status.DRAFT);
    return save(entity, "UNPUBLISH", null);
  }

  /** Pages are archived, not erased, so they can be brought back. */
  @Override
  @Transactional
  public void delete(long id) {
    E entity = find(id);
    entity.setStatus(Status.ARCHIVED);
    save(entity, "ARCHIVE", null);
  }

  /** Every save passes through here, so a live page can never become incomplete. */
  @Override
  protected R save(E entity, String action, Object changes) {
    String blocker = entity.getStatus() == Status.PUBLISHED ? entity.publishBlocker() : null;
    if (blocker != null) {
      throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, "NOT_READY", blocker, null);
    }
    return super.save(entity, action, changes);
  }
}
