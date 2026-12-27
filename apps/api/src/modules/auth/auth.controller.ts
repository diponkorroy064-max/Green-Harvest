import type { Request, Response } from 'express';
import type { RequestOtpInput, VerifyOtpInput } from './auth.schema.js';
import { requestOtp, verifyOtp } from './auth.service.js';

export async function requestOtpController(req: Request, res: Response): Promise<void> {
  const input = req.validated?.body as RequestOtpInput;
  const result = await requestOtp(input);
  res.status(200).json(result);
}

export async function verifyOtpController(req: Request, res: Response): Promise<void> {
  const input = req.validated?.body as VerifyOtpInput;
  const result = await verifyOtp(input);
  res.status(result.isNewUser ? 201 : 200).json(result);
}
