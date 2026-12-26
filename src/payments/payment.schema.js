const { Schema } = require('mongoose');

const PaymentSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    gateway: { type: String, enum: ['cod', 'atom', 'razorpay', 'stripe'], required: true },
    transactionId: { type: String, index: true },
    gatewayTransactionId: { type: String },
    amount: { type: Number, required: true },
    status: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending' },
    verifiedAt: { type: Date },
  },
  { timestamps: true },
);

module.exports = { PaymentSchema };
