import type { Request, Response } from 'express';
import { AppError } from '../../lib/app-error.js';
import type {
  AddressIdParams,
  CreateAddressInput,
  UpdateAddressInput,
} from './addresses.schema.js';
import {
  createConsumerAddress,
  deleteConsumerAddress,
  getConsumerAddressById,
  listConsumerAddresses,
  updateConsumerAddress,
} from './addresses.service.js';

export async function listAddressesController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  const addresses = await listConsumerAddresses(req.auth.userId);
  res.status(200).json({ addresses });
}

export async function getAddressController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  const { id } = req.validated?.params as AddressIdParams;
  const address = await getConsumerAddressById(req.auth.userId, id);
  res.status(200).json({ address });
}

export async function createAddressController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  const input = req.validated?.body as CreateAddressInput;
  const address = await createConsumerAddress(req.auth.userId, input);
  res.status(201).json({ address });
}

export async function updateAddressController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  const { id } = req.validated?.params as AddressIdParams;
  const input = req.validated?.body as UpdateAddressInput;
  const address = await updateConsumerAddress(req.auth.userId, id, input);
  res.status(200).json({ address });
}

export async function deleteAddressController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  const { id } = req.validated?.params as AddressIdParams;
  const result = await deleteConsumerAddress(req.auth.userId, id);
  res.status(200).json(result);
}
