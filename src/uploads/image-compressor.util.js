const fs = require('fs/promises');
const sharp = require('sharp');

// Resize + quality search to land the file under maxSizeKB before it goes out
// over the network to the AWS upload proxy. Non-image files are left untouched.

const DEFAULTS = {
  maxSizeKB: 100,
  // Already-small files are left untouched — re-encoding can't shrink
  // them further and just burns a sharp pass for nothing.
  skipIfUnderKB: 100,
  maxWidth: 1920,
  maxHeight: 1920,
};

const EXT_BY_FORMAT = {
  jpeg: 'jpg',
  webp: 'webp',
  png: 'png',
};

/**
 * @param {string} filePath - path to the file on disk (multer temp file).
 * @param {string} mimeType - original file mimetype.
 * @param {{ maxSizeKB?: number, skipIfUnderKB?: number, maxWidth?: number, maxHeight?: number }} [options]
 * @returns {Promise<{ buffer: Buffer, mimeType: string, extension: string } | null>}
 *   Compressed image, or null if the file isn't a compressible image (in
 *   which case the caller should upload the original untouched).
 */
async function compressImage(filePath, mimeType, options = {}) {
  if (!mimeType?.startsWith('image/') || mimeType === 'image/svg+xml') return null;

  const { maxSizeKB, skipIfUnderKB, maxWidth, maxHeight } = { ...DEFAULTS, ...options };
  const maxBytes = maxSizeKB * 1024;

  const original = await fs.readFile(filePath);
  if (original.length <= skipIfUnderKB * 1024) return null;

  let format = mimeType === 'image/png' ? 'png' : 'jpeg';
  let isLossy = format !== 'png';

  const base = sharp(original).rotate();
  const metadata = await base.metadata();
  let width = metadata.width || maxWidth;
  let height = metadata.height || maxHeight;
  ({ width, height } = fitWithinBounds(width, height, maxWidth, maxHeight));

  let buffer = await encodeUnderCap(base, width, height, format, isLossy, maxBytes);

  // Lossless PNG that's still over budget at full quality — fall back to
  // JPEG before touching pixel dimensions.
  if (!isLossy && buffer.length > maxBytes) {
    format = 'jpeg';
    isLossy = true;
    buffer = await encodeUnderCap(base, width, height, format, isLossy, maxBytes);
  }

  for (
    let pass = 0;
    pass < 20 && buffer.length > maxBytes && !(width <= 120 && height <= 120);
    pass++
  ) {
    width = Math.max(120, Math.round(width * 0.85));
    height = Math.max(120, Math.round(height * 0.85));
    buffer = await encodeUnderCap(base, width, height, format, isLossy, maxBytes);
  }

  return {
    buffer,
    mimeType: `image/${format}`,
    extension: EXT_BY_FORMAT[format],
  };
}

async function encodeUnderCap(base, width, height, format, isLossy, maxBytes) {
  const resized = base.clone().resize(width, height, { fit: 'inside', withoutEnlargement: true });

  if (!isLossy) {
    return resized.png().toBuffer();
  }

  let best = await encodeAt(resized, format, 85);
  if (best.length <= maxBytes) return best;

  let lo = 5;
  let hi = 85;
  for (let i = 0; i < 8; i++) {
    const mid = Math.round((lo + hi) / 2);
    const attempt = await encodeAt(resized, format, mid);
    if (attempt.length > maxBytes) {
      hi = mid - 1;
    } else {
      best = attempt;
      lo = mid;
    }
  }
  return best;
}

function encodeAt(pipeline, format, quality) {
  return format === 'webp'
    ? pipeline.clone().webp({ quality }).toBuffer()
    : pipeline.clone().jpeg({ quality }).toBuffer();
}

function fitWithinBounds(width, height, maxWidth, maxHeight) {
  const ratio = Math.min(1, maxWidth / width, maxHeight / height);
  return { width: Math.round(width * ratio), height: Math.round(height * ratio) };
}

module.exports = { compressImage };
