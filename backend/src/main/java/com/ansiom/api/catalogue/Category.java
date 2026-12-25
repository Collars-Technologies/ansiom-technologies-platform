package com.ansiom.api.catalogue;

import com.ansiom.api.common.BaseEntity;
import com.ansiom.api.common.Lang;
import com.ansiom.api.common.NamedText;
import com.ansiom.api.common.Sortable;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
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
@Table(name = "categories")
public class Category extends BaseEntity implements Sortable {
  @ManyToOne(fetch = FetchType.LAZY)
  private Division division;

  private String slug;

  /** False for categories that are only a filter, because one machine would duplicate the page. */
  private boolean hasPage = true;

  private int sortOrder;

  @ElementCollection
  @CollectionTable(name = "category_translations", joinColumns = @JoinColumn(name = "category_id"))
  @MapKeyColumn(name = "locale")
  @MapKeyEnumerated(EnumType.STRING)
  private Map<Lang, NamedText> translations = new EnumMap<>(Lang.class);

  public String path() {
    return division.path() + "/category/" + slug;
  }
}
