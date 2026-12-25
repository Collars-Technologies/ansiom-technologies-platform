package com.ansiom.api;

import com.ansiom.api.media.MediaTransfer;
import java.util.ArrayList;
import java.util.List;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@ConfigurationPropertiesScan
@EnableScheduling
@EnableAsync
public class ApiApplication {
  public static void main(String[] args) {
    List<String> all = new ArrayList<>(List.of(args));
    if (all.stream().anyMatch(a -> a.startsWith("--" + MediaTransfer.OPTION + "="))) {
      // A command for all files. It may run next to the real server, so it takes any free port.
      all.addAll(List.of("--server.port=0", "--server.address=127.0.0.1"));
    }
    SpringApplication.run(ApiApplication.class, all.toArray(String[]::new));
  }
}
