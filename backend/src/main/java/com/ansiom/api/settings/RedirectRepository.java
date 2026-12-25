package com.ansiom.api.settings;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface RedirectRepository extends JpaRepository<Redirect, Long> {
  @Modifying(flushAutomatically = true, clearAutomatically = false)
  @Query("delete from Redirect r where r.fromPath = :path")
  void deleteByFromPath(String path);

  @Modifying
  @Query("update Redirect r set r.toPath = :newPath where r.toPath = :oldPath")
  void repoint(String oldPath, String newPath);

  /** Sends visitors from an old address to the new one, without building chains or loops. */
  default void move(String oldPath, String newPath) {
    deleteByFromPath(newPath);
    deleteByFromPath(oldPath);
    repoint(oldPath, newPath);
    save(new Redirect(oldPath, newPath));
  }
}
