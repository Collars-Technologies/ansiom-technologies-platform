package com.ansiom.api.common.web;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/** Who is calling, and from where. */
public final class CurrentRequest {
  private CurrentRequest() {}

  /** Id of the signed-in staff member, or null for visitors and background jobs. */
  public static Long userId() {
    Authentication auth = SecurityContextHolder.getContext().getAuthentication();
    return auth instanceof JwtAuthenticationToken token ? Long.valueOf(token.getName()) : null;
  }

  public static String ip() {
    return RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes a
        ? a.getRequest().getRemoteAddr()
        : null;
  }
}
