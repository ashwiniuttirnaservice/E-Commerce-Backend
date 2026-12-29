const { Module } = require('@nestjs/common');
const { ProductsModule } = require('../products/products.module');
const { CategoriesModule } = require('../categories/categories.module');
const { OrdersModule } = require('../orders/orders.module');
const { UsersModule } = require('../users/users.module');
const { CouponsModule } = require('../coupons/coupons.module');
const { ReviewsModule } = require('../reviews/reviews.module');
const { SiteContentModule } = require('../site-content/site-content.module');

const { AdminDashboardController } = require('./admin-dashboard.controller');
const { AdminProductsController } = require('./admin-products.controller');
const { AdminCategoriesController } = require('./admin-categories.controller');
const { AdminOrdersController } = require('./admin-orders.controller');
const { AdminCustomersController } = require('./admin-customers.controller');
const { AdminCouponsController } = require('./admin-coupons.controller');
const { AdminReviewsController } = require('./admin-reviews.controller');
const { AdminSiteContentController } = require('./admin-site-content.controller');
const { AdminDashboardService } = require('./admin-dashboard.service');

@Module({
  imports: [
    ProductsModule,
    CategoriesModule,
    OrdersModule,
    UsersModule,
    CouponsModule,
    ReviewsModule,
    SiteContentModule,
  ],
  controllers: [
    AdminDashboardController,
    AdminProductsController,
    AdminCategoriesController,
    AdminOrdersController,
    AdminCustomersController,
    AdminCouponsController,
    AdminReviewsController,
    AdminSiteContentController,
  ],
  providers: [AdminDashboardService],
})
class AdminModule {}

module.exports = { AdminModule };
