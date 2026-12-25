package com.ansiom.api.enquiry;

import com.ansiom.api.audit.AuditService;
import com.ansiom.api.common.Csv;
import com.ansiom.api.common.PhoneNumbers;
import com.ansiom.api.common.error.ApiException;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Downloads the filtered enquiries. Each export is logged, because it copies customer data out. */
@Service
@RequiredArgsConstructor
public class EnquiryExport {
  private static final int MAX_ROWS = 10_000;
  private static final int COLUMN_WIDTH = 22 * 256;
  private static final int PHONE_COLUMN = 3;
  private static final DateTimeFormatter TIME =
      DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(EnquirySubmission.INDIA);
  private static final List<String> HEADER =
      List.of(
          "Reference",
          "Received (IST)",
          "Name",
          "Phone",
          "Email",
          "City",
          "Machine",
          "Material",
          "Message",
          "Status",
          "Assigned to",
          "Source page",
          "UTM source",
          "UTM medium",
          "UTM campaign");

  private final EnquiryRepository enquiries;
  private final AuditService audit;

  public enum Format {
    csv,
    xlsx
  }

  @Transactional
  public byte[] export(EnquiryFilter filter, Format format) {
    Page<Enquiry> found =
        enquiries.findAll(
            filter.toSpecification(),
            PageRequest.of(0, MAX_ROWS, Sort.by("createdAt", "id").descending()));
    if (found.getTotalElements() > MAX_ROWS) {
      throw ApiException.invalid(
          "from", "More than " + MAX_ROWS + " enquiries match. Choose a shorter period.");
    }
    List<List<String>> rows = found.getContent().stream().map(EnquiryExport::cells).toList();
    audit.record("EXPORT", "enquiry", null, Map.of("rows", rows.size(), "format", format));
    return format == Format.csv ? csv(rows) : xlsx(rows);
  }

  private static List<String> cells(Enquiry e) {
    return Arrays.asList(
        e.getReference(),
        TIME.format(e.getCreatedAt()),
        e.getName(),
        PhoneNumbers.display(e.getPhone()),
        e.getEmail(),
        e.getCity(),
        e.getMachineLabel(),
        e.getMaterial(),
        e.getMessage(),
        e.getStatus().name(),
        e.getAssignedTo() == null ? null : e.getAssignedTo().getFullName(),
        e.getSourcePage(),
        e.getUtmSource(),
        e.getUtmMedium(),
        e.getUtmCampaign());
  }

  private static byte[] csv(List<List<String>> rows) {
    Csv csv = new Csv().row(HEADER);
    for (List<String> row : rows) {
      // The phone number is checked by us and must start with +, so it stays as it is.
      List<String> safe = new ArrayList<>(row.stream().map(Csv::safe).toList());
      safe.set(PHONE_COLUMN, row.get(PHONE_COLUMN));
      csv.row(safe);
    }
    return csv.bytes();
  }

  /** Cells are stored as text, which Excel never runs as a formula. */
  private static byte[] xlsx(List<List<String>> rows) {
    try (XSSFWorkbook book = new XSSFWorkbook();
        ByteArrayOutputStream out = new ByteArrayOutputStream()) {
      Sheet sheet = book.createSheet("Enquiries");
      sheet.createFreezePane(0, 1);
      write(sheet.createRow(0), HEADER);
      for (int i = 0; i < rows.size(); i++) {
        write(sheet.createRow(i + 1), rows.get(i));
      }
      for (int i = 0; i < HEADER.size(); i++) {
        sheet.setColumnWidth(i, COLUMN_WIDTH);
      }
      book.write(out);
      return out.toByteArray();
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  private static void write(Row row, List<String> cells) {
    for (int i = 0; i < cells.size(); i++) {
      if (cells.get(i) != null) {
        row.createCell(i).setCellValue(cells.get(i));
      }
    }
  }
}
