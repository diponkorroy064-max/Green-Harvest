import type { Request, Response } from 'express';
import { AppError } from '../../lib/app-error.js';
import type {
  CreateFarmerProfileInput,
  FarmerProfileIdParams,
  RejectFarmerProfileInput,
} from './farmers.schema.js';
import {
  approveFarmerProfile,
  createOwnFarmerProfile,
  getOwnFarmerProfile,
  listPendingFarmerProfiles,
  rejectFarmerProfile,
} from './farmers.service.js';

export async function createOwnProfileController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  const input = req.validated?.body as CreateFarmerProfileInput;
  const profile = await createOwnFarmerProfile(req.auth.userId, input);
  res.status(201).json({ profile });
}

export async function getOwnProfileController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  const profile = await getOwnFarmerProfile(req.auth.userId);
  res.status(200).json({ profile });
}

export async function listPendingProfilesController(_req: Request, res: Response): Promise<void> {
  const profiles = await listPendingFarmerProfiles();
  res.status(200).json({ profiles });
}

export async function approveProfileController(req: Request, res: Response): Promise<void> {
  const { id } = req.validated?.params as FarmerProfileIdParams;
  const profile = await approveFarmerProfile(id);
  res.status(200).json({ profile });
}

export async function rejectProfileController(req: Request, res: Response): Promise<void> {
  const { id } = req.validated?.params as FarmerProfileIdParams;
  const input = req.validated?.body as RejectFarmerProfileInput;
  const profile = await rejectFarmerProfile(id, input);
  res.status(200).json({ profile });
}
