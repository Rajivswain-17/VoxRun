import assert from 'node:assert/strict';
import { once } from 'node:events';
import { Queue, UnrecoverableError, Worker } from 'bullmq';
import { TemporaryStepError } from '../src/checkpoints.ts';
import { simulatedHandlers } from '../src/executor.ts';
import { processRun } from '../src/process-run.ts';

// These fixtures use the dispatch test's disposable database and Redis ports.
// Import the connection settings after that test has selected the ports.
export async function verifyRecovery(t, { db, queue: dispatch, start, until }) {
  const { redisConnection } = await import('../src/redis.ts');
  // BullMQ shares a stall-check timer per queue. Keep the faster test clock isolated.
  const queue = new Queue(dispatch.name + '-recovery', {
    connection: redisConnection, defaultJobOptions: dispatch.opts.defaultJobOptions,
  });
  t.after(() => queue.close());
  async function create() {
    const run = await db.query("INSERT INTO runs (topic) VALUES ('Solar energy in India') RETURNING id");
    return run.rows[0].id;
  }
  async function inspect(id) {
    const run = await db.query('SELECT status FROM runs WHERE id = $1', [id]);
    const rows = await db.query(`
      SELECT step_name, status, attempts, input, output, error, retry_at, xmin::text AS revision
      FROM run_steps WHERE run_id = $1 ORDER BY step_order
    `, [id]);
    return { status: run.rows[0].status, steps: rows.rows };
  }

  await t.test('a new worker resumes the stalled job after three committed outputs', async () => {
    const runId = await create();
    const job = await queue.add('research', { runId });
    const child = start('tests/crash-worker.mjs');
    const [code] = await once(child, 'exit', { signal: AbortSignal.timeout(20000) });
    assert.equal(code, 43);
    const before = await inspect(runId);
    assert.equal(before.status, 'running');
    assert.deepEqual(before.steps.map(s => s.step_name), ['search', 'extract', 'analyze']);
    assert.ok(before.steps.every(s => s.status === 'completed' && s.output));

    const calls = [];
    const handlers = Object.fromEntries(Object.entries(simulatedHandlers).map(([name, handler]) =>
      [name, input => { calls.push(name); return handler(input); }]));
    const worker = new Worker(queue.name, job => processRun(db, job.data.runId, handlers).then(() => undefined),
      { connection: redisConnection, stalledInterval: 500 });
    try {
      await until(async () => await job.getState() === 'completed', 'redelivery after worker exit');
      const after = await inspect(runId);
      assert.equal(after.status, 'completed');
      assert.deepEqual(calls, ['summarize', 'generate_report']);
      assert.deepEqual(after.steps.slice(0, 3), before.steps);
      assert.equal(after.steps[3].input.value, before.steps[2].output);
      assert.match(after.steps[4].output, /Solar energy in India/);
      console.log('Restart evidence', runId, job.id, before.steps.length, calls, after.status);
      assert.equal(await processRun(db, runId), null);
      assert.deepEqual(await inspect(runId), after);
    } finally {
      await worker.close();
    }
  });

  await t.test('a rejected checkpoint write preserves earlier results and rolls back the attempt', async () => {
    const id = await create();
    await db.query(`ALTER TABLE run_steps ADD CONSTRAINT reject_analysis
      CHECK (step_name <> 'analyze' OR status <> 'completed') NOT VALID`);
    try {
      await assert.rejects(processRun(db, id), { code: '23514', constraint: 'reject_analysis' });
    } finally {
      await db.query('ALTER TABLE run_steps DROP CONSTRAINT reject_analysis');
    }
    const partial = await inspect(id);
    assert.equal(partial.status, 'running');
    assert.deepEqual(partial.steps.map(s => s.step_name), ['search', 'extract']);
    await processRun(db, id);
    const final = await inspect(id);
    assert.equal(final.status, 'completed');
    assert.deepEqual(final.steps.slice(0, 2), partial.steps);
  });

  await t.test('duplicate delivery during backoff respects the saved deadline', async () => {
    const id = await create();
    const times = [];
    const handlers = {
      ...simulatedHandlers,
      search: topic => {
        times.push(Date.now());
        if (times.length === 1) throw new TemporaryStepError();
        return simulatedHandlers.search(topic);
      },
    };
    const first = processRun(db, id, handlers);
    await until(async () => (await inspect(id)).steps[0]?.retry_at, 'retry before duplicate');
    const results = await Promise.all([first, processRun(db, id, handlers)]);
    assert.equal(results.filter(Boolean).length, 1);
    assert.equal(times.length, 2);
    assert.ok(times[1] - times[0] >= 980);
    const final = await inspect(id);
    assert.equal(final.status, 'completed');
    assert.deepEqual(final.steps.map(s => s.attempts), [2, 1, 1, 1, 1]);
  });

  await t.test('temporary errors back off twice and then recover', async () => {
    const id = await create();
    const times = [];
    const done = processRun(db, id, {
      ...simulatedHandlers,
      extract: input => {
        times.push(Date.now());
        if (times.length < 3) throw new TemporaryStepError('fixture');
        return simulatedHandlers.extract(input);
      },
    });
    await until(async () => (await inspect(id)).steps[1]?.retry_at, 'saved retry deadline');
    await done;
    const after = await inspect(id);
    assert.equal(after.status, 'completed');
    assert.deepEqual(after.steps.map(s => s.attempts), [1, 3, 1, 1, 1]);
    assert.equal(after.steps[1].error, null);
    assert.equal(after.steps[1].retry_at, null);
    const delays = [times[1] - times[0], times[2] - times[1]];
    console.log('Retry gaps (ms)', delays);
    assert.ok(delays[0] >= 980 && delays[1] >= 1980);
  });

  for (const [reason, handler, attempts] of [
    ['invalid output', () => undefined, 1],
    ['permanent failure', () => { throw new Error('private fixture details'); }, 1],
    ['retry limit reached', () => { throw new TemporaryStepError('fixture'); }, 3],
  ]) {
    await t.test(reason + ' stops the run and prevents further attempts', async () => {
      const id = await create();
      const job = await queue.add('research', { runId: id });
      const worker = new Worker(queue.name, job => processRun(db, job.data.runId,
        { ...simulatedHandlers, analyze: handler }), { connection: redisConnection });
      try {
        await until(async () => await job.getState() === 'failed', 'terminal failure');
        const failed = await queue.getJob(job.id);
        assert.equal(failed.attemptsMade, 1);
        assert.equal(failed.failedReason, 'analyze: ' + reason);
        const result = await inspect(id);
        assert.equal(result.status, 'failed');
        assert.equal(result.steps.length, 3);
        assert.equal(result.steps[2].status, 'failed');
        assert.equal(result.steps[2].error, reason);
        assert.equal(result.steps[2].attempts, attempts);
        assert.equal(result.steps[2].output, null);
        assert.equal(await processRun(db, id), null);
        assert.deepEqual(await inspect(id), result);
      } finally {
        await worker.close();
      }
    });
  }

  await t.test('a stale workflow version cannot feed a new run', async () => {
    const id = await create();
    await db.query(`
      INSERT INTO run_steps (run_id, step_name, step_order, status, input, output, completed_at)
      VALUES ($1, 'search', 1, 'completed', $2, to_jsonb('obsolete'::text), now())
    `, [id, { version: 99, value: 'Solar energy in India' }]);
    await assert.rejects(processRun(db, id), UnrecoverableError);
    const result = await inspect(id);
    assert.equal(result.status, 'failed');
    assert.equal(result.steps.length, 1);
  });
}
