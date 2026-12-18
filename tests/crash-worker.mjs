import { Worker } from 'bullmq';
import { db } from '../src/db.ts';
import { simulatedHandlers } from '../src/executor.ts';
import { processRun } from '../src/process-run.ts';
import { queueName } from '../src/queue.ts';
import { redisConnection } from '../src/redis.ts';

// Test-only process. Step three is committed and step four has no result yet.
new Worker(queueName + '-recovery', job => processRun(db, job.data.runId, {
  ...simulatedHandlers,
  summarize: () => process.exit(43),
}), { connection: redisConnection, lockDuration: 2000, stalledInterval: 500 });
