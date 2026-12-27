import type { ConnectionOptions } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from './logger.js';

function isTlsRedisUrl(url: string): boolean {
  return url.trim().toLowerCase().startsWith('rediss://');
}

export interface CreateRedisOptions {
  lazyConnect?: boolean;
}

export function createRedisClient(
  url: string = env.REDIS_URL,
  options: CreateRedisOptions = {},
): Redis {
  const client = new Redis(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    ...(isTlsRedisUrl(url) ? { tls: {} } : {}),
    ...(options.lazyConnect !== undefined ? { lazyConnect: options.lazyConnect } : {}),
  });

  client.on('error', (err: Error) => {
    logger.error({ err }, 'Redis client error');
  });

  return client;
}

export function getBullMqConnectionOptions(url: string = env.REDIS_URL): ConnectionOptions {
  return {
    url,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    ...(isTlsRedisUrl(url) ? { tls: {} } : {}),
  };
}

const globalForRedis = globalThis as unknown as {
  redis?: Redis;
};

export const redis: Redis =
  globalForRedis.redis ?? createRedisClient(env.REDIS_URL, { lazyConnect: true });

if (env.NODE_ENV !== 'production') {
  globalForRedis.redis = redis;
}
