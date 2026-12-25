package com.ansiom.api.enquiry;

import com.ansiom.api.audit.AuditService;
import com.ansiom.api.common.Lang;
import com.ansiom.api.common.PageResponse;
import com.ansiom.api.common.PhoneNumbers;
import com.ansiom.api.common.error.ApiException;
import com.ansiom.api.common.web.CurrentRequest;
import com.ansiom.api.user.Role;
import com.ansiom.api.user.User;
import com.ansiom.api.user.UserRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Working with enquiries in the admin panel. */
@Service
@RequiredArgsConstructor
public class EnquiryService {
  private static final String TYPE = "enquiry";
  private static final Sort NEWEST = Sort.by("createdAt", "id").descending();
  private static final Set<String> SORTABLE =
      Set.of("createdAt", "name", "city", "status", "machineLabel");

  private final EnquiryRepository enquiries;
  private final UserRepository users;
  private final JdbcClient jdbc;
  private final AuditService audit;
  private final EmailOutbox outbox;

  public record EnquiryRow(
      long id,
      String reference,
      String name,
      String phone,
      String phoneDisplay,
      String email,
      String city,
      String machine,
      String material,
      EnquiryStatus status,
      Long assignedToId,
      String assignedTo,
      String source,
      boolean spam,
      Instant deletedAt,
      Instant createdAt,
      long version) {}

  public record Note(long id, String author, String body, Instant createdAt) {}

  public record StatusChange(
      EnquiryStatus fromStatus, EnquiryStatus toStatus, String changedBy, Instant createdAt) {}

  public record EnquiryDetail(
      EnquiryRow enquiry,
      String message,
      Lang locale,
      String machineSlug,
      String sourcePage,
      String referrer,
      String utmMedium,
      String utmCampaign,
      String utmTerm,
      String utmContent,
      Instant consentAt,
      List<Note> notes,
      List<StatusChange> history,
      List<EmailOutbox.EmailState> emails) {}

  /** Replaces all three editable fields. A null {@code assignedToId} unassigns. */
  public record EnquiryUpdate(
      @NotNull EnquiryStatus status,
      Long assignedToId,
      @NotNull Boolean spam,
      @NotNull Long version) {}

  public record NoteRequest(@NotBlank @Size(max = 5000) String body) {}

  public enum BulkAction {
    STATUS,
    ASSIGN,
    DELETE,
    RESTORE
  }

  public record BulkRequest(
      @NotEmpty @Size(max = 200) Set<@NotNull Long> ids,
      @NotNull BulkAction action,
      EnquiryStatus status,
      Long assignedToId) {}

  @Transactional(readOnly = true)
  public PageResponse<EnquiryRow> list(EnquiryFilter filter, Pageable page) {
    for (Sort.Order order : page.getSort()) {
      if (!SORTABLE.contains(order.getProperty())) {
        throw ApiException.invalid("sort", "Can sort by: " + String.join(", ", SORTABLE));
      }
    }
    Pageable sorted =
        PageRequest.of(page.getPageNumber(), page.getPageSize(), page.getSort().and(NEWEST));
    return PageResponse.of(
        enquiries.findAll(filter.toSpecification(), sorted), EnquiryService::toRow);
  }

  @Transactional(readOnly = true)
  public EnquiryDetail get(long id) {
    return toDetail(find(id));
  }

  @Transactional
  public EnquiryDetail update(long id, EnquiryUpdate request) {
    Enquiry e = find(id);
    if (!Objects.equals(e.getVersion(), request.version())) {
      throw ApiException.staleVersion();
    }
    setStatus(e, request.status());
    Long current = e.getAssignedTo() == null ? null : e.getAssignedTo().getId();
    if (!Objects.equals(current, request.assignedToId())) {
      e.setAssignedTo(assignee(request.assignedToId()));
    }
    e.setSpam(request.spam());
    enquiries.saveAndFlush(e);
    audit.record("UPDATE", TYPE, id, request);
    return toDetail(e);
  }

  @Transactional
  public Note addNote(long id, NoteRequest request) {
    find(id);
    long noteId =
        jdbc.sql(
                """
                insert into enquiry_notes (enquiry_id, author_id, body)
                values (?, ?, ?) returning id\
                """)
            .params(id, CurrentRequest.userId(), request.body().trim())
            .query(Long.class)
            .single();
    audit.record("ADD_NOTE", TYPE, id, null);
    return notes(id).stream().filter(n -> n.id() == noteId).findFirst().orElseThrow();
  }

  @Transactional
  public EnquiryDetail retryEmail(long id, long emailId) {
    outbox.retry(id, emailId);
    audit.record("RETRY_EMAIL", TYPE, id, null);
    return toDetail(find(id));
  }

  /** All or nothing. Returns how many enquiries were changed. */
  @Transactional
  public int bulk(BulkRequest request) {
    if (request.action() == BulkAction.STATUS && request.status() == null) {
      throw ApiException.invalid("status", "Choose a status");
    }
    List<Enquiry> found = enquiries.findAllById(request.ids());
    if (found.size() != request.ids().size()) {
      throw ApiException.notFound("One of the enquiries");
    }
    User person = request.action() == BulkAction.ASSIGN ? assignee(request.assignedToId()) : null;
    for (Enquiry e : found) {
      switch (request.action()) {
        case STATUS -> setStatus(e, request.status());
        case ASSIGN -> e.setAssignedTo(person);
        case DELETE -> e.setDeletedAt(Instant.now());
        case RESTORE -> e.setDeletedAt(null);
      }
    }
    enquiries.flush();
    audit.record("BULK_" + request.action(), TYPE, null, request);
    return found.size();
  }

  /** Moves it to the trash; {@link #restore} brings it back. */
  @Transactional
  public void delete(long id) {
    find(id).setDeletedAt(Instant.now());
    audit.record("DELETE", TYPE, id, null);
  }

  @Transactional
  public void restore(long id) {
    find(id).setDeletedAt(null);
    audit.record("RESTORE", TYPE, id, null);
  }

  /** For privacy requests: erases the person's data, including notes and queued emails. */
  @Transactional
  public void deletePermanently(long id) {
    Enquiry e = find(id);
    if (e.getDeletedAt() == null) {
      throw ApiException.conflict("NOT_IN_TRASH", "Delete the enquiry first, then erase it");
    }
    enquiries.delete(e);
    audit.record("ERASE", TYPE, id, Map.of("reference", e.getReference()));
  }

  private Enquiry find(long id) {
    return enquiries.findById(id).orElseThrow(() -> ApiException.notFound("enquiry"));
  }

  private User assignee(Long userId) {
    return userId == null
        ? null
        : users
            .findById(userId)
            .filter(u -> u.isActive() && u.getRole() != Role.CONTENT)
            .orElseThrow(
                () -> ApiException.invalid("assignedToId", "Choose an active sales person"));
  }

  private void setStatus(Enquiry e, EnquiryStatus status) {
    if (e.getStatus() != status) {
      jdbc.sql(
              """
              insert into enquiry_status_history (enquiry_id, changed_by, from_status, to_status)
              values (?, ?, ?, ?)\
              """)
          .params(e.getId(), CurrentRequest.userId(), e.getStatus().name(), status.name())
          .update();
      e.setStatus(status);
    }
  }

  private List<Note> notes(long id) {
    return jdbc.sql(
            """
            select n.id, u.full_name as author, n.body, n.created_at
              from enquiry_notes n join users u on u.id = n.author_id
             where n.enquiry_id = ? order by n.id desc\
            """)
        .param(id)
        .query((row, i) ->
            new Note(
                row.getLong("id"),
                row.getString("author"),
                row.getString("body"),
                row.getTimestamp("created_at").toInstant()))
        .list();
  }

  private List<StatusChange> history(long id) {
    return jdbc.sql(
            """
            select h.from_status, h.to_status, u.full_name, h.created_at
              from enquiry_status_history h left join users u on u.id = h.changed_by
             where h.enquiry_id = ? order by h.id desc\
            """)
        .param(id)
        .query((row, i) ->
            new StatusChange(
                EnquiryStatus.valueOf(row.getString("from_status")),
                EnquiryStatus.valueOf(row.getString("to_status")),
                row.getString("full_name"),
                row.getTimestamp("created_at").toInstant()))
        .list();
  }

  static EnquiryRow toRow(Enquiry e) {
    User person = e.getAssignedTo();
    return new EnquiryRow(
        e.getId(),
        e.getReference(),
        e.getName(),
        e.getPhone(),
        PhoneNumbers.display(e.getPhone()),
        e.getEmail(),
        e.getCity(),
        e.getMachineLabel(),
        e.getMaterial(),
        e.getStatus(),
        person == null ? null : person.getId(),
        person == null ? null : person.getFullName(),
        e.getUtmSource(),
        e.isSpam(),
        e.getDeletedAt(),
        e.getCreatedAt(),
        e.getVersion());
  }

  private EnquiryDetail toDetail(Enquiry e) {
    return new EnquiryDetail(
        toRow(e),
        e.getMessage(),
        e.getLocale(),
        e.getMachine() == null ? null : e.getMachine().getSlug(),
        e.getSourcePage(),
        e.getReferrer(),
        e.getUtmMedium(),
        e.getUtmCampaign(),
        e.getUtmTerm(),
        e.getUtmContent(),
        e.getConsentAt(),
        notes(e.getId()),
        history(e.getId()),
        outbox.of(e.getId()));
  }
}
