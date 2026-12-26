const { Controller, Post, Body, Inject } = require('@nestjs/common');
const { ContactService } = require('./contact.service');

@Controller('contact')
class ContactController {
  constructor(@Inject(ContactService) contactService) {
    this.contactService = contactService;
  }

  @Post()
  create(@Body() body) {
    return this.contactService.create(body);
  }
}

module.exports = { ContactController };
