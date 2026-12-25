package com.ansiom.api.security;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {
  /** Locked, so one token cannot be exchanged twice at the same moment. */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<RefreshToken> findByTokenHash(String tokenHash);

  @Modifying
  @Query(
      "update RefreshToken t set t.revokedAt = instant where t.familyId = :family and t.revokedAt is null")
  void revokeFamily(UUID family);

  @Modifying
  @Query(
      "update RefreshToken t set t.revokedAt = instant where t.user.id = :userId and t.revokedAt is null")
  void revokeAllForUser(long userId);

  @Modifying
  @Query("delete from RefreshToken t where t.expiresAt < :before")
  void deleteExpired(Instant before);
}
