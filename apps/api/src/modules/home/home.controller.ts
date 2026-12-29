import type { Request, Response } from 'express';
import type { HomeQuery } from './home.schema.js';
import { getHomeData } from './home.service.js';

export async function getHomeController(req: Request, res: Response): Promise<void> {
  const query = (req.validated?.query as HomeQuery | undefined) ?? {};
  const data = await getHomeData(query);
  res.status(200).json(data);
}
