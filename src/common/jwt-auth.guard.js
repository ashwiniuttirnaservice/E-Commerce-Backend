const { Injectable, Inject, UnauthorizedException } = require('@nestjs/common');
const { JwtService } = require('@nestjs/jwt');

@Injectable()
class JwtAuthGuard {
  constructor(@Inject(JwtService) jwtService) {
    this.jwtService = jwtService;
  }

  async canActivate(context) {
    const request = context.switchToHttp().getRequest();
    const token = request.cookies && request.cookies.token;

    if (!token) {
      throw new UnauthorizedException('Not authenticated');
    }

    try {
      const payload = this.jwtService.verify(token);
      request.user = payload;
      return true;
    } catch (err) {
      throw new UnauthorizedException('Invalid or expired session');
    }
  }
}

module.exports = { JwtAuthGuard };
