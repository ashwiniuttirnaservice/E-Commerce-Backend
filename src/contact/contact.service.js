const { Injectable, BadRequestException, NotFoundException } = require('@nestjs/common');
const { InjectModel } = require('@nestjs/mongoose');

@Injectable()
class ContactService {
  constructor(@InjectModel('ContactMessage') contactMessageModel) {
    this.contactMessageModel = contactMessageModel;
  }

  create({ name, email, message }) {
    if (!name || !email || !message) {
      throw new BadRequestException('Name, email, and message are all required');
    }
    return this.contactMessageModel.create({ name, email, message });
  }

  listAll() {
    return this.contactMessageModel.find().sort({ createdAt: -1 });
  }

  async updateStatus(id, status) {
    const msg = await this.contactMessageModel.findByIdAndUpdate(id, { status }, { new: true });
    if (!msg) throw new NotFoundException('Message not found');
    return msg;
  }
}

module.exports = { ContactService };
