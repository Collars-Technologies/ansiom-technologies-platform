package com.ansiom.api.user;

import com.ansiom.api.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "users")
public class User extends BaseEntity {
  private String email;

  /** Null until an invited person chooses a password. */
  private String passwordHash;

  private String fullName;

  @Enumerated(EnumType.STRING)
  private Role role;

  @Column(name = "is_active")
  private boolean active = true;

  private int failedLogins;
  private Instant lockedUntil;

  /** Raised to cancel every access token already issued to this person. */
  private int tokenVersion;

  public void cancelAccessTokens() {
    tokenVersion++;
  }

  public boolean isLocked() {
    return lockedUntil != null && lockedUntil.isAfter(Instant.now());
  }
}
