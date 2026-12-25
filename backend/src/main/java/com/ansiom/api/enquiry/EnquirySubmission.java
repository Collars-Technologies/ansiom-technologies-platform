package com.ansiom.api.enquiry;

import com.ansiom.api.catalogue.Machine;
import com.ansiom.api.catalogue.MachineRepository;
import com.ansiom.api.common.Lang;
import com.ansiom.api.common.PhoneNumbers;
import com.ansiom.api.common.Status;
import com.ansiom.api.common.web.RateLimiter;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.Year;
import java.time.ZoneId;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/** Takes an enquiry from the website. */
@Service
@RequiredArgsConstructor
public class EnquirySubmission {
  static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");

  private final EnquiryRepository enquiries;
  private final MachineRepository machines;
  private final EmailOutbox outbox;
  private final RateLimiter limiter;
  private final CaptchaCheck captcha;
  private final JdbcClient jdbc;
  private final TransactionTemplate transaction;

  /**
   * {@code machine} is a machine's slug, or free text. {@code website} is a trap: people never see
   * that field, so only bots fill it in.
   */
  public record EnquiryRequest(
      @NotBlank @Size(max = 120) String name,
      @NotBlank @Size(max = 30) String phone,
      @Email @Size(max = 254) String email,
      @Size(max = 120) String city,
      @Size(max = 200) String machine,
      @Size(max = 120) String material,
      @Size(max = 5000) String message,
      Lang locale,
      @Size(max = 500) String sourcePage,
      @Size(max = 500) String referrer,
      @Size(max = 120) String utmSource,
      @Size(max = 120) String utmMedium,
      @Size(max = 120) String utmCampaign,
      @Size(max = 120) String utmTerm,
      @Size(max = 120) String utmContent,
      @AssertTrue(message = "Please agree to be contacted") boolean consent,
      @Size(max = 500) String website,
      @Size(max = 4000) String captchaToken) {}

  public record Receipt(String reference) {}

  /** {@code key} is chosen by the browser, so a retry on a slow network is not stored twice. */
  public Receipt submit(EnquiryRequest request, UUID key) {
    Optional<Receipt> earlier = findByKey(key);
    if (earlier.isPresent()) {
      return earlier.get();
    }
    String phone = PhoneNumbers.normalise(request.phone(), "phone");
    limiter.check("enquiry");
    limiter.check("enquiry-daily");
    boolean spam = clean(request.website()) != null;
    if (!spam) {
      captcha.verify(request.captchaToken());
    }
    try {
      return transaction.execute(status -> store(request, phone, key, spam));
    } catch (DataIntegrityViolationException e) {
      // The same submission arrived twice at the same moment; the first one won.
      return findByKey(key).orElseThrow(() -> e);
    }
  }

  private Optional<Receipt> findByKey(UUID key) {
    return key == null
        ? Optional.empty()
        : enquiries.findByIdempotencyKey(key).map(e -> new Receipt(e.getReference()));
  }

  private Receipt store(EnquiryRequest r, String phone, UUID key, boolean spam) {
    Machine machine =
        clean(r.machine()) == null
            ? null
            : machines
                .findBySlugAndStatusAndCategoryDivisionStatus(
                    r.machine().trim(), Status.PUBLISHED, Status.PUBLISHED)
                .orElse(null);
    Enquiry e = new Enquiry();
    e.setReference(nextReference());
    e.setName(r.name().trim());
    e.setPhone(phone);
    e.setEmail(clean(r.email()));
    e.setCity(clean(r.city()));
    e.setMachine(machine);
    e.setMachineLabel(
        machine == null ? clean(r.machine()) : machine.getTranslations().get(Lang.en).name());
    e.setMaterial(clean(r.material()));
    e.setMessage(clean(r.message()));
    e.setLocale(r.locale() == null ? Lang.en : r.locale());
    e.setSourcePage(clean(r.sourcePage()));
    e.setReferrer(clean(r.referrer()));
    e.setUtmSource(clean(r.utmSource()));
    e.setUtmMedium(clean(r.utmMedium()));
    e.setUtmCampaign(clean(r.utmCampaign()));
    e.setUtmTerm(clean(r.utmTerm()));
    e.setUtmContent(clean(r.utmContent()));
    e.setSpam(spam);
    e.setConsentAt(Instant.now());
    e.setIdempotencyKey(key);
    enquiries.saveAndFlush(e);
    if (!spam) {
      outbox.add(e);
    }
    return new Receipt(e.getReference());
  }

  private String nextReference() {
    long number = jdbc.sql("select nextval('enquiry_reference_seq')").query(Long.class).single();
    return "AT-%d-%05d".formatted(Year.now(INDIA).getValue(), number);
  }

  /** PostgreSQL cannot store the NUL character, so it is dropped. */
  private static String clean(String text) {
    String t = text == null ? "" : text.replace("\0", "").trim();
    return t.isEmpty() ? null : t;
  }
}
