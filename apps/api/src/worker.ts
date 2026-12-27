import { pathToFileURL } from 'node:url';
import { type Job, Worker } from 'bullmq';
import { executeJob, JOB_QUEUE_NAME, type JobName, type JobPayloadMap } from './lib/jobs/index.js';
import { logger } from './lib/logger.js';
import { getBullMqConnectionOptions } from './lib/redis.js';

export function createJobWorker(): Worker {
  const worker = new Worker(
    JOB_QUEUE_NAME,
    async (job: Job): Promise<void> => {
      const name = job.name as JobName;
      await executeJob(name, job.data as JobPayloadMap[typeof name]);
    },
    {
      connection: getBullMqConnectionOptions(),
      concurrency: 5,
    },
  );

  worker.on('completed', (job: Job) => {
    logger.info({ jobId: job.id, jobName: job.name }, 'Worker completed job');
  });

  worker.on('failed', (job: Job | undefined, err: Error) => {
    logger.error({ err, jobId: job?.id, jobName: job?.name }, 'Worker job failed');
  });

  worker.on('error', (err: Error) => {
    logger.error({ err }, 'Worker error');
  });

  return worker;
}

async function main(): Promise<void> {
  const worker = createJobWorker();
  logger.info({ queue: JOB_QUEUE_NAME }, 'BullMQ worker started');

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'Shutting down BullMQ worker');
    await worker.close();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

const isDirectExecution =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  main().catch((err: unknown) => {
    logger.error({ err }, 'BullMQ worker failed to start');
    process.exit(1);
  });
}
