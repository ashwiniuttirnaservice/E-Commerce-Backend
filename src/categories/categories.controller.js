const { Controller, Get, Param, Inject } = require('@nestjs/common');
const { CategoriesService } = require('./categories.service');

@Controller('categories')
class CategoriesController {
  constructor(@Inject(CategoriesService) categoriesService) {
    this.categoriesService = categoriesService;
  }

  @Get()
  list() {
    return this.categoriesService.listActive();
  }

  @Get(':slug')
  findOne(@Param('slug') slug) {
    return this.categoriesService.findBySlug(slug);
  }
}

module.exports = { CategoriesController };
