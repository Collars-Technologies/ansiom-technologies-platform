package com.ansiom.api.common.crud;

import com.ansiom.api.common.web.HttpClients;
import com.ansiom.api.config.AppProperties;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** Tells the website to rebuild its pages once an edit is safely saved. */
@Slf4j
@Component
class SiteRefresher {
  private final AppProperties.Revalidate settings;
  private final RestClient http = HttpClients.create();

  SiteRefresher(AppProperties props) {
    settings = props.revalidate();
  }

  @Async
  @TransactionalEventListener
  public void refresh(ContentChanged change) {
    // The website shows nothing about staff accounts.
    if (settings.url().isBlank() || change.type().equals("user")) {
      return;
    }
    try {
      http.post()
          .uri(settings.url())
          .header("X-Revalidate-Secret", settings.secret())
          .body(Map.of("tag", change.type()))
          .retrieve()
          .toBodilessEntity();
    } catch (RestClientException e) {
      // Pages also refresh on a timer, so a missed call only delays the update.
      log.warn("Website refresh failed for {}: {}", change.type(), e.getMessage());
    }
  }
}
