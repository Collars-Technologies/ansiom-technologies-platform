package com.ansiom.api.common.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpServer;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class HttpClientsTest {

  @Test
  void doesNotOfferHttp2BecauseTheWebsiteWouldDropTheConnection() throws Exception {
    var upgrade = new AtomicReference<>("not called");
    var server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
    server.createContext(
        "/",
        exchange -> {
          upgrade.set(exchange.getRequestHeaders().getFirst("Upgrade"));
          exchange.sendResponseHeaders(204, -1);
          exchange.close();
        });
    server.start();
    try {
      HttpClients.create()
          .post()
          .uri("http://localhost:" + server.getAddress().getPort())
          .body("x")
          .retrieve()
          .toBodilessEntity();
    } finally {
      server.stop(0);
    }
    assertThat(upgrade.get()).isNull();
  }
}
