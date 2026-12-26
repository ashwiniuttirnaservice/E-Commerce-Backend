const { Module, forwardRef } = require('@nestjs/common');
const { MongooseModule } = require('@nestjs/mongoose');
const { PaymentSchema } = require('./payment.schema');
const { UsersModule } = require('../users/users.module');
const { PaymentsService } = require('./payments.service');
const { PaymentsController } = require('./payments.controller');

@Module({
  imports: [
    MongooseModule.forFeature([{ name: 'Payment', schema: PaymentSchema }]),
    // Required lazily inside forwardRef: orders.module.js requires this file
    // back, so a top-level require() here would hit Node's CJS
    // circular-require trap (forwardRef only defers Nest's DI graph
    // construction, not the require() call itself).
    forwardRef(() => require('../orders/orders.module').OrdersModule),
    UsersModule,
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
class PaymentsModule {}

module.exports = { PaymentsModule };
