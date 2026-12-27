import pino, { type Logger } from 'pino';
import { env } from '../config/env.js';

export const logger: Logger = pino({
  level: env.LOG_LEVEL,
  base: {
    service: 'green-harvest-api',
    env: env.NODE_ENV,
  },
});
