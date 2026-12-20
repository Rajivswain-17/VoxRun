import { Worker } from 'bullmq';
import { db } from './db.ts';
import { processRun } from './process-run.ts';
import { queueName } from './queue.ts';
import { redisConnection } from './redis.ts';

const worker = new Worker<{ runId: string }>(queueName, async job => {
  const { runId } = job.data;
  const result = await processRun(db, runId);
  if (!result) {
    console.log(runId, 'skipped (no pending run)');
    return;
  }
  const steps = result.steps.map(step => step.name);
  console.log(runId, 'simulation completed', steps.join(' -> '));
  return { steps };
}, { connection: { ...redisConnection, maxRetriesPerRequest: null } });

worker.on('error', error => console.error('Worker error', error.message));
worker.on('failed', (job, error) => console.error('Attempt failed', job?.id, error.message));
worker.on('ready', () => console.log('Worker ready', queueName));

async function shutdown() {
  await worker.close();
  await db.end();
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
