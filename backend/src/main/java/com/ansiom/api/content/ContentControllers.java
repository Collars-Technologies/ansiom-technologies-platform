package com.ansiom.api.content;

import com.ansiom.api.common.crud.CrudController;
import com.ansiom.api.common.crud.PublishController;
import com.ansiom.api.content.ContentServices.BannerAdminView;
import com.ansiom.api.content.ContentServices.BannerRequest;
import com.ansiom.api.content.ContentServices.BlogAuthorAdminView;
import com.ansiom.api.content.ContentServices.BlogAuthorRequest;
import com.ansiom.api.content.ContentServices.BlogCategoryAdminView;
import com.ansiom.api.content.ContentServices.BlogCategoryRequest;
import com.ansiom.api.content.ContentServices.FaqAdminView;
import com.ansiom.api.content.ContentServices.FaqRequest;
import com.ansiom.api.content.ContentServices.TestimonialAdminView;
import com.ansiom.api.content.ContentServices.TestimonialRequest;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

final class ContentControllers {
  private ContentControllers() {}

  @RestController
  @RequestMapping("/api/v1/admin/pages")
  static class PageController
      extends PublishController<
          LandingPageService.PageRequestBody, LandingPageService.PageAdminView> {
    PageController(LandingPageService service) {
      super(service);
    }
  }

  @RestController
  @RequestMapping("/api/v1/admin/blog/posts")
  static class PostController
      extends PublishController<BlogPostService.PostRequest, BlogPostService.PostAdminView> {
    PostController(BlogPostService service) {
      super(service);
    }
  }

  @RestController
  @RequestMapping("/api/v1/admin/blog/categories")
  static class BlogCategoryController
      extends CrudController<BlogCategoryRequest, BlogCategoryAdminView> {
    BlogCategoryController(ContentServices.BlogCategories service) {
      super(service);
    }
  }

  @RestController
  @RequestMapping("/api/v1/admin/blog/authors")
  static class BlogAuthorController extends CrudController<BlogAuthorRequest, BlogAuthorAdminView> {
    BlogAuthorController(ContentServices.BlogAuthors service) {
      super(service);
    }
  }

  @RestController
  @RequestMapping("/api/v1/admin/faqs")
  static class FaqController extends CrudController.WithOrder<FaqRequest, FaqAdminView> {
    FaqController(ContentServices.Faqs service) {
      super(service);
    }
  }

  @RestController
  @RequestMapping("/api/v1/admin/testimonials")
  static class TestimonialController
      extends CrudController.WithOrder<TestimonialRequest, TestimonialAdminView> {
    TestimonialController(ContentServices.Testimonials service) {
      super(service);
    }
  }

  @RestController
  @RequestMapping("/api/v1/admin/banners")
  static class BannerController extends CrudController.WithOrder<BannerRequest, BannerAdminView> {
    BannerController(ContentServices.Banners service) {
      super(service);
    }
  }
}
