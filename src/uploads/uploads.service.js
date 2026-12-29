const { Injectable, BadRequestException, InternalServerErrorException, BadGatewayException } = require('@nestjs/common');
const { uploadToAws } = require('./aws-upload.util');

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

@Injectable()
class UploadsService {
  validate(file) {
    if (!file) throw new BadRequestException('No file provided');
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException('Only JPEG, PNG, or WEBP images are allowed');
    }
    if (file.size > MAX_SIZE_BYTES) {
      throw new BadRequestException('Image must be smaller than 5MB');
    }
  }

  async save(file, folderName = 'products') {
    this.validate(file);

    const fileName = `${folderName}_${Date.now()}_${Math.round(Math.random() * 1e6)}`;
    let uploaded;
    try {
      uploaded = await uploadToAws({ file, fileName, folderName });
    } catch {
      throw new BadGatewayException('Image upload failed. Please try again.');
    }
    const url = uploaded?.cdnUrl || uploaded?.fullS3URL;

    if (!url) {
      throw new InternalServerErrorException('Upload succeeded but no file URL was returned');
    }

    return { url, originalName: file.originalname };
  }
}

module.exports = { UploadsService };
