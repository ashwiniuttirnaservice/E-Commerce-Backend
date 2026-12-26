const { Injectable, Inject, ConflictException, UnauthorizedException, ForbiddenException } = require('@nestjs/common');
const bcrypt = require('bcrypt');
const { JwtService } = require('@nestjs/jwt');
const { UsersService } = require('../users/users.service');

const SALT_ROUNDS = 10;

@Injectable()
class AuthService {
  constructor(@Inject(UsersService) usersService, @Inject(JwtService) jwtService) {
    this.usersService = usersService;
    this.jwtService = jwtService;
  }

  async register({ name, email, password, phone }) {
    const existing = await this.usersService.findByEmail(email);
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await this.usersService.create({ name, email, passwordHash, phone, role: 'customer' });
    return this.issueToken(user);
  }

  async login({ email, password }) {
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.status === 'blocked') {
      throw new ForbiddenException('This account has been blocked');
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.issueToken(user);
  }

  issueToken(user) {
    const payload = { sub: user._id.toString(), role: user.role, email: user.email };
    const token = this.jwtService.sign(payload);
    return {
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    };
  }
}

module.exports = { AuthService };
