package com.ansiom.api.settings;

import com.ansiom.api.common.Patterns;
import com.ansiom.api.common.PhoneNumbers;
import com.ansiom.api.common.crud.ContentChanged;
import com.ansiom.api.common.crud.CrudTools;
import com.ansiom.api.common.error.ApiException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Contact details and other site-wide values. Keys are fixed; only their values can be edited. */
@Service
@RequiredArgsConstructor
public class SettingsService {
  private static final Set<String> PHONES = Set.of("phone", "whatsapp");
  private static final Set<String> EMAILS = Set.of("email", "sales_inbox");
  private static final int MAX_LENGTH = 1000;

  private final JdbcClient jdbc;
  private final CrudTools tools;

  @Transactional(readOnly = true)
  public Map<String, String> all(boolean publicOnly) {
    Map<String, String> result = new LinkedHashMap<>();
    jdbc.sql("select key, value from site_settings where is_public or not :publicOnly order by key")
        .param("publicOnly", publicOnly)
        .query((row, i) -> result.put(row.getString("key"), row.getString("value")))
        .list();
    return result;
  }

  public String get(String key) {
    return jdbc.sql("select value from site_settings where key = :key")
        .param("key", key)
        .query(String.class)
        .single();
  }

  @Transactional
  public Map<String, String> save(Map<String, String> values) {
    values.forEach((key, value) -> {
      int rows =
          jdbc.sql("update site_settings set value = :value, updated_at = now() where key = :key")
              .param("value", check(key, value == null ? "" : value.trim()))
              .param("key", key)
              .update();
      if (rows == 0) {
        throw ApiException.invalid(key, "Unknown setting");
      }
    });
    tools.audit().record("UPDATE", "settings", null, values);
    tools.events().publishEvent(new ContentChanged("settings"));
    return all(false);
  }

  private static String check(String key, String value) {
    if (value.length() > MAX_LENGTH) {
      throw ApiException.invalid(key, "Too long");
    }
    if (PHONES.contains(key)) {
      return PhoneNumbers.normalise(value, key);
    }
    if (EMAILS.contains(key) && !value.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) {
      throw ApiException.invalid(key, "Enter a valid email address");
    }
    if (key.endsWith("_url") && !value.matches(Patterns.LINK)) {
      throw ApiException.invalid(key, Patterns.LINK_MESSAGE);
    }
    return value;
  }
}
