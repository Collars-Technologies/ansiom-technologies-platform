package com.ansiom.api;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;

/** Stands in for the public website and writes down what the API asks of it. */
public final class FakeWebsite {
  public static final String SECRET = "test-secret";
  private final HttpServer server;

  /** Bodies of the accepted refresh calls. */
  public final List<String> refreshed = new CopyOnWriteArrayList<>();

  public final List<String> drawn = new CopyOnWriteArrayList<>();

  /** How many of the next refresh calls are answered with an error. */
  public final AtomicInteger failures = new AtomicInteger();

  /** How long the next answer takes, in milliseconds. */
  public final AtomicInteger nextTakes = new AtomicInteger();

  /** How long every drawn page takes, in milliseconds. */
  public final AtomicInteger drawingTakes = new AtomicInteger();

  FakeWebsite() {
    try {
      server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
    server.createContext(
        "/",
        exchange -> {
          String body =
              new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
          pause(nextTakes.getAndSet(0));
          int status = 200;
          String answer = "";
          if (!exchange.getRequestMethod().equals("POST")) {
            drawn.add(exchange.getRequestURI().getPath());
            pause(drawingTakes.get());
            answer = "<url><loc>https://a.test/from-the-map</loc></url>";
          } else if (!SECRET.equals(exchange.getRequestHeaders().getFirst("X-Revalidate-Secret"))) {
            status = 401;
          } else if (failures.getAndUpdate(n -> Math.max(0, n - 1)) > 0) {
            status = 503;
          } else {
            refreshed.add(body);
          }
          byte[] bytes = answer.getBytes(StandardCharsets.UTF_8);
          exchange.sendResponseHeaders(status, bytes.length == 0 ? -1 : bytes.length);
          exchange.getResponseBody().write(bytes);
          exchange.close();
        });
    server.start();
  }

  String address() {
    return "http://127.0.0.1:" + server.getAddress().getPort();
  }

  public void forget() {
    refreshed.clear();
    drawn.clear();
    failures.set(0);
    nextTakes.set(0);
    drawingTakes.set(0);
  }

  private static void pause(int millis) {
    try {
      Thread.sleep(millis);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }
  }
}
