package com.ansiom.api.content;

import com.ansiom.api.common.Lang;
import com.ansiom.api.common.PageResponse;
import com.ansiom.api.settings.SettingsService;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
class SiteController {
  private final SiteQuery site;
  private final SettingsService settings;

  @GetMapping("/pages")
  List<SiteQuery.PageSummary> pages(@RequestParam(defaultValue = "en") Lang locale) {
    return site.pages(locale);
  }

  @GetMapping("/pages/{slug}")
  SiteQuery.PageDetail page(
      @PathVariable String slug, @RequestParam(defaultValue = "en") Lang locale) {
    return site.page(slug, locale);
  }

  @GetMapping("/blog/posts")
  PageResponse<SiteQuery.PostSummary> posts(
      @RequestParam(defaultValue = "") String category,
      @RequestParam(defaultValue = "") String author,
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "en") Lang locale,
      @ParameterObject Pageable page) {
    return site.posts(category, author, q, locale, page);
  }

  @GetMapping("/blog/posts/{slug}")
  SiteQuery.PostDetail post(
      @PathVariable String slug, @RequestParam(defaultValue = "en") Lang locale) {
    return site.post(slug, locale);
  }

  @GetMapping("/blog/categories")
  List<SiteQuery.BlogCategoryView> blogCategories(@RequestParam(defaultValue = "en") Lang locale) {
    return site.blogCategories(locale);
  }

  @GetMapping("/faqs")
  List<SiteQuery.FaqView> faqs(
      @RequestParam(defaultValue = "") String machine,
      @RequestParam(defaultValue = "") String page,
      @RequestParam(defaultValue = "en") Lang locale) {
    return site.faqs(machine, page, locale);
  }

  @GetMapping("/testimonials")
  List<SiteQuery.TestimonialView> testimonials(@RequestParam(defaultValue = "en") Lang locale) {
    return site.testimonials(locale);
  }

  @GetMapping("/banners")
  List<SiteQuery.BannerView> banners(@RequestParam(defaultValue = "en") Lang locale) {
    return site.banners(locale);
  }

  @GetMapping("/settings")
  Map<String, String> settings() {
    return settings.all(true);
  }

  @GetMapping("/redirects")
  List<SiteQuery.RedirectItem> redirects() {
    return site.redirects();
  }

  @GetMapping("/sitemap")
  List<SiteQuery.SitemapItem> sitemap() {
    return site.sitemap();
  }
}
