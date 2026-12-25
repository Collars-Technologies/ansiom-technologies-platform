package com.ansiom.api.content;

import com.ansiom.api.catalogue.Machine;
import com.ansiom.api.catalogue.MachineRepository;
import com.ansiom.api.common.Patterns;
import com.ansiom.api.common.Status;
import com.ansiom.api.common.Versioned;
import com.ansiom.api.common.crud.CrudService;
import com.ansiom.api.common.crud.CrudTools;
import com.ansiom.api.common.error.ApiException;
import com.ansiom.api.media.MediaRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

/** The small content types: blog categories and authors, FAQs, testimonials and banners. */
public final class ContentServices {
  private static final Sort ORDER = Sort.by("sortOrder", "id");

  private ContentServices() {}

  public record BlogCategoryRequest(
      @NotBlank @Size(max = 120) @Pattern(regexp = Patterns.SLUG, message = Patterns.SLUG_MESSAGE)
          String slug,
      @NotBlank @Size(max = 120) String nameEn,
      @Size(max = 120) String nameHi,
      Long version)
      implements Versioned {}

  public record BlogCategoryAdminView(
      long id, String slug, String nameEn, String nameHi, long version) {}

  public record BlogAuthorRequest(
      @NotBlank @Size(max = 120) @Pattern(regexp = Patterns.SLUG, message = Patterns.SLUG_MESSAGE)
          String slug,
      @NotBlank @Size(max = 120) String name,
      @Size(max = 2000) String bioEn,
      @Size(max = 2000) String bioHi,
      Long version)
      implements Versioned {}

  public record BlogAuthorAdminView(
      long id, String slug, String name, String bioEn, String bioHi, long version) {}

  public record FaqRequest(
      Long machineId,
      Long landingPageId,
      @NotBlank @Size(max = 500) String questionEn,
      @Size(max = 500) String questionHi,
      @NotBlank @Size(max = 5000) String answerEn,
      @Size(max = 5000) String answerHi,
      @NotNull Status status,
      Long version)
      implements Versioned {}

  public record FaqAdminView(
      long id,
      Long machineId,
      Long landingPageId,
      String questionEn,
      String questionHi,
      String answerEn,
      String answerHi,
      Status status,
      int sortOrder,
      long version) {}

  public record TestimonialRequest(
      Long machineId,
      @NotBlank @Size(max = 120) String customerName,
      @Size(max = 200) String business,
      @Size(max = 120) String city,
      @NotBlank @Size(max = 2000) String quoteEn,
      @Size(max = 2000) String quoteHi,
      boolean verified,
      @Size(max = 2000) String permissionNote,
      @NotNull Status status,
      Long version)
      implements Versioned {}

  public record TestimonialAdminView(
      long id,
      Long machineId,
      String customerName,
      String business,
      String city,
      String quoteEn,
      String quoteHi,
      boolean verified,
      String permissionNote,
      Status status,
      int sortOrder,
      long version) {}

  public record BannerRequest(
      Long mediaId,
      @NotBlank @Size(max = 200) String titleEn,
      @Size(max = 200) String titleHi,
      @Size(max = 500) @Pattern(regexp = Patterns.LINK, message = Patterns.LINK_MESSAGE)
          String linkUrl,
      Instant startsAt,
      Instant endsAt,
      @NotNull Status status,
      Long version)
      implements Versioned {}

  public record BannerAdminView(
      long id,
      Long mediaId,
      String imageUrl,
      String titleEn,
      String titleHi,
      String linkUrl,
      Instant startsAt,
      Instant endsAt,
      Status status,
      int sortOrder,
      long version) {}

  @Service
  public static class BlogCategories
      extends CrudService<BlogCategory, BlogCategoryRequest, BlogCategoryAdminView> {
    BlogCategories(BlogCategoryRepository repository, CrudTools tools) {
      super("blog-category", repository, Sort.by("nameEn"), tools);
    }

    @Override
    protected BlogCategory newEntity() {
      return new BlogCategory();
    }

    @Override
    protected String livePath(BlogCategory c) {
      return "/blog/category/" + c.getSlug();
    }

    @Override
    protected void apply(BlogCategory c, BlogCategoryRequest r) {
      c.setSlug(r.slug());
      c.setNameEn(r.nameEn());
      c.setNameHi(r.nameHi());
    }

    @Override
    protected BlogCategoryAdminView toView(BlogCategory c) {
      return new BlogCategoryAdminView(
          c.getId(), c.getSlug(), c.getNameEn(), c.getNameHi(), c.getVersion());
    }
  }

  @Service
  public static class BlogAuthors
      extends CrudService<BlogAuthor, BlogAuthorRequest, BlogAuthorAdminView> {
    BlogAuthors(BlogAuthorRepository repository, CrudTools tools) {
      super("blog-author", repository, Sort.by("name"), tools);
    }

    @Override
    protected BlogAuthor newEntity() {
      return new BlogAuthor();
    }

    @Override
    protected String livePath(BlogAuthor a) {
      return "/blog/author/" + a.getSlug();
    }

    @Override
    protected void apply(BlogAuthor a, BlogAuthorRequest r) {
      a.setSlug(r.slug());
      a.setName(r.name());
      a.setBioEn(r.bioEn());
      a.setBioHi(r.bioHi());
    }

    @Override
    protected BlogAuthorAdminView toView(BlogAuthor a) {
      return new BlogAuthorAdminView(
          a.getId(), a.getSlug(), a.getName(), a.getBioEn(), a.getBioHi(), a.getVersion());
    }
  }

  @Service
  public static class Faqs extends CrudService<Faq, FaqRequest, FaqAdminView> {
    private final MachineRepository machines;
    private final LandingPageRepository pages;

    Faqs(
        FaqRepository repository,
        MachineRepository machines,
        LandingPageRepository pages,
        CrudTools tools) {
      super("faq", repository, ORDER, tools);
      this.machines = machines;
      this.pages = pages;
    }

    @Override
    protected Faq newEntity() {
      return new Faq();
    }

    @Override
    protected void apply(Faq f, FaqRequest r) {
      if (r.machineId() != null && r.landingPageId() != null) {
        throw ApiException.invalid("landingPageId", "Choose a machine or a page, not both");
      }
      f.setMachine(machine(machines, r.machineId()));
      f.setLandingPage(
          r.landingPageId() == null
              ? null
              : pages
                  .findById(r.landingPageId())
                  .orElseThrow(() -> ApiException.invalid("landingPageId", "Unknown page")));
      f.setQuestionEn(r.questionEn());
      f.setQuestionHi(r.questionHi());
      f.setAnswerEn(r.answerEn());
      f.setAnswerHi(r.answerHi());
      f.setStatus(r.status());
    }

    @Override
    protected FaqAdminView toView(Faq f) {
      return new FaqAdminView(
          f.getId(),
          f.getMachine() == null ? null : f.getMachine().getId(),
          f.getLandingPage() == null ? null : f.getLandingPage().getId(),
          f.getQuestionEn(),
          f.getQuestionHi(),
          f.getAnswerEn(),
          f.getAnswerHi(),
          f.getStatus(),
          f.getSortOrder(),
          f.getVersion());
    }
  }

  @Service
  public static class Testimonials
      extends CrudService<Testimonial, TestimonialRequest, TestimonialAdminView> {
    private final MachineRepository machines;

    Testimonials(TestimonialRepository repository, MachineRepository machines, CrudTools tools) {
      super("testimonial", repository, ORDER, tools);
      this.machines = machines;
    }

    @Override
    protected Testimonial newEntity() {
      return new Testimonial();
    }

    @Override
    protected void apply(Testimonial t, TestimonialRequest r) {
      if (r.status() == Status.PUBLISHED && !r.verified()) {
        throw ApiException.invalid(
            "verified", "Confirm the customer is real and agreed before publishing");
      }
      t.setMachine(machine(machines, r.machineId()));
      t.setCustomerName(r.customerName());
      t.setBusiness(r.business());
      t.setCity(r.city());
      t.setQuoteEn(r.quoteEn());
      t.setQuoteHi(r.quoteHi());
      t.setVerified(r.verified());
      t.setPermissionNote(r.permissionNote());
      t.setStatus(r.status());
    }

    @Override
    protected TestimonialAdminView toView(Testimonial t) {
      return new TestimonialAdminView(
          t.getId(),
          t.getMachine() == null ? null : t.getMachine().getId(),
          t.getCustomerName(),
          t.getBusiness(),
          t.getCity(),
          t.getQuoteEn(),
          t.getQuoteHi(),
          t.isVerified(),
          t.getPermissionNote(),
          t.getStatus(),
          t.getSortOrder(),
          t.getVersion());
    }
  }

  @Service
  public static class Banners extends CrudService<Banner, BannerRequest, BannerAdminView> {
    private final MediaRepository media;

    Banners(BannerRepository repository, MediaRepository media, CrudTools tools) {
      super("banner", repository, ORDER, tools);
      this.media = media;
    }

    @Override
    protected Banner newEntity() {
      return new Banner();
    }

    @Override
    protected void apply(Banner b, BannerRequest r) {
      if (r.startsAt() != null && r.endsAt() != null && !r.endsAt().isAfter(r.startsAt())) {
        throw ApiException.invalid("endsAt", "Must be after the start");
      }
      b.setMedia(r.mediaId() == null ? null : BlogPostService.image(media, r.mediaId(), "mediaId"));
      b.setTitleEn(r.titleEn());
      b.setTitleHi(r.titleHi());
      b.setLinkUrl(r.linkUrl());
      b.setStartsAt(r.startsAt());
      b.setEndsAt(r.endsAt());
      b.setStatus(r.status());
    }

    @Override
    protected BannerAdminView toView(Banner b) {
      return new BannerAdminView(
          b.getId(),
          b.getMedia() == null ? null : b.getMedia().getId(),
          b.getMedia() == null ? null : b.getMedia().getUrl(),
          b.getTitleEn(),
          b.getTitleHi(),
          b.getLinkUrl(),
          b.getStartsAt(),
          b.getEndsAt(),
          b.getStatus(),
          b.getSortOrder(),
          b.getVersion());
    }
  }

  private static Machine machine(MachineRepository machines, Long id) {
    return id == null
        ? null
        : machines
            .findById(id)
            .orElseThrow(() -> ApiException.invalid("machineId", "Unknown machine"));
  }
}
