const {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  Inject,
} = require('@nestjs/common');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { RolesGuard } = require('../common/roles.guard');
const { Roles } = require('../common/roles.decorator');
const { ProductsService } = require('../products/products.service');

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'staff')
@Controller('admin/products')
class AdminProductsController {
  constructor(@Inject(ProductsService) productsService) {
    this.productsService = productsService;
  }

  @Get()
  list() {
    return this.productsService.listAllForAdmin();
  }

  @Get('low-stock')
  lowStock() {
    return this.productsService.lowStock();
  }

  @Get(':id')
  findOne(@Param('id') id) {
    return this.productsService.findById(id);
  }

  @Post()
  create(@Body() body) {
    return this.productsService.create(body);
  }

  @Patch(':id')
  update(@Param('id') id, @Body() body) {
    return this.productsService.update(id, body);
  }

  @Patch(':id/stock')
  adjustStock(@Param('id') id, @Body() body) {
    return this.productsService.adjustStock(id, body.delta);
  }

  @Delete(':id')
  remove(@Param('id') id) {
    return this.productsService.remove(id);
  }
}

module.exports = { AdminProductsController };
