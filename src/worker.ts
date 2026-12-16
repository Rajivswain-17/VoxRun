import { Worker } from 'bullmq';
import { db } from './db.ts';
import { queueName } from './queue.ts';
import { redisConnection } from './redis.ts';

const worker = new Worker<{ runId: string }>(queueName, async job => {
  const { runId } = job.data;
  // The entire simulated task is one database write. Only one delivery can win.
  const result = await db.query(
    "UPDATE runs SET status = 'completed' WHERE id = $1 AND status = 'pending'",
    [runId],
  );
  console.log(runId, result.rowCount ? 'simulation completed' : 'skipped (no pending run)');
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
