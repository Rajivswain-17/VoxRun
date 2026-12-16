import { createQueue } from '../src/queue.ts';
import { publishNext } from '../src/dispatch.ts';

// Test-only crash at the boundary between Redis acknowledgement and SQL acknowledgement.
const queue = createQueue();
await queue.waitUntilReady();
await publishNext({
  async add(...args) {
    await queue.add(...args);
    process.exit(42);
  },
});
throw new Error('Expected a pending dispatch');
