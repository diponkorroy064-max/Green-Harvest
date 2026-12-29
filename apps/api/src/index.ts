import app from './app.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';

if (!process.env.VERCEL) {
  app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, `API listening on http://localhost:${env.PORT}`);
  });
}

export default app;
