const { Module } = require('@nestjs/common');
const { MulterModule } = require('@nestjs/platform-express');
const { UploadsController } = require('./uploads.controller');
const { UploadsService } = require('./uploads.service');

@Module({
  imports: [MulterModule.register({ dest: './uploads' })],
  controllers: [UploadsController],
  providers: [UploadsService],
  exports: [UploadsService],
})
class UploadsModule {}

module.exports = { UploadsModule };
