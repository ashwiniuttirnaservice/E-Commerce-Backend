const { Module } = require('@nestjs/common');
const { MongooseModule } = require('@nestjs/mongoose');
const { CategorySchema } = require('./category.schema');
const { CategoriesService } = require('./categories.service');
const { CategoriesController } = require('./categories.controller');

@Module({
  imports: [MongooseModule.forFeature([{ name: 'Category', schema: CategorySchema }])],
  controllers: [CategoriesController],
  providers: [CategoriesService],
  exports: [CategoriesService],
})
class CategoriesModule {}

module.exports = { CategoriesModule };
