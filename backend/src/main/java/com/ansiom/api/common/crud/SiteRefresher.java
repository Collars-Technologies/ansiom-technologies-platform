package com.ansiom.api.common.crud;

import com.ansiom.api.common.error.ApiException;
import com.ansiom.api.common.web.HttpClients;
import com.ansiom.api.config.AppProperties;
import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/**
 * Tells the website which pages are old, once an edit is safely saved. Edits that follow each other
 * closely share one call, and a failed call is tried again. Pages also refresh every hour, so even
 * a website that cannot be reached catches up.
 *
 * <p>Everything is cleared twice. A page that the website began to draw just before the first call
 * is stored just after it, with the old content. The second call, once the edits have stopped for
 * some seconds, removes such pages. The free plan of Cloudflare allows few of these calls in a row.
 */
@Slf4j
@Component
public class SiteRefresher {
  private static final Duration COLLECT = Duration.ofMillis(300);
  private static final Duration SETTLE = Duration.ofSeconds(4);
  private static final List<Duration> RETRIES =
      List.of(Duration.ofSeconds(1), Duration.ofSeconds(5), Duration.ofSeconds(30));

  /**
   * Cloudflare empties the stored pages one after the other: 5 to 15 seconds when an edit shows on
   * all of them. Giving up earlier breaks that off, and the next try starts from the beginning.
   */
  private static final Duration CLEARING = Duration.ofSeconds(60);

  private static final Pattern ADDRESS = Pattern.compile("<loc>([^<]+)</loc>");

  private final AppProperties.Revalidate settings;
  private final String site;
  private final TaskScheduler timer;
  private final RestClient http = HttpClients.create();
  private final RestClient patient = HttpClients.create(CLEARING);

  private Batch next = new Batch();
  private Batch settling = new Batch();

  /** Goes up with every change, so that an older round of drawing stops. */
  private final AtomicInteger round = new AtomicInteger();

  SiteRefresher(AppProperties props, TaskScheduler timer) {
    settings = props.revalidate();
    // The same website that is told about the change.
    site = settings.url().replaceFirst("(?<=[^:/])/.*", "");
    this.timer = timer;
  }

  @TransactionalEventListener
  public void collect(ContentChanged change) {
    // The website shows nothing about staff accounts.
    if (settings.url().isBlank() || change.tags().equals(Set.of("user"))) {
      return;
    }
    round.incrementAndGet();
    synchronized (this) {
      if (next.isEmpty()) {
        timer.schedule(this::sendCollected, Instant.now().plus(COLLECT));
      }
      next.add(change);
    }
  }

  /** For the "try again" button: answers only when the website has confirmed. */
  public void refreshNow(String type) {
    try {
      if (!settings.url().isBlank()) {
        ContentChanged change = new ContentChanged(type);
        clear(change.tags());
        settle(change);
        return;
      }
    } catch (RestClientException e) {
      log.warn("Website refresh failed for {}: {}", type, reason(e));
    }
    throw new ApiException(
        HttpStatus.BAD_GATEWAY, "WEBSITE_UNREACHABLE", "The website did not answer", null);
  }

  private void sendCollected() {
    ContentChanged all;
    synchronized (this) {
      all = next.whole();
      next = new Batch();
    }
    send(all, 0, () -> settle(all));
  }

  /** Clears once more when no other edit follows, and then draws the pages. */
  private synchronized void settle(ContentChanged change) {
    settling.add(change);
    Batch mine = settling;
    int size = mine.parts.size();
    timer.schedule(
        () -> {
          int started;
          synchronized (this) {
            if (settling != mine || mine.parts.size() != size) {
              return;
            }
            settling = new Batch();
            started = round.incrementAndGet();
          }
          ContentChanged all = mine.whole();
          send(all, 0, () -> draw(all, started));
        },
        Instant.now().plus(SETTLE));
  }

  private void send(ContentChanged change, int attempt, Runnable afterwards) {
    try {
      clear(change.tags());
    } catch (RestClientException e) {
      log.warn("Website refresh {} failed for {}: {}", attempt + 1, change.tags(), reason(e));
      if (attempt < RETRIES.size()) {
        Instant again = Instant.now().plus(RETRIES.get(attempt));
        timer.schedule(() -> send(change, attempt + 1, afterwards), again);
      }
      return;
    }
    log.info("Website refreshed: {}", change.tags());
    afterwards.run();
  }

  private void clear(Set<String> old) {
    patient
        .post()
        .uri(settings.url())
        .header("X-Revalidate-Secret", settings.secret())
        .body(Map.of("tags", old))
        .retrieve()
        .toBodilessEntity();
  }

  /**
   * Asks for the changed pages now, while this server and the database are awake. A visitor who
   * comes later would have to wait for both. Pages that did not change are answered from the cache.
   */
  private void draw(ContentChanged change, int mine) {
    Set<String> paths = new LinkedHashSet<>();
    for (String path : change.pages()) {
      paths.add(path);
      paths.add("/hi" + (path.equals("/") ? "" : path));
    }
    paths.forEach(path -> visit(path, mine));
    if (!change.widely()) {
      return;
    }
    String map = visit("/sitemap.xml", mine);
    Matcher found = ADDRESS.matcher(map == null ? "" : map);
    while (found.find()) {
      String path = URI.create(found.group(1)).getPath();
      if (paths.add(path.isEmpty() ? "/" : path)) {
        visit(path, mine);
      }
    }
  }

  private String visit(String path, int mine) {
    if (mine != round.get()) {
      return null;
    }
    try {
      return http.get().uri(URI.create(site + path)).retrieve().body(String.class);
    } catch (RestClientException e) {
      // A removed page answers 404. Any other trouble only makes the first visit slower.
      log.debug("Not drawn: {}", path);
      return null;
    }
  }

  /** Changes that are sent together. */
  private static final class Batch {
    private final List<ContentChanged> parts = new ArrayList<>();

    boolean isEmpty() {
      return parts.isEmpty();
    }

    void add(ContentChanged change) {
      parts.add(change);
    }

    ContentChanged whole() {
      Set<String> tags = new LinkedHashSet<>();
      Set<String> pages = new LinkedHashSet<>();
      parts.forEach(part -> {
        tags.addAll(part.tags());
        pages.addAll(part.pages());
      });
      return new ContentChanged(
          tags, List.copyOf(pages), parts.stream().anyMatch(ContentChanged::widely));
    }
  }

  /** Never the message itself: it can hold a whole answer of the website. */
  private static String reason(RestClientException e) {
    return e instanceof RestClientResponseException answer
        ? "answer " + answer.getStatusCode().value()
        : e.getClass().getSimpleName();
  }
}
