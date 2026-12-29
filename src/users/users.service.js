const { Injectable, NotFoundException, BadRequestException } = require('@nestjs/common');
const { InjectModel } = require('@nestjs/mongoose');
const bcrypt = require('bcrypt');

const SALT_ROUNDS = 10;

@Injectable()
class UsersService {
  constructor(@InjectModel('User') userModel) {
    this.userModel = userModel;
  }

  findByEmail(email) {
    return this.userModel.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  }

  findById(id) {
    return this.userModel.findById(id);
  }

  create(data) {
    return this.userModel.create(data);
  }

  async updateProfile(id, data) {
    const user = await this.userModel.findByIdAndUpdate(
      id,
      { $set: { name: data.name, phone: data.phone } },
      { new: true },
    );
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async setPasswordHash(id, passwordHash) {
    const user = await this.userModel.findByIdAndUpdate(id, { passwordHash }, { new: true });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async changePassword(id, currentPassword, newPassword) {
    const user = await this.userModel.findById(id).select('+passwordHash');
    if (!user) throw new NotFoundException('User not found');

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) throw new BadRequestException('Current password is incorrect');

    user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await user.save();
    return { success: true };
  }

  list(filter = {}) {
    return this.userModel.find(filter).sort({ createdAt: -1 });
  }

  async setStatus(id, status) {
    const user = await this.userModel.findByIdAndUpdate(id, { status }, { new: true });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}

module.exports = { UsersService };
