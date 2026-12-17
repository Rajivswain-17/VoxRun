import type { Pool } from 'pg';
import { executeResearch } from './executor.ts';
import { transitionRun } from './run-lifecycle.ts';

// Only the quick, local simulation runs inside this transaction.
// Future network calls will need durable claims and separate checkpoints.
export async function processRun(db: Pool, runId: string, execute = executeResearch) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const claim = await client.query<{ topic: string }>(
      "UPDATE runs SET status = $2 WHERE id = $1 AND status = 'pending' RETURNING topic",
      [runId, transitionRun('pending', 'running')],
    );
    const run = claim.rows[0];
    if (!run) {
      await client.query('ROLLBACK');
      return null;
    }

    const result = await execute(run.topic);
    const completed = await client.query(
      "UPDATE runs SET status = $2 WHERE id = $1 AND status = 'running'",
      [runId, transitionRun('running', 'completed')],
    );
    if (completed.rowCount !== 1) throw new Error('Run could not be completed');
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
