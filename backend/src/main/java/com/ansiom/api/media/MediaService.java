package com.ansiom.api.media;

import com.ansiom.api.common.PageResponse;
import com.ansiom.api.common.crud.ContentChanged;
import com.ansiom.api.common.crud.CrudTools;
import com.ansiom.api.common.error.ApiException;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.io.InputStream;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@RequiredArgsConstructor
public class MediaService {
  private static final ContentChanged CHANGED = new ContentChanged("media");
  private static final Duration KEEP_REPLACED = Duration.ofMinutes(10);

  private final MediaRepository media;
  private final MediaFiles files;
  private final JdbcClient jdbc;
  private final CrudTools tools;
  private final TransactionTemplate transaction;
  private final TaskScheduler timer;

  public record MediaUpdateRequest(
      @Size(max = 300) String altEn,
      @Size(max = 300) String altHi,
      boolean rightsConfirmed,
      boolean illustrative,
      @NotNull Long version) {}

  /** What the audit log keeps about an upload. */
  private record UploadNote(String key, long bytes, boolean rightsConfirmed) {}

  /** {@code duplicateOf} is the id of another file with identical content, if there is one. */
  public record MediaAdminView(
      long id,
      MediaKind kind,
      String url,
      Integer width,
      Integer height,
      long bytes,
      String altEn,
      String altHi,
      boolean rightsConfirmed,
      boolean illustrative,
      List<String> usedIn,
      Long duplicateOf,
      Instant createdAt,
      long version) {}

  @Transactional(readOnly = true)
  public PageResponse<MediaAdminView> list(MediaKind kind, String q, Pageable page) {
    Pageable newest =
        PageRequest.of(page.getPageNumber(), page.getPageSize(), Sort.by("id").descending());
    String text = "%" + q.strip().toLowerCase(Locale.ROOT) + "%";
    return PageResponse.of(media.search(kind, text, newest), this::toView);
  }

  @Transactional(readOnly = true)
  public MediaKind kindOf(long id) {
    return find(id).getKind();
  }

  /** The file is stored before the record, so a record never points to a missing file. */
  public MediaAdminView upload(
      MediaKind kind, String name, boolean rightsConfirmed, InputStream content) {
    MediaFiles.Stored file = files.store(kind, name, content);
    return orRemove(
        file,
        () -> {
          MediaAsset asset = new MediaAsset();
          asset.setKind(kind);
          asset.setRightsConfirmed(rightsConfirmed);
          return save(asset, file, "CREATE");
        });
  }

  public MediaAdminView replace(
      long id, String name, boolean rightsConfirmed, InputStream content) {
    MediaFiles.Stored file = files.store(kindOf(id), name, content);
    String[] oldKey = new String[1];
    MediaAdminView view =
        orRemove(
            file,
            () -> {
              MediaAsset asset = find(id);
              oldKey[0] = asset.getStorageKey();
              asset.setRightsConfirmed(rightsConfirmed);
              asset.setIllustrative(false);
              tools.events().publishEvent(CHANGED);
              return save(asset, file, "UPDATE");
            });
    // Pages that are open right now still show the old file.
    timer.schedule(() -> files.remove(oldKey[0]), Instant.now().plus(KEEP_REPLACED));
    return view;
  }

  private MediaAdminView save(MediaAsset asset, MediaFiles.Stored file, String action) {
    asset.setStorageKey(file.key());
    asset.setBytes(file.bytes());
    asset.setWidth(file.width());
    asset.setHeight(file.height());
    asset.setChecksum(file.checksum());
    media.saveAndFlush(asset);
    UploadNote note = new UploadNote(file.key(), file.bytes(), asset.isRightsConfirmed());
    tools.audit().record(action, "media", asset.getId(), note);
    return toView(asset);
  }

  private MediaAdminView orRemove(MediaFiles.Stored file, Supplier<MediaAdminView> work) {
    try {
      return transaction.execute(status -> work.get());
    } catch (RuntimeException e) {
      files.remove(file.key());
      throw e;
    }
  }

  @Transactional
  public MediaAdminView update(long id, MediaUpdateRequest request) {
    MediaAsset asset = find(id);
    if (!Objects.equals(asset.getVersion(), request.version())) {
      throw ApiException.staleVersion();
    }
    asset.setAltEn(request.altEn());
    asset.setAltHi(request.altHi());
    asset.setRightsConfirmed(request.rightsConfirmed());
    asset.setIllustrative(request.illustrative());
    media.saveAndFlush(asset);
    tools.audit().record("UPDATE", "media", id, request);
    tools.events().publishEvent(CHANGED);
    return toView(asset);
  }

  /** The file goes only after the record is gone for good. */
  public void delete(long id) {
    String key =
        transaction.execute(status -> {
          MediaAsset asset = find(id);
          List<String> usedIn = usages(id);
          if (!usedIn.isEmpty()) {
            throw ApiException.conflict("IN_USE", "Still used in: " + String.join(", ", usedIn));
          }
          media.delete(asset);
          media.flush();
          tools.audit().record("DELETE", "media", id, asset.getStorageKey());
          return asset.getStorageKey();
        });
    files.remove(key);
  }

  private List<String> usages(long id) {
    return jdbc.sql(
            """
            select 'machine ' || m.slug from machine_media x join machines m on m.id = x.machine_id
             where x.media_id = :id
            union select 'blog post ' || slug from blog_posts where cover_media_id = :id
            union select 'banner ' || title_en from banners where media_id = :id\
            """)
        .param("id", id)
        .query(String.class)
        .list();
  }

  private MediaAsset find(long id) {
    return media.findById(id).orElseThrow(() -> ApiException.notFound("media"));
  }

  private MediaAdminView toView(MediaAsset m) {
    Long duplicate =
        m.getChecksum() == null
            ? null
            : media
                .findFirstByChecksumAndIdNot(m.getChecksum(), m.getId())
                .map(MediaAsset::getId)
                .orElse(null);
    return new MediaAdminView(
        m.getId(),
        m.getKind(),
        m.getUrl(),
        m.getWidth(),
        m.getHeight(),
        m.getBytes(),
        m.getAltEn(),
        m.getAltHi(),
        m.isRightsConfirmed(),
        m.isIllustrative(),
        usages(m.getId()),
        duplicate,
        m.getCreatedAt(),
        m.getVersion());
  }
}
