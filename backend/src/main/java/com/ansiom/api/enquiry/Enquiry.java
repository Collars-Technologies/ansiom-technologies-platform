package com.ansiom.api.enquiry;

import com.ansiom.api.catalogue.Machine;
import com.ansiom.api.common.BaseEntity;
import com.ansiom.api.common.Lang;
import com.ansiom.api.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "enquiries")
public class Enquiry extends BaseEntity {
  private String reference;
  private String name;

  @Column(name = "phone_e164")
  private String phone;

  private String email;
  private String city;

  @ManyToOne(fetch = FetchType.LAZY)
  private Machine machine;

  /** Kept as text too, so the enquiry still makes sense if the machine is renamed. */
  private String machineLabel;

  private String material;
  private String message;

  @Enumerated(EnumType.STRING)
  private Lang locale = Lang.en;

  private String sourcePage;
  private String referrer;
  private String utmSource;
  private String utmMedium;
  private String utmCampaign;
  private String utmTerm;
  private String utmContent;

  @Enumerated(EnumType.STRING)
  private EnquiryStatus status = EnquiryStatus.NEW;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "assigned_to")
  private User assignedTo;

  @Column(name = "is_spam")
  private boolean spam;

  private Instant consentAt;
  private UUID idempotencyKey;
  private Instant deletedAt;
}
