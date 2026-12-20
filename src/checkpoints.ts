import type { PoolClient } from 'pg';
import { InvalidOutput, type PlannedStep } from './executor.ts';
import { transitionRun } from './run-lifecycle.ts';

export class TemporaryStepError extends Error {}
const maxAttempts = 3;

type Outcome =
  | { kind: 'skip' }
  | { kind: 'retry'; delay: number }
  | { kind: 'failed'; reason: string }
  | { kind: 'saved' | 'reused'; output: string };

// The caller owns one transaction per attempt. Lock the run before reading its steps.
export async function attemptStep(
  client: PoolClient, runId: string, step: PlannedStep, input: string,
  version: number, perform: () => Promise<string>, last: boolean,
): Promise<Outcome> {
  const run = await client.query('SELECT status FROM runs WHERE id = $1 FOR UPDATE', [runId]);
  const status = run.rows[0]?.status;
  if (status === 'pending') {
    await client.query('UPDATE runs SET status = $2 WHERE id = $1',
      [runId, transitionRun('pending', 'running')]);
  } else if (status !== 'running') {
    return { kind: 'skip' };
  }

  async function finish(state: 'completed' | 'failed') {
    await client.query('UPDATE runs SET status = $2 WHERE id = $1',
      [runId, transitionRun('running', state)]);
  }

  const saved = await client.query(`
    SELECT step_order, step_name, input, output, status, attempts,
           ceil(extract(epoch FROM (retry_at - clock_timestamp())) * 1000) AS wait_ms
    FROM run_steps WHERE run_id = $1 AND (step_order = $2 OR step_name = $3)
  `, [runId, step.order, step.name]);
  const row = saved.rows[0];
  const matches = row && saved.rowCount === 1 && row.step_order === step.order
    && row.step_name === step.name && row.input?.version === version && row.input?.value === input;

  if (matches && row.status === 'completed' && typeof row.output === 'string' && row.output.trim()) {
    if (last) await finish('completed');
    return { kind: 'reused', output: row.output };
  }

  // A previous plan or corrupt output must never silently feed the next handler.
  if (row && (!matches || row.status !== 'pending' || row.attempts >= maxAttempts)) {
    await finish('failed');
    return { kind: 'failed', reason: 'incompatible checkpoint' };
  }
  if (Number(row?.wait_ms) > 0) return { kind: 'retry', delay: Number(row.wait_ms) };

  const started = await client.query(`
    INSERT INTO run_steps (run_id, step_name, step_order, input, status, attempts, started_at)
    VALUES ($1, $2, $3, $4, 'running', 1, clock_timestamp())
    ON CONFLICT (run_id, step_name) DO UPDATE
    SET status = 'running', attempts = run_steps.attempts + 1,
        started_at = clock_timestamp(), retry_at = NULL
    RETURNING id, attempts
  `, [runId, step.name, step.order, { version, value: input }]);
  const { id, attempts } = started.rows[0];

  // Catch handler errors only. Database errors must roll the whole attempt back.
  let output: string;
  try {
    output = await perform();
  } catch (error) {
    const temporary = error instanceof TemporaryStepError;
    const retry = temporary && attempts < maxAttempts;
    const delay = 1000 * 2 ** (attempts - 1);
    // Persist only controlled labels. Provider errors may contain private inputs.
    const reason = temporary ? (retry ? 'temporary failure' : 'retry limit reached')
      : error instanceof InvalidOutput ? 'invalid output' : 'permanent failure';
    await client.query(`
      UPDATE run_steps SET status = $2, error = $3,
        retry_at = clock_timestamp() + $4::integer * interval '1 millisecond'
      WHERE id = $1
    `, [id, retry ? 'pending' : 'failed', reason, retry ? delay : null]);
    if (retry) return { kind: 'retry', delay };
    await finish('failed');
    return { kind: 'failed', reason };
  }

  await client.query(`
    UPDATE run_steps SET status = 'completed', output = to_jsonb($2::text),
      completed_at = clock_timestamp(), error = NULL WHERE id = $1
  `, [id, output]);
  if (last) await finish('completed');
  return { kind: 'saved', output };
}
