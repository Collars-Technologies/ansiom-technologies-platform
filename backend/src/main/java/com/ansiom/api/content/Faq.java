package com.ansiom.api.content;

import com.ansiom.api.catalogue.Machine;
import com.ansiom.api.common.BaseEntity;
import com.ansiom.api.common.Sortable;
import com.ansiom.api.common.Status;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

/** Belongs to a machine, to a landing page, or to neither (the general FAQ page). */
@Getter
@Setter
@Entity
@Table(name = "faqs")
public class Faq extends BaseEntity implements Sortable {
  @ManyToOne(fetch = FetchType.LAZY)
  private Machine machine;

  @ManyToOne(fetch = FetchType.LAZY)
  private LandingPage landingPage;

  private String questionEn;
  private String questionHi;
  private String answerEn;
  private String answerHi;
  private int sortOrder;

  @Enumerated(EnumType.STRING)
  private Status status = Status.DRAFT;
}
