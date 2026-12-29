const { Injectable, Inject } = require('@nestjs/common');
const { OrdersService } = require('./orders.service');

const SWEEP_INTERVAL_MS = 5 * 60 * 1000;

/**
 * Regularly cancels abandoned online orders so their stock can be sold again.
 * Turned on by UNPAID_ORDER_EXPIRY_MINUTES; without it nothing is cancelled.
 */
@Injectable()
class OrderExpiryService {
  constructor(@Inject(OrdersService) ordersService) {
    this.ordersService = ordersService;
    this.running = false;
  }

  onModuleInit() {
    const minutes = Number(process.env.UNPAID_ORDER_EXPIRY_MINUTES);
    if (!(minutes > 0)) {
      console.warn('[orders] UNPAID_ORDER_EXPIRY_MINUTES is not set — unpaid online orders will keep their stock');
      return;
    }
    this.timer = setInterval(() => this.sweep(minutes * 60 * 1000), SWEEP_INTERVAL_MS);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async sweep(maxAgeMs) {
    if (this.running) return;
    this.running = true;
    try {
      const expired = await this.ordersService.expireUnpaidOrders(maxAgeMs);
      if (expired) console.log(`[orders] cancelled ${expired} unpaid online order(s) and returned their stock`);
    } catch (err) {
      console.error('[orders] unpaid order sweep failed:', err.message);
    } finally {
      this.running = false;
    }
  }
}

module.exports = { OrderExpiryService };
