package com.ansiom.api.catalogue;

import com.ansiom.api.common.BaseEntity;
import com.ansiom.api.common.Lang;
import com.ansiom.api.common.NamedText;
import com.ansiom.api.common.Sortable;
import com.ansiom.api.common.Status;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.MapKeyEnumerated;
import jakarta.persistence.Table;
import java.util.EnumMap;
import java.util.Map;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "divisions")
public class Division extends BaseEntity implements Sortable {
  private String code;
  private String slug;
  private int sortOrder;

  @Enumerated(EnumType.STRING)
  private Status status = Status.DRAFT;

  @ElementCollection
  @CollectionTable(name = "division_translations", joinColumns = @JoinColumn(name = "division_id"))
  @MapKeyColumn(name = "locale")
  @MapKeyEnumerated(EnumType.STRING)
  private Map<Lang, NamedText> translations = new EnumMap<>(Lang.class);

  public String path() {
    return "/machines/" + slug;
  }
}
