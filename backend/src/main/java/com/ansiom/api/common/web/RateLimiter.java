package com.ansiom.api.common.web;

import com.ansiom.api.common.error.ApiException;
import com.ansiom.api.config.AppProperties;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import io.github.bucket4j.Bucket;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/** Limits requests per visitor address. Kept in memory, which is enough for a single server. */
@Component
@RequiredArgsConstructor
public class RateLimiter {
  private final AppProperties props;
  private final Cache<String, Bucket> buckets =
      Caffeine.newBuilder().expireAfterAccess(Duration.ofHours(24)).maximumSize(100_000).build();

  public void check(String rule) {
    check(rule, CurrentRequest.ip());
  }

  void check(String rule, String caller) {
    Bucket bucket = buckets.get(rule + '|' + caller, k -> newBucket(props.rateLimits().get(rule)));
    if (!bucket.tryConsume(1)) {
      throw new ApiException(
          HttpStatus.TOO_MANY_REQUESTS,
          "RATE_LIMITED",
          "Too many requests. Please try again later.",
          null);
    }
  }

  private static Bucket newBucket(AppProperties.RateLimit limit) {
    return Bucket.builder()
        .addLimit(b -> b.capacity(limit.requests()).refillGreedy(limit.requests(), limit.period()))
        .build();
  }
}
