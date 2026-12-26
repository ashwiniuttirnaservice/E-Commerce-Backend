const { Module } = require('@nestjs/common');
const { MongooseModule } = require('@nestjs/mongoose');
const { OrderSchema } = require('./order.schema');
const { CartModule } = require('../cart/cart.module');
const { ProductsModule } = require('../products/products.module');
const { CouponsModule } = require('../coupons/coupons.module');
const { AddressesModule } = require('../addresses/addresses.module');
const { PaymentsModule } = require('../payments/payments.module');
const { OrdersService } = require('./orders.service');
const { OrdersController } = require('./orders.controller');

@Module({
  imports: [
    MongooseModule.forFeature([{ name: 'Order', schema: OrderSchema }]),
    CartModule,
    ProductsModule,
    CouponsModule,
    AddressesModule,
    PaymentsModule,
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
class OrdersModule {}

module.exports = { OrdersModule };
