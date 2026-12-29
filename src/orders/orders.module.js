const { Module, forwardRef } = require('@nestjs/common');
const { MongooseModule } = require('@nestjs/mongoose');
const { OrderSchema } = require('./order.schema');
const { CartModule } = require('../cart/cart.module');
const { ProductsModule } = require('../products/products.module');
const { CouponsModule } = require('../coupons/coupons.module');
const { AddressesModule } = require('../addresses/addresses.module');
const { OrdersService } = require('./orders.service');
const { OrderExpiryService } = require('./order-expiry.service');
const { OrdersController } = require('./orders.controller');

@Module({
  imports: [
    MongooseModule.forFeature([{ name: 'Order', schema: OrderSchema }]),
    CartModule,
    ProductsModule,
    CouponsModule,
    AddressesModule,
    // Required lazily inside forwardRef: payments.module.js requires this
    // file back, so a top-level require() here would hit Node's CJS
    // circular-require trap (forwardRef only defers Nest's DI graph
    // construction, not the require() call itself).
    forwardRef(() => require('../payments/payments.module').PaymentsModule),
  ],
  controllers: [OrdersController],
  providers: [OrdersService, OrderExpiryService],
  exports: [OrdersService],
})
class OrdersModule {}

module.exports = { OrdersModule };
