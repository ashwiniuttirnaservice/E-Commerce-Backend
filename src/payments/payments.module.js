const { Module } = require('@nestjs/common');
const { MongooseModule } = require('@nestjs/mongoose');
const { PaymentSchema } = require('./payment.schema');
const { PaymentsService } = require('./payments.service');
const { PaymentsController } = require('./payments.controller');

@Module({
  imports: [MongooseModule.forFeature([{ name: 'Payment', schema: PaymentSchema }])],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
class PaymentsModule {}

module.exports = { PaymentsModule };
