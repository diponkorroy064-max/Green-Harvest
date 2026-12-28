import type { Request, Response } from 'express';
import { getAdminStatsSummary } from './stats.service.js';

export async function getAdminStatsSummaryController(_req: Request, res: Response): Promise<void> {
  const summary = await getAdminStatsSummary();
  res.status(200).json({ summary });
}
