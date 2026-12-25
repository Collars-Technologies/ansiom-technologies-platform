package com.ansiom.api.user;

import com.ansiom.api.common.crud.CrudController;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/users")
class UserController extends CrudController<UserService.UserRequest, UserService.UserView> {
  private final UserService users;

  UserController(UserService users) {
    super(users);
    this.users = users;
  }

  @PostMapping("/{id:\\d+}/reset-password")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void resetPassword(@PathVariable long id) {
    users.sendPasswordLink(id);
  }
}
