import { setTimeout as sleep } from 'node:timers/promises';
import { UnrecoverableError } from 'bullmq';
import type { Pool } from 'pg';
import { attemptStep } from './checkpoints.ts';
import { executeResearch, type StepHandlers, type StepRunner } from './executor.ts';

class RunStopped extends Error {}

export async function processRun(db: Pool, runId: string, handlers?: StepHandlers) {
  const run = await db.query(
    "SELECT topic FROM runs WHERE id = $1 AND status IN ('pending', 'running')", [runId],
  );
  if (!run.rows.length) return null;

  const runStep: StepRunner = async (step, input, version, perform, last) => {
    while (true) {
      const client = await db.connect();
      let result;
      try {
        await client.query('BEGIN');
        result = await attemptStep(client, runId, step, input, version, perform, last);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }

      // Never sleep or tell BullMQ about a permanent failure before commit.
      if (result.kind === 'retry') {
        await sleep(result.delay);
        continue;
      }
      if (result.kind === 'skip') throw new RunStopped();
      if (result.kind === 'failed') {
        throw new UnrecoverableError(`${step.name}: ${result.reason}`);
      }
      console.log(runId, step.name, result.kind);
      return result.output;
    }
  };

  try {
    return await executeResearch(run.rows[0].topic, handlers, runStep);
  } catch (error) {
    if (error instanceof RunStopped) return null;
    throw error;
  }
}
