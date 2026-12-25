package com.ansiom.api.settings;

import com.ansiom.api.common.crud.CrudController;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/redirects")
class RedirectController
    extends CrudController<RedirectService.RedirectRequest, RedirectService.RedirectView> {
  RedirectController(RedirectService service) {
    super(service);
  }
}
