const { Module } = require('@nestjs/common');
const { MongooseModule } = require('@nestjs/mongoose');
const { ProductSchema } = require('./product.schema');
const { ProductsService } = require('./products.service');
const { ProductsController } = require('./products.controller');

@Module({
  imports: [MongooseModule.forFeature([{ name: 'Product', schema: ProductSchema }])],
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
class ProductsModule {}

module.exports = { ProductsModule };
