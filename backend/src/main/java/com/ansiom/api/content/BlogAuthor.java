package com.ansiom.api.content;

import com.ansiom.api.common.BaseEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "blog_authors")
public class BlogAuthor extends BaseEntity {
  private String slug;
  private String name;
  private String bioEn;
  private String bioHi;
}
