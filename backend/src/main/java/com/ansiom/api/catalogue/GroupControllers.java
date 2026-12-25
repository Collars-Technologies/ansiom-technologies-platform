package com.ansiom.api.catalogue;

import com.ansiom.api.catalogue.GroupServices.CategoryAdminView;
import com.ansiom.api.catalogue.GroupServices.CategoryRequest;
import com.ansiom.api.catalogue.GroupServices.DivisionAdminView;
import com.ansiom.api.catalogue.GroupServices.DivisionRequest;
import com.ansiom.api.catalogue.GroupServices.IndustryAdminView;
import com.ansiom.api.catalogue.GroupServices.IndustryRequest;
import com.ansiom.api.common.crud.CrudController;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

final class GroupControllers {
  private GroupControllers() {}

  @RestController
  @RequestMapping("/api/v1/admin/divisions")
  static class DivisionController
      extends CrudController.WithOrder<DivisionRequest, DivisionAdminView> {
    DivisionController(GroupServices.Divisions service) {
      super(service);
    }
  }

  @RestController
  @RequestMapping("/api/v1/admin/categories")
  static class CategoryController
      extends CrudController.WithOrder<CategoryRequest, CategoryAdminView> {
    CategoryController(GroupServices.Categories service) {
      super(service);
    }
  }

  @RestController
  @RequestMapping("/api/v1/admin/industries")
  static class IndustryController
      extends CrudController.WithOrder<IndustryRequest, IndustryAdminView> {
    IndustryController(GroupServices.Industries service) {
      super(service);
    }
  }
}
