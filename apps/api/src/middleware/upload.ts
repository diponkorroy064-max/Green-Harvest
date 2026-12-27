import type { NextFunction, Request, RequestHandler, Response } from 'express';
import multer from 'multer';
import { AppError } from '../lib/app-error.js';

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: 1,
  },
}).single('image');

export const uploadSingleImage: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  uploader(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(new AppError(400, 'FILE_TOO_LARGE', 'Image file size must not exceed 4 MB'));
        return;
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        next(
          AppError.badRequest(
            'Only one image file is allowed per request under field name "image"',
          ),
        );
        return;
      }
      next(AppError.badRequest(err.message));
      return;
    }

    next(err);
  });
};
