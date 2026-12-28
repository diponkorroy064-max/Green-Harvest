import type { Request, Response } from 'express';
import { AppError } from '../../lib/app-error.js';
import type { CreateReviewInput } from './reviews.schema.js';
import { createReview } from './reviews.service.js';

export async function createReviewController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }

  const input = req.validated?.body as CreateReviewInput;
  const review = await createReview(req.auth.userId, input);
  res.status(201).json({ review });
}
