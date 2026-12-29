const { Controller, Post, Body, Inject, UseGuards } = require('@nestjs/common');
const { ThrottlerGuard } = require('@nestjs/throttler');
const { ContactService } = require('./contact.service');

@Controller('contact')
class ContactController {
  constructor(@Inject(ContactService) contactService) {
    this.contactService = contactService;
  }

  @UseGuards(ThrottlerGuard)
  @Post()
  create(@Body() body) {
    return this.contactService.create(body);
  }
}

module.exports = { ContactController };
