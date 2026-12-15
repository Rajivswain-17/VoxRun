import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Redis } from 'ioredis';
import { redisConnection } from './redis.ts';

const redis = new Redis({
  ...redisConnection,
  // A one-off check should fail quickly if Docker is offline.
  retryStrategy: () => null,
  connectTimeout: 3000,
  commandTimeout: 3000,
});
redis.on('error', (error) => console.error('Redis connection failed', error.message));

const key = `voxrun:check:${randomUUID()}`;
try {
  assert.equal(await redis.ping(), 'PONG');
  console.log('PING → PONG');

  // Redis expires the sample automatically if this process stops early.
  await redis.set(key, 'pending', 'EX', 60);
  assert.equal(await redis.get(key), 'pending');
  console.log('SET → GET returned pending');

  assert.equal(await redis.del(key), 1);
  assert.equal(await redis.get(key), null);
  console.log('DEL → sample removed');
} finally {
  redis.disconnect();
}
