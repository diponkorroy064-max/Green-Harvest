import sharp from 'sharp';
import { AppError } from './app-error.js';

const ALLOWED_IMAGE_FORMATS = new Set(['jpeg', 'png', 'webp', 'avif', 'gif', 'tiff']);
const MAX_DIMENSION_PX = 1200;

export async function processProductImageToWebp(inputBuffer: Buffer): Promise<Buffer> {
  if (inputBuffer.length === 0) {
    throw AppError.badRequest('Uploaded file is empty');
  }

  let format: string | undefined;
  try {
    const metadata = await sharp(inputBuffer).metadata();
    format = metadata.format;
  } catch {
    throw AppError.badRequest('Uploaded file is not a valid image');
  }

  if (!format || !ALLOWED_IMAGE_FORMATS.has(format)) {
    throw AppError.badRequest(
      'Unsupported image format. Allowed: JPEG, PNG, WebP, AVIF, GIF, TIFF',
    );
  }

  try {
    return await sharp(inputBuffer)
      .rotate()
      .resize({
        width: MAX_DIMENSION_PX,
        height: MAX_DIMENSION_PX,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw AppError.badRequest('Failed to process uploaded image');
  }
}
