package com.ansiom.api.user;

import com.ansiom.api.common.Versioned;
import com.ansiom.api.common.crud.CrudService;
import com.ansiom.api.common.crud.CrudTools;
import com.ansiom.api.common.error.ApiException;
import com.ansiom.api.common.web.CurrentRequest;
import com.ansiom.api.security.PasswordResetService;
import com.ansiom.api.security.RefreshTokenRepository;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService extends CrudService<User, UserService.UserRequest, UserService.UserView> {
  private final UserRepository users;
  private final PasswordResetService passwords;
  private final RefreshTokenRepository refreshTokens;

  public record UserRequest(
      @NotBlank @Email @Size(max = 254) String email,
      @NotBlank @Size(max = 120) String fullName,
      @NotNull Role role,
      @NotNull Boolean active,
      Long version)
      implements Versioned {}

  public record UserView(
      long id,
      String email,
      String fullName,
      Role role,
      boolean active,
      boolean passwordSet,
      Instant lockedUntil,
      Instant createdAt,
      long version) {}

  public record Assignee(long id, String fullName) {}

  UserService(
      UserRepository users,
      CrudTools tools,
      PasswordResetService passwords,
      RefreshTokenRepository refreshTokens) {
    super("user", users, Sort.by("fullName", "id"), tools);
    this.users = users;
    this.passwords = passwords;
    this.refreshTokens = refreshTokens;
  }

  /** New people receive an email link to choose their own password. */
  @Override
  @Transactional
  public UserView create(UserRequest request) {
    UserView view = super.create(request);
    passwords.sendInvite(find(view.id()));
    return view;
  }

  /** Accounts are switched off, not erased, because notes and the audit log refer to them. */
  @Override
  @Transactional
  public void delete(long id) {
    User user = find(id);
    setAccess(user, user.getRole(), false);
    save(user, "DEACTIVATE", null);
  }

  @Transactional
  public void sendPasswordLink(long id) {
    passwords.sendInvite(find(id));
    tools.audit().record("SEND_PASSWORD_LINK", type, id, null);
  }

  /** Staff who may work on enquiries. */
  @Transactional(readOnly = true)
  public List<Assignee> assignees() {
    return users
        .findByActiveTrueAndRoleInOrderByFullName(List.of(Role.SUPER_ADMIN, Role.SALES))
        .stream()
        .map(u -> new Assignee(u.getId(), u.getFullName()))
        .toList();
  }

  @Override
  protected User newEntity() {
    return new User();
  }

  @Override
  protected void apply(User user, UserRequest request) {
    user.setEmail(request.email().trim());
    user.setFullName(request.fullName().trim());
    setAccess(user, request.role(), request.active());
  }

  @Override
  protected UserView toView(User u) {
    return new UserView(
        u.getId(),
        u.getEmail(),
        u.getFullName(),
        u.getRole(),
        u.isActive(),
        u.getPasswordHash() != null,
        u.isLocked() ? u.getLockedUntil() : null,
        u.getCreatedAt(),
        u.getVersion());
  }

  private void setAccess(User user, Role role, boolean active) {
    boolean exists = user.getId() != null;
    boolean isAdmin = exists && user.isActive() && user.getRole() == Role.SUPER_ADMIN;
    if (isAdmin && (role != Role.SUPER_ADMIN || !active)) {
      if (Objects.equals(user.getId(), CurrentRequest.userId())) {
        throw ApiException.conflict("OWN_ACCOUNT", "You cannot remove your own admin access");
      }
      if (users.countByActiveTrueAndRole(Role.SUPER_ADMIN) <= 1) {
        throw ApiException.conflict("LAST_ADMIN", "At least one active super admin is required");
      }
    }
    if (exists && user.isActive() && !active) {
      user.cancelAccessTokens();
      refreshTokens.revokeAllForUser(user.getId());
    }
    user.setRole(role);
    user.setActive(active);
  }
}
