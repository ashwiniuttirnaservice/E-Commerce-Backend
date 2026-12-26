const { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards, Inject } = require('@nestjs/common');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { CurrentUser } = require('../common/current-user.decorator');
const { AddressesService } = require('./addresses.service');

@UseGuards(JwtAuthGuard)
@Controller('addresses')
class AddressesController {
  constructor(@Inject(AddressesService) addressesService) {
    this.addressesService = addressesService;
  }

  @Get()
  list(@CurrentUser() user) {
    return this.addressesService.listForUser(user.sub);
  }

  @Post()
  create(@CurrentUser() user, @Body() body) {
    return this.addressesService.create(user.sub, body);
  }

  @Patch(':id')
  update(@CurrentUser() user, @Param('id') id, @Body() body) {
    return this.addressesService.update(user.sub, id, body);
  }

  @Delete(':id')
  remove(@CurrentUser() user, @Param('id') id) {
    return this.addressesService.remove(user.sub, id);
  }
}

module.exports = { AddressesController };
