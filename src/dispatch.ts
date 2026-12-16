import { db } from './db.ts';
import type { createQueue } from './queue.ts';

// Claim one row without holding a database transaction open during network I/O.
export async function publishNext(queue: ReturnType<typeof createQueue>) {
  const result = await db.query(`
    UPDATE outbox SET attempts = attempts + 1, available_at = now() + interval '5 seconds'
    WHERE id = (
      SELECT id FROM outbox WHERE published_at IS NULL AND available_at <= now()
      ORDER BY available_at, id LIMIT 1 FOR UPDATE SKIP LOCKED
    )
    RETURNING id, run_id, attempts
  `);
  const row = result.rows[0];
  if (!row) return false;

  console.log('Dispatch', row.id, 'run', row.run_id, 'attempt', row.attempts);
  await queue.add('research', { runId: row.run_id }, { jobId: row.id });

  // A delayed reply from an expired claim cannot acknowledge a newer attempt.
  const ack = await db.query(`
    UPDATE outbox SET published_at = now()
    WHERE id = $1 AND attempts = $2 AND available_at > now() AND published_at IS NULL
  `, [row.id, row.attempts]);
  if (ack.rowCount) console.log('Published', row.id);
  return true;
}
