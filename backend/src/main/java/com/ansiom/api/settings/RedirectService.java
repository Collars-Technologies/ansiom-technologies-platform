package com.ansiom.api.settings;

import com.ansiom.api.common.Versioned;
import com.ansiom.api.common.crud.CrudService;
import com.ansiom.api.common.crud.CrudTools;
import com.ansiom.api.common.error.ApiException;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

@Service
public class RedirectService
    extends CrudService<Redirect, RedirectService.RedirectRequest, RedirectService.RedirectView> {
  private static final String PATH = "/(?!/)\\S*";
  private static final String PATH_MESSAGE = "Must be a path on this site, such as /machines";

  public record RedirectRequest(
      @NotBlank @Size(max = 500) @Pattern(regexp = PATH, message = PATH_MESSAGE) String fromPath,
      @NotBlank @Size(max = 500) @Pattern(regexp = PATH, message = PATH_MESSAGE) String toPath,
      boolean temporary,
      Long version)
      implements Versioned {}

  public record RedirectView(
      long id, String fromPath, String toPath, boolean temporary, long version) {}

  RedirectService(RedirectRepository redirects, CrudTools tools) {
    super("redirect", redirects, Sort.by("fromPath"), tools);
  }

  @Override
  protected Redirect newEntity() {
    return new Redirect();
  }

  @Override
  protected void apply(Redirect r, RedirectRequest request) {
    if (request.fromPath().equals(request.toPath())) {
      throw ApiException.invalid("toPath", "Must differ from the old path");
    }
    r.setFromPath(request.fromPath());
    r.setToPath(request.toPath());
    r.setHttpStatus(request.temporary() ? 302 : 301);
  }

  @Override
  protected RedirectView toView(Redirect r) {
    return new RedirectView(
        r.getId(), r.getFromPath(), r.getToPath(), r.getHttpStatus() == 302, r.getVersion());
  }
}
