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
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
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
  /** Longer than any page is kept, so no page ever points to a file that is gone. */
  private static final Duration KEEP_REPLACED = Duration.ofHours(2);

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
    Page<MediaAsset> found = media.search(kind, text, newest);
    // Asked once for the whole page: a distant database makes every single question expensive.
    List<Long> ids = found.map(MediaAsset::getId).getContent();
    Map<Long, List<String>> usedIn = usages(ids);
    Map<Long, Long> duplicates = duplicates(ids);
    return PageResponse.of(
        found,
        m -> toView(m, usedIn.getOrDefault(m.getId(), List.of()), duplicates.get(m.getId())));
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
              return refreshed(save(asset, file, "UPDATE"));
            });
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
    return refreshed(toView(asset));
  }

  /** A file that is not used anywhere changes no page. */
  private MediaAdminView refreshed(MediaAdminView file) {
    if (!file.usedIn().isEmpty()) {
      tools.events().publishEvent(new ContentChanged("media"));
    }
    return file;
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
    return usages(List.of(id)).getOrDefault(id, List.of());
  }

  /** Where each file is used. Files that are not used are left out. */
  private Map<Long, List<String>> usages(List<Long> ids) {
    Map<Long, List<String>> found = new HashMap<>();
    if (!ids.isEmpty()) {
      jdbc.sql(
              """
              select x.media_id, 'machine ' || m.slug as place
                from machine_media x join machines m on m.id = x.machine_id
               where x.media_id in (:ids)
              union select cover_media_id, 'blog post ' || slug from blog_posts
               where cover_media_id in (:ids)
              union select media_id, 'banner ' || title_en from banners where media_id in (:ids)
              order by 1, 2\
              """)
          .param("ids", ids)
          .query(row -> {
            found.computeIfAbsent(row.getLong(1), id -> new ArrayList<>()).add(row.getString(2));
          });
    }
    return found;
  }

  /** For each file with identical twins, the id of the oldest one. */
  private Map<Long, Long> duplicates(List<Long> ids) {
    Map<Long, Long> found = new HashMap<>();
    if (!ids.isEmpty()) {
      jdbc.sql(
              """
              select a.id, min(b.id) from media_assets a
                join media_assets b on b.checksum = a.checksum and b.id <> a.id
               where a.id in (:ids) group by a.id\
              """)
          .param("ids", ids)
          .query(row -> {
            found.put(row.getLong(1), row.getLong(2));
          });
    }
    return found;
  }

  private MediaAsset find(long id) {
    return media.findById(id).orElseThrow(() -> ApiException.notFound("media"));
  }

  private MediaAdminView toView(MediaAsset m) {
    List<Long> id = List.of(m.getId());
    return toView(m, usages(m.getId()), duplicates(id).get(m.getId()));
  }

  private static MediaAdminView toView(MediaAsset m, List<String> usedIn, Long duplicate) {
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
        usedIn,
        duplicate,
        m.getCreatedAt(),
        m.getVersion());
  }
}
