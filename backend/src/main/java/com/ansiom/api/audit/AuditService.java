package com.ansiom.api.audit;

import com.ansiom.api.common.PageResponse;
import com.ansiom.api.common.web.CurrentRequest;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Records who changed what. Never pass passwords, tokens or customer contact details. */
@Service
@RequiredArgsConstructor
public class AuditService {
  private final JdbcClient jdbc;
  private final JsonMapper json;

  public record Entry(
      long id,
      Long userId,
      String userName,
      String action,
      String entityType,
      Long entityId,
      JsonNode changes,
      String ipAddress,
      Instant createdAt) {}

  /** Runs in the caller's transaction, so a rolled-back change leaves no entry. */
  public void record(String action, String entityType, Long entityId, Object changes) {
    record(CurrentRequest.userId(), action, entityType, entityId, changes);
  }

  public void record(Long userId, String action, String entityType, Long entityId, Object changes) {
    jdbc.sql(
            """
            insert into audit_logs (user_id, action, entity_type, entity_id, changes, ip_address)
            values (:user, :action, :type, :id, cast(:changes as jsonb), cast(:ip as inet))\
            """)
        .param("user", userId, Types.BIGINT)
        .param("action", action)
        .param("type", entityType)
        .param("id", entityId, Types.BIGINT)
        .param("changes", changes == null ? null : json.writeValueAsString(changes), Types.VARCHAR)
        .param("ip", CurrentRequest.ip(), Types.VARCHAR)
        .update();
  }

  public PageResponse<Entry> list(Pageable page) {
    List<Entry> items =
        jdbc.sql(
                """
                select a.*, host(a.ip_address) as ip, u.full_name
                  from audit_logs a left join users u on u.id = a.user_id
                 order by a.id desc limit :size offset :offset\
                """)
            .param("size", page.getPageSize())
            .param("offset", page.getOffset())
            .query((row, i) -> toEntry(row))
            .list();
    long total = jdbc.sql("select count(*) from audit_logs").query(Long.class).single();
    int pages = (int) Math.ceilDiv(total, page.getPageSize());
    return new PageResponse<>(items, page.getPageNumber(), page.getPageSize(), total, pages);
  }

  private Entry toEntry(ResultSet row) throws SQLException {
    String changes = row.getString("changes");
    return new Entry(
        row.getLong("id"),
        row.getObject("user_id", Long.class),
        row.getString("full_name"),
        row.getString("action"),
        row.getString("entity_type"),
        row.getObject("entity_id", Long.class),
        changes == null ? null : json.readTree(changes),
        row.getString("ip"),
        row.getTimestamp("created_at").toInstant());
  }
}
