import type { NextFunction, Request, Response } from 'express';
import { isDemoAdminEmail } from '../../config/demo.js';
import type {
  ContactMessageIdParams,
  CreateContactMessageInput,
  ListContactMessagesQuery,
} from './contact.schema.js';
import {
  getContactMessageById,
  listContactMessages,
  resolveContactMessage,
  submitContactMessage,
} from './contact.service.js';

export async function submitContactMessageController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.validated?.body as CreateContactMessageInput;
    const result = await submitContactMessage(body);

    res.status(201).json({
      message: 'Your message has been received.',
      ...(result.id !== null ? { id: result.id } : {}),
    });
  } catch (err: unknown) {
    next(err);
  }
}

export async function listContactMessagesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.validated?.query as ListContactMessagesQuery;
    const maskSensitive = isDemoAdminEmail(req.auth?.email ?? '');
    const result = await listContactMessages(query, { maskSensitive });
    res.status(200).json(result);
  } catch (err: unknown) {
    next(err);
  }
}

export async function getContactMessageByIdController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.validated?.params as ContactMessageIdParams;
    const maskSensitive = isDemoAdminEmail(req.auth?.email ?? '');
    const contactMessage = await getContactMessageById(id, { maskSensitive });
    res.status(200).json({ contactMessage });
  } catch (err: unknown) {
    next(err);
  }
}

export async function resolveContactMessageController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.validated?.params as ContactMessageIdParams;
    const contactMessage = await resolveContactMessage(id);
    res.status(200).json({ contactMessage });
  } catch (err: unknown) {
    next(err);
  }
}
