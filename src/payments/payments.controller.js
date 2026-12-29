const {
  Controller,
  Post,
  Get,
  Param,
  Body,
  Res,
  UseGuards,
  Inject,
  forwardRef,
  BadRequestException,
} = require('@nestjs/common');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { CurrentUser } = require('../common/current-user.decorator');
const { PaymentsService } = require('./payments.service');
const { OrdersService } = require('../orders/orders.service');
const { UsersService } = require('../users/users.service');

@Controller('payments')
class PaymentsController {
  constructor(
    @Inject(PaymentsService) paymentsService,
    @Inject(forwardRef(() => OrdersService)) ordersService,
    @Inject(UsersService) usersService,
  ) {
    this.paymentsService = paymentsService;
    this.ordersService = ordersService;
    this.usersService = usersService;
  }

  /** Customer clicks "Pay online" on an existing (pending) order — returns what the checkout widget needs. */
  @UseGuards(JwtAuthGuard)
  @Post('online/:orderId/initiate')
  async initiate(@CurrentUser() authUser, @Param('orderId') orderId) {
    console.log(`[payments] initiate requested — orderId=${orderId} userId=${authUser.sub}`);

    const order = await this.ordersService.findOwned(authUser.sub, orderId);
    if (order.paymentMethod !== 'online') {
      console.log(`[payments] initiate rejected — order ${orderId} is not an online-payment order (method=${order.paymentMethod})`);
      throw new BadRequestException('This order is not set up for online payment');
    }
    if (order.paymentStatus === 'paid') {
      console.log(`[payments] initiate rejected — order ${orderId} already paid`);
      throw new BadRequestException('This order has already been paid');
    }

    if (order.orderStatus === 'cancelled') {
      throw new BadRequestException('This order was cancelled. Please place a new order.');
    }

    // An earlier attempt may have succeeded without us hearing back; never charge twice.
    const { paid } = await this.ordersService.reconcilePayment(order);
    if (paid) {
      throw new BadRequestException('This order has already been paid');
    }

    const user = await this.usersService.findById(authUser.sub);
    try {
      const intent = await this.paymentsService.createPaymentIntent(order, user);
      console.log(`[payments] initiate succeeded — orderId=${orderId} txnId=${intent.txnId} token=${intent.token}`);
      return intent;
    } catch (err) {
      console.error(`[payments] initiate FAILED — orderId=${orderId}:`, err.message, err.stack);
      throw err;
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('online/:transactionId/status')
  async status(@CurrentUser() authUser, @Param('transactionId') transactionId) {
    console.log(`[payments] status check requested — txnId=${transactionId}`);
    try {
      const payment = await this.paymentsService.findByTransactionId(transactionId);
      if (!payment) throw new BadRequestException('Unknown transaction');
      await this.ordersService.findOwned(authUser.sub, payment.orderId);

      const result = await this.paymentsService.checkTransactionStatus(payment);
      if (result.success) await this.ordersService.markPaymentResult(payment.orderId, true);
      console.log(`[payments] status check result — txnId=${transactionId} success=${result.success}`);
      return result;
    } catch (err) {
      console.error(`[payments] status check FAILED — txnId=${transactionId}:`, err.message, err.stack);
      throw err;
    }
  }

  /** Orders page calls this for unpaid online orders, in case ATOM's result never reached us. */
  @UseGuards(JwtAuthGuard)
  @Post('online/:orderId/reconcile')
  async reconcile(@CurrentUser() authUser, @Param('orderId') orderId) {
    const owned = await this.ordersService.findOwned(authUser.sub, orderId);
    if (owned.paymentMethod !== 'online') {
      throw new BadRequestException('This order is not set up for online payment');
    }
    const { order } = await this.ordersService.reconcilePayment(owned);
    return { orderStatus: order.orderStatus, paymentStatus: order.paymentStatus };
  }

  /**
   * ATOM's checkout widget posts the encrypted result here (configured as
   * ATOM_RETURN_URL). We verify the signature, update the order, then send
   * the customer's browser on to the frontend order page.
   */
  @Post('atom/verify')
  async verify(@Body() body, @Res({ passthrough: true }) res) {
    const frontendUrl = process.env.CORS_ORIGIN || 'http://localhost:3000';
    console.log('[payments] atom/verify callback received, encData length:', body?.encData?.length);
    try {
      const { payment, verified, success, alreadyProcessed } = await this.paymentsService.verifyAtomResponse(body.encData);
      console.log(
        `[payments] verify result — orderId=${payment.orderId} txnId=${payment.transactionId} ` +
          `verified=${verified} success=${success} alreadyProcessed=${!!alreadyProcessed}`,
      );
      if (verified) {
        await this.ordersService.markPaymentResult(payment.orderId, !!success);
        console.log(`[payments] order ${payment.orderId} paymentStatus updated to ${success ? 'paid' : 'failed'}`);
      }
      res.redirect(`${frontendUrl}/my-orders?payment=${success ? 'success' : 'failed'}`);
    } catch (err) {
      console.error('[payments] atom/verify FAILED:', err.message, err.stack);
      res.redirect(`${frontendUrl}/my-orders?payment=error`);
    }
  }
}

module.exports = { PaymentsController };
