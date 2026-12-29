const { Module } = require('@nestjs/common');
const { ConfigModule } = require('@nestjs/config');
const { MongooseModule } = require('@nestjs/mongoose');
const { ThrottlerModule } = require('@nestjs/throttler');

const { throttlerOptions } = require('./config/rate-limit');
const { AuthModule } = require('./auth/auth.module');
const { UsersModule } = require('./users/users.module');
const { AddressesModule } = require('./addresses/addresses.module');
const { CategoriesModule } = require('./categories/categories.module');
const { ProductsModule } = require('./products/products.module');
const { CartModule } = require('./cart/cart.module');
const { OrdersModule } = require('./orders/orders.module');
const { PaymentsModule } = require('./payments/payments.module');
const { CouponsModule } = require('./coupons/coupons.module');
const { UploadsModule } = require('./uploads/uploads.module');
const { ReviewsModule } = require('./reviews/reviews.module');
const { ContactModule } = require('./contact/contact.module');
const { SiteContentModule } = require('./site-content/site-content.module');
const { AdminModule } = require('./admin/admin.module');

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot(throttlerOptions),
    MongooseModule.forRoot(
      process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ecommerce',
    ),
    AuthModule,
    UsersModule,
    AddressesModule,
    CategoriesModule,
    ProductsModule,
    CartModule,
    OrdersModule,
    PaymentsModule,
    CouponsModule,
    UploadsModule,
    ReviewsModule,
    ContactModule,
    SiteContentModule,
    AdminModule,
  ],
})
class AppModule {}

module.exports = { AppModule };
