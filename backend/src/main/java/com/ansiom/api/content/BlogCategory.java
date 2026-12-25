package com.ansiom.api.content;

import com.ansiom.api.common.BaseEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "blog_categories")
public class BlogCategory extends BaseEntity {
  private String slug;
  private String nameEn;
  private String nameHi;
}
