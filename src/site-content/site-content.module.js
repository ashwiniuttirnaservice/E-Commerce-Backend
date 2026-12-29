const { Module } = require('@nestjs/common');
const { MongooseModule } = require('@nestjs/mongoose');
const { SiteContentSchema } = require('./site-content.schema');
const { SiteContentService } = require('./site-content.service');
const { SiteContentController } = require('./site-content.controller');

@Module({
  imports: [MongooseModule.forFeature([{ name: 'SiteContent', schema: SiteContentSchema }])],
  controllers: [SiteContentController],
  providers: [SiteContentService],
  exports: [SiteContentService],
})
class SiteContentModule {}

module.exports = { SiteContentModule };
