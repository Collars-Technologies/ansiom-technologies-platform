package com.ansiom.api.catalogue;

import com.ansiom.api.common.Lang;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/** The lists that make up a machine page. The same shapes are stored and sent by the API. */
public final class MachineParts {
  private MachineParts() {}

  @Embeddable
  public record MachineText(
      @NotBlank @Size(max = 200) String name,
      @Size(max = 200) String tagline,
      @Size(max = 500) String summary,
      @Size(max = 10_000) String description,
      @Size(max = 59) String seoTitle,
      @Size(max = 154) String seoDescription,
      @Column(name = "is_complete") boolean complete) {

    MachineText renamed(String to) {
      String fits = to.length() > 200 ? to.substring(to.length() - 200) : to;
      return new MachineText(
          fits, tagline, summary, description, seoTitle, seoDescription, complete);
    }
  }

  @Embeddable
  public record Spec(
      @Size(max = 80) String specGroup,
      @NotBlank @Size(max = 120) String labelEn,
      @Size(max = 120) String labelHi,
      @NotBlank @Size(max = 1000) String valueEn,
      @Size(max = 1000) String valueHi,
      @Column(name = "is_highlight") boolean highlight,
      // Doubtful values stay in the admin panel and are hidden from visitors.
      boolean needsReview) {

    String label(Lang lang) {
      return lang.pick(labelEn, labelHi);
    }

    String value(Lang lang) {
      return lang.pick(valueEn, valueHi);
    }
  }

  public enum PointKind {
    FEATURE,
    APPLICATION
  }

  @Embeddable
  public record Point(
      @NotNull @Enumerated(EnumType.STRING) PointKind kind,
      @NotBlank @Size(max = 500) String textEn,
      @Size(max = 500) String textHi) {}

  public enum MachinePart {
    SPINDLE,
    BED,
    GANTRY,
    CONTROLLER
  }

  @Embeddable
  public record Hotspot(
      @NotNull @Enumerated(EnumType.STRING) MachinePart part,
      @NotNull @Digits(integer = 4, fraction = 4) @Column(name = "pos_x") BigDecimal posX,
      @NotNull @Digits(integer = 4, fraction = 4) @Column(name = "pos_y") BigDecimal posY,
      @NotNull @Digits(integer = 4, fraction = 4) @Column(name = "pos_z") BigDecimal posZ,
      @NotBlank @Size(max = 120) String titleEn,
      @Size(max = 120) String titleHi,
      @Size(max = 2000) String bodyEn,
      @Size(max = 2000) String bodyHi) {}

  public enum MediaRole {
    HERO,
    GALLERY,
    VIDEO,
    MODEL_3D,
    BROCHURE
  }

  @Embeddable
  public record MediaLink(
      @NotNull Long mediaId, @NotNull @Enumerated(EnumType.STRING) MediaRole role) {}
}
