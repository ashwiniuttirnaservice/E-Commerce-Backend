const { Module } = require('@nestjs/common');
const { MongooseModule } = require('@nestjs/mongoose');
const { ContactMessageSchema } = require('./contact-message.schema');
const { ContactService } = require('./contact.service');
const { ContactController } = require('./contact.controller');
const { AdminContactController } = require('./admin-contact.controller');

@Module({
  imports: [MongooseModule.forFeature([{ name: 'ContactMessage', schema: ContactMessageSchema }])],
  controllers: [ContactController, AdminContactController],
  providers: [ContactService],
})
class ContactModule {}

module.exports = { ContactModule };
