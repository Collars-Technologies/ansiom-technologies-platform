package com.ansiom.api.common.web;

import java.net.http.HttpClient;
import java.time.Duration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/** Outgoing HTTP with timeouts, so a slow third party cannot hold our requests open. */
public final class HttpClients {
  private HttpClients() {}

  public static RestClient create() {
    return create(Duration.ofSeconds(10));
  }

  /** For work that nobody waits for and that may take the other side longer. */
  public static RestClient create(Duration patience) {
    // The default offers HTTP/2 in an "Upgrade" header. Our website (Node) then drops the
    // connection.
    HttpClient client =
        HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(5))
            .build();
    var factory = new JdkClientHttpRequestFactory(client);
    factory.setReadTimeout(patience);
    return RestClient.builder().requestFactory(factory).build();
  }
}
