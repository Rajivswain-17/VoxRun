import { setTimeout as sleep } from 'node:timers/promises';
import { db } from './db.ts';
import { publishNext } from './dispatch.ts';
import { createQueue } from './queue.ts';

const queue = createQueue();
let stopping = false;
process.once('SIGINT', () => { stopping = true; });
process.once('SIGTERM', () => { stopping = true; });

while (!stopping) {
  try {
    if (!await publishNext(queue)) await sleep(250);
  } catch (error) {
    // Unacknowledged rows become eligible again after the claim expires.
    console.error('Relay retry pending', error instanceof Error ? error.message : 'unknown error');
    await sleep(1000);
  }
}
await queue.close();
await db.end();
