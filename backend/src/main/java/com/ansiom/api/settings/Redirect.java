package com.ansiom.api.settings;

import com.ansiom.api.common.BaseEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "redirects")
public class Redirect extends BaseEntity {
  private String fromPath;
  private String toPath;
  private int httpStatus = 301;

  public Redirect(String fromPath, String toPath) {
    this.fromPath = fromPath;
    this.toPath = toPath;
  }
}
