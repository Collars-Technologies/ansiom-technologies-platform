package com.ansiom.api.content;

import com.ansiom.api.catalogue.Machine;
import com.ansiom.api.common.BaseEntity;
import com.ansiom.api.common.Sortable;
import com.ansiom.api.common.Status;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "testimonials")
public class Testimonial extends BaseEntity implements Sortable {
  @ManyToOne(fetch = FetchType.LAZY)
  private Machine machine;

  private String customerName;
  private String business;
  private String city;
  private String quoteEn;
  private String quoteHi;

  /** Someone confirmed the customer is real and agreed. Required before publishing. */
  @Column(name = "is_verified")
  private boolean verified;

  private String permissionNote;
  private int sortOrder;

  @Enumerated(EnumType.STRING)
  private Status status = Status.DRAFT;
}
