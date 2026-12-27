package com.ansiom.api.content;

import com.ansiom.api.catalogue.CatalogueQuery;
import com.ansiom.api.catalogue.CatalogueQuery.MachineCard;
import com.ansiom.api.catalogue.Category;
import com.ansiom.api.catalogue.CategoryRepository;
import com.ansiom.api.catalogue.Industry;
import com.ansiom.api.catalogue.IndustryRepository;
import com.ansiom.api.catalogue.MachineRepository;
import com.ansiom.api.common.Lang;
import com.ansiom.api.common.PageResponse;
import com.ansiom.api.common.Status;
import com.ansiom.api.common.error.ApiException;
import com.ansiom.api.media.MediaAsset;
import com.ansiom.api.settings.Redirect;
import com.ansiom.api.settings.RedirectRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Published pages, posts and site-wide lists for visitors. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SiteQuery {
  private static final int RELATED_POSTS = 3;

  private final LandingPageRepository pages;
  private final BlogPostRepository posts;
  private final BlogCategoryRepository blogCategories;
  private final FaqRepository faqs;
  private final TestimonialRepository testimonials;
  private final BannerRepository banners;
  private final RedirectRepository redirects;
  private final CatalogueQuery catalogue;
  private final CategoryRepository categories;
  private final IndustryRepository industries;
  private final MachineRepository machines;

  public record Image(String url, Integer width, Integer height, String alt) {}

  public record PageSummary(
      LandingPage.Kind kind, String slug, String path, String city, String h1, String intro) {}

  public record PageDetail(
      long id,
      long version,
      PageSummary page,
      Lang locale,
      String bodyHtml,
      String seoTitle,
      String seoDescription,
      boolean indexable,
      List<MachineCard> machines) {}

  public record BlogCategoryView(String slug, String name) {}

  public record AuthorView(String slug, String name, String bio) {}

  public record PostSummary(
      String slug,
      String path,
      String title,
      String excerpt,
      int readingMinutes,
      BlogCategoryView category,
      AuthorView author,
      Image cover,
      Instant publishedAt,
      Instant updatedAt) {}

  public record PostDetail(
      long id,
      long version,
      PostSummary post,
      Lang locale,
      String bodyHtml,
      String seoTitle,
      String seoDescription,
      List<MachineCard> machines,
      List<PostSummary> related) {}

  public record FaqView(String question, String answer) {}

  public record TestimonialView(
      String customerName, String business, String city, String quote, String machineSlug) {}

  public record BannerView(String title, String linkUrl, Image image) {}

  public record RedirectItem(String from, String to, int status) {}

  public record SitemapItem(String path, List<Lang> locales, Instant updatedAt) {}

  public List<PageSummary> pages(Lang lang) {
    return pages.findByStatusOrderById(Status.PUBLISHED).stream()
        .map(p -> pageSummary(p, lang))
        .toList();
  }

  public PageDetail page(String slug, Lang asked) {
    LandingPage p =
        pages
            .findBySlugAndStatus(slug, Status.PUBLISHED)
            .orElseThrow(() -> ApiException.notFound("page"));
    Lang lang = p.shownLanguage(asked);
    PageText text = p.getTranslations().get(lang);
    return new PageDetail(
        p.getId(),
        p.getVersion(),
        pageSummary(p, asked),
        lang,
        text.bodyHtml(),
        text.seoTitle(),
        text.seoDescription(),
        p.isIndexable(),
        catalogue.cards(p.getMachines(), asked));
  }

  public PageResponse<PostSummary> posts(
      String category, String author, String text, Lang lang, Pageable page) {
    Pageable unsorted = PageRequest.of(page.getPageNumber(), page.getPageSize());
    return PageResponse.of(
        posts.search(category, author, CatalogueQuery.like(text), unsorted),
        p -> postSummary(p, lang));
  }

  public PostDetail post(String slug, Lang asked) {
    BlogPost p =
        posts
            .findBySlugAndStatus(slug, Status.PUBLISHED)
            .orElseThrow(() -> ApiException.notFound("post"));
    Lang lang = p.shownLanguage(asked);
    PostText text = p.getTranslations().get(lang);
    List<BlogPost> related =
        posts.related(p.getCategory().getId(), p.getId(), PageRequest.ofSize(RELATED_POSTS));
    return new PostDetail(
        p.getId(),
        p.getVersion(),
        postSummary(p, asked),
        lang,
        text.bodyHtml(),
        text.seoTitle(),
        text.seoDescription(),
        catalogue.cards(List.copyOf(p.getMachines()), asked),
        related.stream().map(r -> postSummary(r, asked)).toList());
  }

  public List<BlogCategoryView> blogCategories(Lang lang) {
    return blogCategories.findAll(Sort.by("nameEn")).stream()
        .map(c -> categoryView(c, lang))
        .toList();
  }

  /** FAQs of one machine, of one page, or the general ones when both are empty. */
  public List<FaqView> faqs(String machine, String page, Lang lang) {
    List<Faq> found;
    if (!machine.isEmpty()) {
      found = faqs.findByStatusAndMachineSlugOrderBySortOrder(Status.PUBLISHED, machine);
    } else if (!page.isEmpty()) {
      found = faqs.findByStatusAndLandingPageSlugOrderBySortOrder(Status.PUBLISHED, page);
    } else {
      found =
          faqs.findByStatusAndMachineIsNullAndLandingPageIsNullOrderBySortOrder(Status.PUBLISHED);
    }
    return found.stream()
        .map(f ->
            new FaqView(
                lang.pick(f.getQuestionEn(), f.getQuestionHi()),
                lang.pick(f.getAnswerEn(), f.getAnswerHi())))
        .toList();
  }

  public List<TestimonialView> testimonials(Lang lang) {
    return testimonials.findByStatusAndVerifiedTrueOrderBySortOrder(Status.PUBLISHED).stream()
        .map(t ->
            new TestimonialView(
                t.getCustomerName(),
                t.getBusiness(),
                t.getCity(),
                lang.pick(t.getQuoteEn(), t.getQuoteHi()),
                t.getMachine() == null ? null : t.getMachine().getSlug()))
        .toList();
  }

  public List<BannerView> banners(Lang lang) {
    Instant now = Instant.now();
    return banners.findByStatusOrderBySortOrder(Status.PUBLISHED).stream()
        .filter(b -> b.getStartsAt() == null || !b.getStartsAt().isAfter(now))
        .filter(b -> b.getEndsAt() == null || b.getEndsAt().isAfter(now))
        .map(b -> {
          String title = lang.pick(b.getTitleEn(), b.getTitleHi());
          return new BannerView(title, b.getLinkUrl(), image(b.getMedia(), title, lang));
        })
        .toList();
  }

  public List<RedirectItem> redirects() {
    return redirects.findAll(Sort.by("fromPath")).stream()
        .map((Redirect r) -> new RedirectItem(r.getFromPath(), r.getToPath(), r.getHttpStatus()))
        .toList();
  }

  /** Every page that comes from the database. The website adds its fixed pages itself. */
  public List<SitemapItem> sitemap() {
    List<Lang> both = List.of(Lang.en, Lang.hi);
    List<Lang> english = List.of(Lang.en);
    List<SitemapItem> items = new ArrayList<>();
    // A division or category without machines stays open to visitors but is not offered to Google.
    Map<Long, Long> counts = machines.countsByCategory();
    List<Category> filled =
        categories.findByDivisionStatusOrderBySortOrder(Status.PUBLISHED).stream()
            .filter(c -> counts.containsKey(c.getId()))
            .toList();
    filled.stream()
        .map(Category::getDivision)
        .distinct()
        .forEach(d -> items.add(new SitemapItem(d.path(), both, d.getUpdatedAt())));
    filled.stream()
        .filter(Category::isHasPage)
        .forEach(c -> items.add(new SitemapItem(c.path(), both, c.getUpdatedAt())));
    machines
        .findByStatusAndCategoryDivisionStatusOrderBySortOrder(Status.PUBLISHED, Status.PUBLISHED)
        .forEach(m ->
            items.add(
                new SitemapItem(
                    m.path(),
                    m.shownLanguage(Lang.hi) == Lang.hi ? both : english,
                    m.getUpdatedAt())));
    for (Industry i : industries.findByStatusOrderBySortOrder(Status.PUBLISHED)) {
      items.add(new SitemapItem(i.path(), both, i.getUpdatedAt()));
    }
    pages.findByStatusOrderById(Status.PUBLISHED).stream()
        .filter(LandingPage::isIndexable)
        .forEach(p ->
            items.add(
                new SitemapItem(
                    p.path(),
                    p.shownLanguage(Lang.hi) == Lang.hi ? both : english,
                    p.getUpdatedAt())));
    posts
        .findByStatus(Status.PUBLISHED)
        .forEach(p ->
            items.add(
                new SitemapItem(
                    p.path(),
                    p.shownLanguage(Lang.hi) == Lang.hi ? both : english,
                    p.getUpdatedAt())));
    return items;
  }

  private static PageSummary pageSummary(LandingPage p, Lang asked) {
    PageText text = p.getTranslations().get(p.shownLanguage(asked));
    return new PageSummary(
        p.getKind(), p.getSlug(), p.path(), p.getCity(), text.h1(), text.intro());
  }

  private static PostSummary postSummary(BlogPost p, Lang asked) {
    Lang lang = p.shownLanguage(asked);
    PostText text = p.getTranslations().get(lang);
    BlogAuthor a = p.getAuthor();
    return new PostSummary(
        p.getSlug(),
        p.path(),
        text.title(),
        text.excerpt(),
        text.readingMinutes(),
        categoryView(p.getCategory(), lang),
        a == null
            ? null
            : new AuthorView(a.getSlug(), a.getName(), lang.pick(a.getBioEn(), a.getBioHi())),
        image(p.getCoverMedia(), text.title(), lang),
        p.getPublishedAt(),
        p.getUpdatedAt());
  }

  private static BlogCategoryView categoryView(BlogCategory c, Lang lang) {
    return new BlogCategoryView(c.getSlug(), lang.pick(c.getNameEn(), c.getNameHi()));
  }

  private static Image image(MediaAsset m, String fallbackAlt, Lang lang) {
    return m == null
        ? null
        : new Image(
            m.getUrl(),
            m.getWidth(),
            m.getHeight(),
            m.alt(lang) == null ? fallbackAlt : m.alt(lang));
  }
}
