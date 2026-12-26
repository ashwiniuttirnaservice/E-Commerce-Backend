const { Module } = require('@nestjs/common');
const { JwtModule } = require('@nestjs/jwt');
const { UsersModule } = require('../users/users.module');
const { AuthService } = require('./auth.service');
const { AuthController } = require('./auth.controller');

@Module({
  imports: [
    UsersModule,
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET || 'dev-secret-change-me',
      signOptions: { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
class AuthModule {}

module.exports = { AuthModule };
