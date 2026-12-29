const { Controller, Post, Body, Res, HttpCode, BadRequestException, Inject, UseGuards } = require('@nestjs/common');
const { ThrottlerGuard } = require('@nestjs/throttler');
const { AuthService } = require('./auth.service');

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === 'true',
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

function assertRequired(body, fields) {
  for (const field of fields) {
    if (!body || !body[field]) {
      throw new BadRequestException(`${field} is required`);
    }
  }
}

@Controller('auth')
class AuthController {
  constructor(@Inject(AuthService) authService) {
    this.authService = authService;
  }

  @UseGuards(ThrottlerGuard)
  @Post('register')
  async register(@Body() body, @Res({ passthrough: true }) res) {
    assertRequired(body, ['name', 'email', 'password']);
    const { token, user } = await this.authService.register(body);
    res.cookie('token', token, cookieOptions());
    return { user };
  }

  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(200)
  async login(@Body() body, @Res({ passthrough: true }) res) {
    assertRequired(body, ['email', 'password']);
    const { token, user } = await this.authService.login(body);
    res.cookie('token', token, cookieOptions());
    return { user };
  }

  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res) {
    res.clearCookie('token');
    return { success: true };
  }
}

module.exports = { AuthController };
