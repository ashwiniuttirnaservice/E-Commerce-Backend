const { Controller, Get, Patch, Body, UseGuards, Inject } = require('@nestjs/common');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { CurrentUser } = require('../common/current-user.decorator');
const { UsersService } = require('./users.service');

@Controller('users')
class UsersController {
  constructor(@Inject(UsersService) usersService) {
    this.usersService = usersService;
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async me(@CurrentUser() user) {
    const full = await this.usersService.findById(user.sub);
    return { id: full._id, name: full.name, email: full.email, phone: full.phone, role: full.role };
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me')
  async updateMe(@CurrentUser() user, @Body() body) {
    const updated = await this.usersService.updateProfile(user.sub, body);
    return { id: updated._id, name: updated.name, phone: updated.phone };
  }
}

module.exports = { UsersController };
