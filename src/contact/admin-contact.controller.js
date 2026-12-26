const { Controller, Get, Patch, Param, Body, UseGuards, Inject } = require('@nestjs/common');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { RolesGuard } = require('../common/roles.guard');
const { Roles } = require('../common/roles.decorator');
const { ContactService } = require('./contact.service');

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'staff')
@Controller('admin/contact-messages')
class AdminContactController {
  constructor(@Inject(ContactService) contactService) {
    this.contactService = contactService;
  }

  @Get()
  list() {
    return this.contactService.listAll();
  }

  @Patch(':id/status')
  updateStatus(@Param('id') id, @Body() body) {
    return this.contactService.updateStatus(id, body.status);
  }
}

module.exports = { AdminContactController };
