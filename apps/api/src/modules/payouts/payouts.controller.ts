import type { Request, Response } from 'express';
import { AppError } from '../../lib/app-error.js';
import type {
  CreatePayoutInput,
  ListPayoutsQuery,
  MarkPayoutPaidInput,
  PayoutIdParams,
} from './payouts.schema.js';
import {
  createFarmerPayout,
  getFarmerEarningsSummary,
  listAllPayouts,
  markPayoutPaid,
} from './payouts.service.js';

export async function createPayoutController(req: Request, res: Response): Promise<void> {
  const input = req.validated?.body as CreatePayoutInput;
  const payout = await createFarmerPayout(input);
  res.status(201).json({ payout });
}

export async function markPayoutPaidController(req: Request, res: Response): Promise<void> {
  const { id } = req.validated?.params as PayoutIdParams;
  const input = (req.validated?.body as MarkPayoutPaidInput | undefined) ?? {};
  const payout = await markPayoutPaid(id, input);
  res.status(200).json({ payout });
}

export async function listPayoutsController(req: Request, res: Response): Promise<void> {
  const query = (req.validated?.query as ListPayoutsQuery | undefined) ?? {};
  const payouts = await listAllPayouts(query);
  res.status(200).json({ payouts });
}

export async function getFarmerEarningsController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  const summary = await getFarmerEarningsSummary(req.auth.userId);
  res.status(200).json(summary);
}
