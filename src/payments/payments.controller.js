const { Controller, Post, Body, Headers, Inject } = require('@nestjs/common');
const { PaymentsService } = require('./payments.service');

@Controller('payments')
class PaymentsController {
  constructor(@Inject(PaymentsService) paymentsService) {
    this.paymentsService = paymentsService;
  }

  // Point the payment gateway's webhook config at this route once docs/PAYMENTS.md is completed.
  @Post('webhook')
  async webhook(@Body() body, @Headers('x-webhook-signature') signature) {
    return this.paymentsService.verifyWebhook(body, signature);
  }
}

module.exports = { PaymentsController };
