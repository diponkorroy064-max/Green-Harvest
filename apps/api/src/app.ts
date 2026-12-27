import express, { type Express, type Request, type Response } from 'express';

export function createApp(): Express {
  const app: Express = express();

  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response): void => {
    res.status(200).json({ status: 'ok' });
  });

  return app;
}
