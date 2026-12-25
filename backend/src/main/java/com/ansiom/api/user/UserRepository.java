package com.ansiom.api.user;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface UserRepository extends JpaRepository<User, Long> {
  Optional<User> findByEmailIgnoreCase(String email);

  List<User> findByActiveTrueAndRoleInOrderByFullName(List<Role> roles);

  long countByActiveTrueAndRole(Role role);

  /** One atomic statement, so parallel guesses cannot slip past the limit of five. */
  @Modifying
  @Query(
      nativeQuery = true,
      value =
          """
          update users
             set locked_until  = case when failed_logins >= 4
                                      then now() + interval '15 minutes' else locked_until end,
                 failed_logins = case when failed_logins >= 4 then 0 else failed_logins + 1 end
           where id = :id\
          """)
  void recordFailedLogin(long id);

  /** Also one statement: two sign-ins at the same moment must not get in each other's way. */
  @Modifying
  @Query(
      nativeQuery = true,
      value = "update users set failed_logins = 0, locked_until = null where id = :id")
  void forgetFailedLogins(long id);
}
