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
const { CategoriesService } = require('../categories/categories.service');

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'staff')
@Controller('admin/categories')
class AdminCategoriesController {
  constructor(@Inject(CategoriesService) categoriesService) {
    this.categoriesService = categoriesService;
  }

  @Get()
  list() {
    return this.categoriesService.listAll();
  }

  @Post()
  create(@Body() body) {
    return this.categoriesService.create(body);
  }

  @Patch(':id')
  update(@Param('id') id, @Body() body) {
    return this.categoriesService.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id) {
    return this.categoriesService.remove(id);
  }
}

module.exports = { AdminCategoriesController };
