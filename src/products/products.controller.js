const { Controller, Get, Param, Query, Inject } = require('@nestjs/common');
const { ProductsService } = require('./products.service');

@Controller('products')
class ProductsController {
  constructor(@Inject(ProductsService) productsService) {
    this.productsService = productsService;
  }

  @Get()
  list(@Query() query) {
    return this.productsService.list(query);
  }

  @Get(':slug')
  findOne(@Param('slug') slug) {
    return this.productsService.findBySlug(slug);
  }
}

module.exports = { ProductsController };
