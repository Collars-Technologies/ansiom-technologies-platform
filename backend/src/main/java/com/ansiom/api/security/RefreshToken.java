package com.ansiom.api.security;

import com.ansiom.api.user.User;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

/** One use only: each refresh replaces it. All replacements of one sign-in share a family. */
@Getter
@Setter
@Entity
@Table(name = "refresh_tokens")
public class RefreshToken {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  private User user;

  private String tokenHash;
  private UUID familyId;
  private Instant expiresAt;
  private Instant rotatedAt;
  private Instant revokedAt;
  private Instant createdAt = Instant.now();
}
