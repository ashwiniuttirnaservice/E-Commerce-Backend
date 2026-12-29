const { Injectable } = require('@nestjs/common');
const { InjectModel } = require('@nestjs/mongoose');
const { DEFAULT_SITE_CONTENT } = require('./site-content.defaults');

@Injectable()
class SiteContentService {
  constructor(@InjectModel('SiteContent') siteContentModel) {
    this.siteContentModel = siteContentModel;
  }

  /** There is exactly one SiteContent document; it's created on first read. */
  async get() {
    const existing = await this.siteContentModel.findOne();
    if (existing) return existing;
    return this.siteContentModel.create(DEFAULT_SITE_CONTENT);
  }

  async update(data) {
    const existing = await this.get();
    const { announcements, heroSlides, highlights, productInfo, priceTiles, budgetRail } = data;
    Object.assign(existing, {
      ...(announcements !== undefined && { announcements }),
      ...(heroSlides !== undefined && { heroSlides }),
      ...(highlights !== undefined && { highlights }),
      ...(productInfo !== undefined && { productInfo }),
      ...(priceTiles !== undefined && { priceTiles }),
      ...(budgetRail !== undefined && { budgetRail }),
    });
    await existing.save();
    return existing;
  }
}

module.exports = { SiteContentService };
