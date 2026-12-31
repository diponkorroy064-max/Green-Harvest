import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express, type Request, type RequestHandler, type Response } from 'express';
import helmetModule from 'helmet';
import { env } from './config/env.js';
import { verifyAllowedOrigin } from './middleware/csrf-origin.js';
import { blockDemoAdminWrites } from './middleware/demo-readonly.js';
import { errorHandler } from './middleware/error-handler.js';
import { notFoundHandler } from './middleware/not-found.js';
import { addressesRouter } from './modules/addresses/addresses.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { catalogRouter } from './modules/catalog/catalog.routes.js';
import { categoriesRouter } from './modules/categories/categories.routes.js';
import { citiesRouter } from './modules/cities/cities.routes.js';
import { contactRouter } from './modules/contact/contact.routes.js';
import { docsRouter } from './modules/docs/docs.routes.js';
import { farmersRouter } from './modules/farmers/farmers.routes.js';
import { homeRouter } from './modules/home/home.routes.js';
import { ordersRouter } from './modules/orders/orders.routes.js';
import { payoutsRouter } from './modules/payouts/payouts.routes.js';
import { productsRouter } from './modules/products/products.routes.js';
import { reviewsRouter } from './modules/reviews/reviews.routes.js';
import { statsRouter } from './modules/stats/stats.routes.js';

type HelmetFactory = () => RequestHandler;

function createHelmetMiddleware(): RequestHandler {
  const mod = helmetModule as unknown as HelmetFactory | { default: HelmetFactory };
  const fn = typeof mod === 'function' ? mod : mod.default;
  return fn();
}

export function createApp(): Express {
  const app: Express = express();

  app.set('trust proxy', 1);

  app.use(createHelmetMiddleware());
  app.use(
    cors({
      origin: env.CORS_ORIGINS,
      credentials: true,
    }),
  );
  app.use(cookieParser());
  app.use(express.json());
  app.use(verifyAllowedOrigin);
  app.use(blockDemoAdminWrites);

  app.get('/api/health', (_req: Request, res: Response): void => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/docs', docsRouter);

  app.use('/api/auth', authRouter);
  app.use('/api/addresses', addressesRouter);
  app.use('/api/catalog', catalogRouter);
  app.use('/api/cities', citiesRouter);
  app.use('/api/categories', categoriesRouter);
  app.use('/api/contact', contactRouter);
  app.use('/api/farmers', farmersRouter);
  app.use('/api/home', homeRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/payouts', payoutsRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/reviews', reviewsRouter);
  app.use('/api/stats', statsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app: Express = createApp();
export default app;
