package com.ansiom.api.common.crud;

import com.ansiom.api.common.Status;
import com.ansiom.api.common.error.ApiException;
import java.util.Map;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

/** Adds draft, publish and archive for things with their own public page. */
public abstract class PublishService<E extends PublishableEntity, Q extends Addressed, R>
    extends CrudService<E, Q, R> {

  protected PublishService(
      String type, JpaRepository<E, Long> repository, Sort order, CrudTools tools) {
    super(type, repository, order, tools);
  }

  @Override
  protected String livePath(E entity) {
    return entity.getStatus() == Status.PUBLISHED ? entity.path() : null;
  }

  @Override
  protected E find(long id) {
    E entity = super.find(id);
    if (entity.getOutlineBefore() == null) {
      entity.setOutlineBefore(entity.outline());
    }
    return entity;
  }

  /** The refresh for a change that only the own page and the cards of this record show. */
  protected abstract ContentChanged ownChange(E entity);

  @Override
  protected ContentChanged visibleChange(E saved) {
    String before = saved.getOutlineBefore();
    boolean wasOnline = before != null && before.startsWith(Status.PUBLISHED.name());
    if (!wasOnline && saved.getStatus() != Status.PUBLISHED) {
      return null;
    }
    return saved.outline().equals(before) ? ownChange(saved) : new ContentChanged(type);
  }

  /** The address is kept: links, search results and printed codes depend on it. */
  @Override
  @Transactional
  public R update(long id, Q request) {
    E entity = findForUpdate(id, request.version());
    if (entity.everPublic() && !entity.getSlug().equals(request.slug())) {
      throw ApiException.invalid("slug", "The web address has its own action: Change web address");
    }
    return super.update(id, request);
  }

  /** The only way to a new address. Visitors of the old one are sent on for good. */
  @Transactional
  public R changeAddress(long id, Long version, String slug) {
    E entity = findForUpdate(id, version);
    String from = entity.path();
    entity.setSlug(slug);
    String to = entity.path();
    R view = save(entity, "ADDRESS", Map.of("from", from, "to", to));
    if (entity.everPublic() && !from.equals(to)) {
      tools.redirects().move(from, to);
      tools.events().publishEvent(new ContentChanged("redirect"));
    }
    return view;
  }

  @Transactional
  public R publish(long id) {
    E entity = find(id);
    entity.setStatus(Status.PUBLISHED);
    entity.onPublish();
    if (tools.redirects().deleteByFromPath(entity.path()) > 0) {
      tools.events().publishEvent(new ContentChanged("redirect"));
    }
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
