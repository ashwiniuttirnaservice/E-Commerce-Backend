const { Module } = require('@nestjs/common');
const { MongooseModule } = require('@nestjs/mongoose');
const { AddressSchema } = require('./address.schema');
const { AddressesService } = require('./addresses.service');
const { AddressesController } = require('./addresses.controller');

@Module({
  imports: [MongooseModule.forFeature([{ name: 'Address', schema: AddressSchema }])],
  controllers: [AddressesController],
  providers: [AddressesService],
  exports: [AddressesService],
})
class AddressesModule {}

module.exports = { AddressesModule };
