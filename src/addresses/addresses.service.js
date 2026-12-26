const { Injectable, NotFoundException, ForbiddenException } = require('@nestjs/common');
const { InjectModel } = require('@nestjs/mongoose');

@Injectable()
class AddressesService {
  constructor(@InjectModel('Address') addressModel) {
    this.addressModel = addressModel;
  }

  listForUser(userId) {
    return this.addressModel.find({ userId }).sort({ isDefault: -1, createdAt: -1 });
  }

  async create(userId, data) {
    if (data.isDefault) {
      await this.addressModel.updateMany({ userId }, { isDefault: false });
    }
    return this.addressModel.create({ ...data, userId });
  }

  async update(userId, id, data) {
    const address = await this.addressModel.findOne({ _id: id, userId });
    if (!address) throw new NotFoundException('Address not found');

    if (data.isDefault) {
      await this.addressModel.updateMany({ userId }, { isDefault: false });
    }
    Object.assign(address, data);
    return address.save();
  }

  async remove(userId, id) {
    const result = await this.addressModel.deleteOne({ _id: id, userId });
    if (result.deletedCount === 0) throw new NotFoundException('Address not found');
    return { success: true };
  }

  async findOwned(userId, id) {
    const address = await this.addressModel.findOne({ _id: id, userId });
    if (!address) throw new ForbiddenException('Address does not belong to this account');
    return address;
  }
}

module.exports = { AddressesService };
