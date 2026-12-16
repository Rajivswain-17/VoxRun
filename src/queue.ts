import { Queue } from 'bullmq';
import { redisConnection } from './redis.ts';

export const queueName = 'voxrun-research';

export function createQueue() {
  const queue = new Queue<{ runId: string }>(queueName, {
    connection: {
      ...redisConnection,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      commandTimeout: 3000,
    },
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: 1000,
      removeOnFail: 1000,
    },
  });
  queue.on('error', error => console.error('Queue connection', error.message));
  return queue;
}
