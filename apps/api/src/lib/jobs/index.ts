import { waitUntil } from '@vercel/functions';
import { Queue } from 'bullmq';
import { env } from '../../config/env.js';
import { logger } from '../logger.js';
import { getBullMqConnectionOptions } from '../redis.js';
import { executeJob, registerJobHandler } from './handlers.js';
import type { JobHandler, JobName, JobPayloadMap } from './types.js';

export const JOB_QUEUE_NAME = 'green-harvest-jobs';

let jobQueue: Queue | undefined;

export function getJobQueue(): Queue {
  if (!jobQueue) {
    jobQueue = new Queue(JOB_QUEUE_NAME, {
      connection: getBullMqConnectionOptions(),
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    });
  }
  return jobQueue;
}

export async function enqueue<K extends JobName>(
  name: K,
  payload: JobPayloadMap[K],
): Promise<void> {
  if (env.QUEUE_DRIVER === 'inline') {
    const task = (async (): Promise<void> => {
      try {
        await executeJob(name, payload);
      } catch (err: unknown) {
        logger.error({ err, jobName: name }, 'Inline job execution failed');
      }
    })();

    waitUntil(task);
    return;
  }

  const queue = getJobQueue();
  await queue.add(name, payload);
}

export async function closeJobQueue(): Promise<void> {
  if (jobQueue) {
    await jobQueue.close();
    jobQueue = undefined;
  }
}

export { executeJob, registerJobHandler };
export type { JobHandler, JobName, JobPayloadMap };
