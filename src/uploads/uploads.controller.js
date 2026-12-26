const {
  Controller,
  Post,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Inject,
} = require('@nestjs/common');
const { FileInterceptor } = require('@nestjs/platform-express');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { RolesGuard } = require('../common/roles.guard');
const { Roles } = require('../common/roles.decorator');
const { UploadsService } = require('./uploads.service');

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'staff')
@Controller('admin/uploads')
class UploadsController {
  constructor(@Inject(UploadsService) uploadsService) {
    this.uploadsService = uploadsService;
  }

  @Post('image')
  @UseInterceptors(FileInterceptor('file'))
  upload(@UploadedFile() file, @Query('folder') folder) {
    return this.uploadsService.save(file, folder || 'e-commerce/products');
  }
}

module.exports = { UploadsController };
