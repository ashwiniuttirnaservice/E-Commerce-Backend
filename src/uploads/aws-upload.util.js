const FormData = require('form-data');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { compressImage } = require('./image-compressor.util');

const mimeToExt = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
  'application/pdf': 'pdf',
};

/**
 * Uploads a multer temp file to the shared Uttirna AWS S3 upload proxy and
 * returns its public URL. Images are compressed first (see image-compressor.util.js)
 * so the payload sent over the network is small. The local temp file is always
 * cleaned up afterwards, success or failure.
 */
async function uploadToAws({ file, fileName, folderName }) {
  try {
    if (!file?.path) throw new Error('No file path provided');

    let detectedExt =
      mimeToExt[file.mimetype] ||
      path.extname(file.originalname || '').replace('.', '') ||
      'bin';

    const compressed = await compressImage(file.path, file.mimetype);

    let uploadBody;
    let contentType = file.mimetype || 'application/octet-stream';
    if (compressed) {
      uploadBody = compressed.buffer;
      contentType = compressed.mimeType;
      detectedExt = compressed.extension;
    } else {
      uploadBody = fs.createReadStream(file.path);
    }

    const formData = new FormData();

    formData.append('fileName', fileName);
    formData.append('folderName', `uploads/${folderName}`);
    formData.append('fileExtension', detectedExt);
    formData.append('uploadFile', uploadBody, {
      filename: file.originalname || `${fileName}.${detectedExt}`,
      contentType,
    });
    formData.append('extras', JSON.stringify({ appId: 1 }));

    const headers = formData.getHeaders();
    const response = await axios.post(
      'https://aws-upload.uttirna.in/api/aws/upload',
      formData,
      {
        headers,
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
      },
    );

    return response.data?.data;
  } catch (error) {
    console.error('AWS Upload Error:', error.response?.data || error.message);
    throw new Error('Failed to upload file to AWS');
  } finally {
    if (file?.path && fs.existsSync(file.path)) {
      try {
        fs.unlinkSync(file.path);
      } catch (cleanupError) {
        console.error('Failed to delete temp file:', cleanupError.message);
      }
    }
  }
}

module.exports = { uploadToAws };
