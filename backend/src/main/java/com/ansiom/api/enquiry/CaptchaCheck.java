package com.ansiom.api.enquiry;

import com.ansiom.api.common.error.ApiException;
import com.ansiom.api.common.web.CurrentRequest;
import com.ansiom.api.common.web.HttpClients;
import com.ansiom.api.config.AppProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** Optional Cloudflare Turnstile check. Off until TURNSTILE_SECRET is set. */
@Slf4j
@Component
class CaptchaCheck {
  private static final String URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

  private final String secret;
  private final RestClient http = HttpClients.create();

  record Result(boolean success) {}

  CaptchaCheck(AppProperties props) {
    secret = props.turnstileSecret();
  }

  void verify(String token) {
    if (secret == null || secret.isBlank()) {
      return;
    }
    if (token == null || token.isBlank()) {
      throw failed();
    }
    MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
    form.add("secret", secret);
    form.add("response", token);
    form.add("remoteip", CurrentRequest.ip());
    Result result;
    try {
      result = http.post().uri(URL).body(form).retrieve().body(Result.class);
    } catch (RestClientException e) {
      // A real customer matters more than a blocked bot, so let it through if Cloudflare is down.
      log.warn("Captcha service unavailable: {}", e.getMessage());
      return;
    }
    if (result == null || !result.success()) {
      throw failed();
    }
  }

  private static ApiException failed() {
    return ApiException.invalid("captchaToken", "Please complete the check and try again");
  }
}
