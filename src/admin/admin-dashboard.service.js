const { Injectable, Inject } = require('@nestjs/common');
const { OrdersService } = require('../orders/orders.service');
const { ProductsService } = require('../products/products.service');
const { UsersService } = require('../users/users.service');

@Injectable()
class AdminDashboardService {
  constructor(
    @Inject(OrdersService) ordersService,
    @Inject(ProductsService) productsService,
    @Inject(UsersService) usersService,
  ) {
    this.ordersService = ordersService;
    this.productsService = productsService;
    this.usersService = usersService;
  }

  async getSummary() {
    const [orders, lowStock, customers] = await Promise.all([
      this.ordersService.listAllForAdmin(),
      this.productsService.lowStock(),
      this.usersService.list({ role: 'customer' }),
    ]);

    const revenue = orders
      .filter((o) => o.paymentStatus === 'paid')
      .reduce((sum, o) => sum + o.total, 0);

    return {
      orderCount: orders.length,
      revenue,
      customerCount: customers.length,
      lowStockCount: lowStock.length,
      lowStockProducts: lowStock.slice(0, 10),
      recentOrders: orders.slice(0, 10),
    };
  }
}

module.exports = { AdminDashboardService };
