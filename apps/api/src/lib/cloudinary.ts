import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { env } from '../config/env.js';
import { AppError } from './app-error.js';
import { logger } from './logger.js';

export interface UploadedImageAsset {
  url: string;
  publicId: string;
}

let isConfigured = false;

function ensureCloudinaryConfigured(): void {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw AppError.internal('Cloudinary is not configured');
  }

  if (!isConfigured) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    isConfigured = true;
  }
}

export async function uploadWebpBufferToCloudinary(
  buffer: Buffer,
  folder: string = env.CLOUDINARY_FOLDER,
): Promise<UploadedImageAsset> {
  ensureCloudinaryConfigured();

  return new Promise<UploadedImageAsset>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        format: 'webp',
      },
      (error: unknown, result: UploadApiResponse | undefined) => {
        if (error || !result) {
          logger.error({ cloudinaryError: error }, 'Cloudinary image upload failed');
          reject(
            error instanceof Error ? error : AppError.internal('Failed to upload image to storage'),
          );
          return;
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      },
    );

    stream.end(buffer);
  });
}

export async function deleteCloudinaryAsset(publicId: string): Promise<void> {
  ensureCloudinaryConfigured();

  await cloudinary.uploader.destroy(publicId, {
    resource_type: 'image',
    invalidate: true,
  });
}
