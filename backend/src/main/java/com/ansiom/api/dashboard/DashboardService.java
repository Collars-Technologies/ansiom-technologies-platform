package com.ansiom.api.dashboard;

import com.ansiom.api.common.error.ApiException;
import com.ansiom.api.enquiry.EnquiryStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Numbers for the admin home page. Days follow Indian time; spam and deleted are left out. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardService {
  private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");
  private static final int MAX_DAYS = 366;

  private static final String LIVE =
      """
      with live as (
        select e.*, (e.created_at at time zone 'Asia/Kolkata')::date as day
          from enquiries e where not e.is_spam and e.deleted_at is null)
      """;

  private final JdbcClient jdbc;

  public record Totals(long today, long week, long month, long unassigned, long failedEmails) {}

  public record Count(String label, long count) {}

  public record DayCount(LocalDate day, long count) {}

  public record Recent(
      long id,
      String reference,
      String name,
      String city,
      String machine,
      EnquiryStatus status,
      Instant createdAt) {}

  public record EnquiryDashboard(
      LocalDate from,
      LocalDate to,
      Totals totals,
      List<Count> byStatus,
      List<Count> byMachine,
      List<Count> byCity,
      List<Count> bySource,
      List<DayCount> daily,
      List<Recent> recent) {}

  public record ContentDashboard(
      long machinesPublished,
      long machinesDraft,
      long machinesWithoutHindi,
      long specsToReview,
      long pagesDraft,
      long postsDraft,
      long testimonialsUnverified,
      long mediaWithoutRights) {}

  /** The lists and charts cover the chosen days; today, week and month are always current. */
  public EnquiryDashboard enquiries(LocalDate from, LocalDate to) {
    LocalDate end = to == null ? LocalDate.now(INDIA) : to;
    LocalDate start = from == null ? end.minusDays(29) : from;
    if (start.isAfter(end) || ChronoUnit.DAYS.between(start, end) > MAX_DAYS) {
      throw ApiException.invalid("from", "Choose a period of up to one year");
    }
    return new EnquiryDashboard(
        start,
        end,
        totals(),
        counts("status", start, end),
        counts("coalesce(machine_label, 'Not stated')", start, end),
        counts("coalesce(initcap(city), 'Not stated')", start, end),
        counts("coalesce(lower(utm_source), 'direct or unknown')", start, end),
        daily(start, end),
        recent());
  }

  public ContentDashboard content() {
    return jdbc.sql(
            """
            select (select count(*) from machines where status = 'PUBLISHED') as machines_published,
                   (select count(*) from machines where status = 'DRAFT') as machines_draft,
                   (select count(*) from machines m where m.status = 'PUBLISHED' and not exists (
                      select 1 from machine_translations t where t.machine_id = m.id
                         and t.locale = 'hi' and t.is_complete)) as machines_without_hindi,
                   (select count(*) from machine_specs where needs_review) as specs_to_review,
                   (select count(*) from landing_pages where status = 'DRAFT') as pages_draft,
                   (select count(*) from blog_posts where status = 'DRAFT') as posts_draft,
                   (select count(*) from testimonials where not is_verified)
                     as testimonials_unverified,
                   (select count(*) from media_assets where not rights_confirmed)
                     as media_without_rights\
            """)
        .query(ContentDashboard.class)
        .single();
  }

  private Totals totals() {
    return jdbc.sql(
            LIVE
                + """
                select count(*) filter (where day = t.d) as today,
                       count(*) filter (where day >= date_trunc('week', t.d)) as week,
                       count(*) filter (where day >= date_trunc('month', t.d)) as month,
                       count(*) filter (where assigned_to is null and status = 'NEW') as unassigned,
                       (select count(*) from email_outbox where status = 'FAILED') as failed_emails
                  from (select (now() at time zone 'Asia/Kolkata')::date as d) t
                  left join live on true\
                """)
        .query(Totals.class)
        .single();
  }

  /** {@code label} is one of the fixed SQL expressions above, never user input. */
  private List<Count> counts(String label, LocalDate from, LocalDate to) {
    String sql =
        LIVE
            + "select "
            + label
            + " as label, count(*) as count from live where day between :from and :to"
            + " group by 1 order by 2 desc, 1 limit 10";
    return jdbc.sql(sql).param("from", from).param("to", to).query(Count.class).list();
  }

  private List<DayCount> daily(LocalDate from, LocalDate to) {
    return jdbc.sql(
            LIVE
                + """
                select d::date as day, count(live.id) as count
                  from generate_series(cast(:from as date), cast(:to as date), interval '1 day') d
                  left join live on live.day = d::date
                 group by d order by d\
                """)
        .param("from", from)
        .param("to", to)
        .query(DayCount.class)
        .list();
  }

  private List<Recent> recent() {
    return jdbc.sql(
            LIVE
                + """
                select id, reference, name, city, machine_label, status, created_at
                  from live order by created_at desc, id desc limit 10\
                """)
        .query((row, i) ->
            new Recent(
                row.getLong("id"),
                row.getString("reference"),
                row.getString("name"),
                row.getString("city"),
                row.getString("machine_label"),
                EnquiryStatus.valueOf(row.getString("status")),
                row.getTimestamp("created_at").toInstant()))
        .list();
  }
}
