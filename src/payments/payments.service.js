const { Injectable, NotImplementedException } = require('@nestjs/common');
const { InjectModel } = require('@nestjs/mongoose');

/**
 * Payments are stubbed until a gateway is selected and the business is approved.
 * See docs/PAYMENTS.md for exactly what to fill in here before enabling online payments.
 * Cash on Delivery (COD) does not need any of this — it is handled directly by OrdersService.
 */
@Injectable()
class PaymentsService {
  constructor(@InjectModel('Payment') paymentModel) {
    this.paymentModel = paymentModel;
  }

  recordCodPayment(orderId, amount) {
    return this.paymentModel.create({
      orderId,
      gateway: 'cod',
      amount,
      status: 'pending',
    });
  }

  findByOrderId(orderId) {
    return this.paymentModel.findOne({ orderId });
  }

  // TODO(payments): implement once a gateway + keys are chosen (see docs/PAYMENTS.md).
  async createPaymentIntent(/* order */) {
    throw new NotImplementedException(
      'Online payments are not configured yet. Use Cash on Delivery, or finish docs/PAYMENTS.md.',
    );
  }

  // TODO(payments): verify the gateway signature before trusting this payload.
  async verifyWebhook(/* payload, signature */) {
    throw new NotImplementedException('Payment webhook verification is not implemented yet.');
  }

  // TODO(payments): call the gateway's refund API.
  async refund(/* paymentId, amount */) {
    throw new NotImplementedException('Refunds are not implemented yet.');
  }
}

module.exports = { PaymentsService };
