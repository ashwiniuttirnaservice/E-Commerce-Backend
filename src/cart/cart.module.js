const { Module } = require('@nestjs/common');
const { MongooseModule } = require('@nestjs/mongoose');
const { CartSchema } = require('./cart.schema');
const { ProductsModule } = require('../products/products.module');
const { CartService } = require('./cart.service');
const { CartController } = require('./cart.controller');

@Module({
  imports: [
    MongooseModule.forFeature([{ name: 'Cart', schema: CartSchema }]),
    ProductsModule,
  ],
  controllers: [CartController],
  providers: [CartService],
  exports: [CartService],
})
class CartModule {}

module.exports = { CartModule };
