const { Controller, Get, Inject } = require('@nestjs/common');
const { SiteContentService } = require('./site-content.service');

@Controller('site-content')
class SiteContentController {
  constructor(@Inject(SiteContentService) siteContentService) {
    this.siteContentService = siteContentService;
  }

  @Get()
  get() {
    return this.siteContentService.get();
  }
}

module.exports = { SiteContentController };
