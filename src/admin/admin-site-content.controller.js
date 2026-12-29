const { Controller, Get, Patch, Body, UseGuards, Inject } = require('@nestjs/common');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { RolesGuard } = require('../common/roles.guard');
const { Roles } = require('../common/roles.decorator');
const { SiteContentService } = require('../site-content/site-content.service');

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'staff')
@Controller('admin/site-content')
class AdminSiteContentController {
  constructor(@Inject(SiteContentService) siteContentService) {
    this.siteContentService = siteContentService;
  }

  @Get()
  get() {
    return this.siteContentService.get();
  }

  @Patch()
  update(@Body() body) {
    return this.siteContentService.update(body);
  }
}

module.exports = { AdminSiteContentController };
