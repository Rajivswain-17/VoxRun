import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:net';
import test from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { verifyRecovery } from './recovery.mjs';

async function freePort() {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  server.close();
  await once(server, 'close');
  return String(port);
}

async function until(read, description) {
  const deadline = Date.now() + 20000;
  do {
    const value = await read();
    if (value) return value;
    await sleep(100);
  } while (Date.now() < deadline);
  throw new Error('Timed out waiting for ' + description);
}

test('durable dispatch across API and relay crashes', async t => {
  // Separate Compose project, ports, network and volumes for every invocation.
  const project = 'voxrun-test-' + randomUUID();
  process.env.VOXRUN_DB_PORT = await freePort();
  process.env.VOXRUN_REDIS_PORT = await freePort();
  process.env.PORT = await freePort();
  const url = 'http://127.0.0.1:' + process.env.PORT + '/runs';
  const compose = (...args) => execFileSync('docker', ['compose', '-p', project, ...args],
    { timeout: 90000, stdio: 'inherit' });
  const { db, initializeDatabase } = await import('../src/db.ts');
  const children = [];
  let queue;
  async function stop(child) {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'exit');
    child.kill('SIGKILL');
    await exited;
  }
  t.after(async () => {
    try {
      await Promise.all(children.map(stop));
      await queue?.close();
      await db.end();
    } finally {
      compose('down', '--volumes');
    }
  });
  function start(file) {
    const child = spawn(process.execPath, [file], { stdio: ['ignore', 'pipe', 'inherit'] });
    children.push(child);
    child.output = '';
    child.stdout.on('data', chunk => {
      child.output += chunk;
      process.stdout.write(chunk);
    });
    return child;
  }
  async function api() {
    const child = start('src/server.ts');
    await until(() => child.output.includes('VoxRun listening'), 'API startup');
    return child;
  }
  const post = topic => fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic }),
  });
  async function state(id) {
    const result = await db.query(`
      SELECT runs.status, runs.xmin::text AS version, runs.created_at,
             outbox.id, attempts, published_at
      FROM runs JOIN outbox ON runs.id = run_id WHERE runs.id = $1
    `, [id]);
    assert.equal(result.rowCount, 1);
    return result.rows[0];
  }

  compose('up', '-d', '--wait', 'db');
  await initializeDatabase();
  const legacy = await db.query("INSERT INTO runs(topic) VALUES ('legacy') RETURNING id");
  await initializeDatabase();
  let server = await api();
  assert.equal((await state(legacy.rows[0].id)).attempts, 0);
  assert.equal((await post('  ')).status, 400);

  // Force the second insert to fail and prove the first insert rolls back.
  await db.query('ALTER TABLE outbox ADD CONSTRAINT reject_test CHECK (false) NOT VALID');
  assert.equal((await post('rollback')).status, 500);
  await db.query('ALTER TABLE outbox DROP CONSTRAINT reject_test');
  assert.equal((await db.query('SELECT * FROM runs')).rowCount, 1);
  assert.equal((await db.query('SELECT * FROM outbox')).rowCount, 1);

  const response = await post('Phase 2 offline fixture');
  assert.equal(response.status, 201);
  const run = await response.json();
  assert.equal(run.status, 'pending');
  assert.equal(response.headers.get('location'), '/runs/' + run.id);
  const pending = await state(run.id);
  assert.equal(pending.published_at, null);
  console.log('Redis offline', run.id, pending);
  await stop(server);

  compose('up', '-d', '--wait', 'redis');
  const { createQueue } = await import('../src/queue.ts');
  queue = createQueue();
  await queue.waitUntilReady();
  const relay = start('src/relay.ts');
  const job = await until(() => queue.getJob(pending.id), 'queued job');
  assert.deepEqual(job.data, { runId: run.id });
  assert.equal(await job.getState(), 'waiting');
  const worker = start('src/worker.ts');
  async function completed(id) {
    return until(async () => {
      const row = await state(id);
      return row.published_at && row.status === 'completed' && row;
    }, 'published and completed ' + id);
  }
  console.log('API offline', await completed(run.id));
  await until(async () => await job.getState() === 'completed', 'worker result');
  const finished = await queue.getJob(pending.id);
  assert.deepEqual(finished.returnvalue.steps, [
    'search', 'extract', 'analyze', 'summarize', 'generate_report',
  ]);
  await completed(legacy.rows[0].id);
  await stop(relay);
  server = await api();
  const get = await fetch(url + '/' + run.id);
  assert.equal(get.status, 200);
  assert.deepEqual(await get.json(), { ...run, status: 'completed' });

  const second = await (await post('relay crash fixture')).json();
  const before = await state(second.id);
  const crash = start('tests/crash-relay.mjs');
  const [code] = await once(crash, 'exit', { signal: AbortSignal.timeout(20000) });
  assert.equal(code, 42);
  const lost = await state(second.id);
  assert.equal(lost.published_at, null);
  assert.equal(lost.attempts, 1);
  assert.ok(await queue.getJob(before.id));
  const replacement = start('src/relay.ts');
  const recovered = await completed(second.id);
  console.log('Relay recovered', second.id, recovered);
  assert.equal(recovered.id, before.id);
  assert.equal(recovered.attempts, 2);

  // A fresh job ID bypasses BullMQ deduplication and exercises PostgreSQL's guard.
  const duplicate = await queue.add('research', { runId: second.id });
  await until(async () => await duplicate.getState() === 'completed', 'duplicate delivery');
  assert.equal((await state(second.id)).version, recovered.version);
  await until(() => worker.output.includes(second.id + ' skipped'), 'worker skip log');

  const normal = await (await post('healthy services')).json();
  const done = await completed(normal.id);
  assert.equal(done.attempts, 1);
  console.log('Healthy publish delay in ms', done.published_at - done.created_at);
  await stop(replacement);
  await stop(worker);
  await t.test('independent workers share the queue', async () => {
    const first = start('src/worker.ts');
    const second = start('src/worker.ts');
    const workers = [first, second];
    assert.notEqual(first.pid, second.pid);
    await until(() => workers.every(w => w.output.includes('Worker ready')), 'two workers');

    // Hold one row so even a fast local simulation must overlap the second job.
    const blocked = await (await post('Blocked research fixture')).json();
    const lock = await db.connect();
    let other;
    let busy;
    let publisher;
    try {
      await lock.query('BEGIN');
      await lock.query('SELECT id FROM runs WHERE id = $1 FOR UPDATE', [blocked.id]);
      publisher = start('src/relay.ts');
      busy = await until(() => workers.find(w => w.output.includes(blocked.id + ' started')), 'first pickup');
      other = await (await post('Independent research fixture')).json();
      const free = workers.find(w => w !== busy);
      await completed(other.id);
      await until(() => free.output.includes(other.id + ' simulation completed'), 'second worker completion');
      assert.equal((await state(blocked.id)).status, 'pending');
      console.log('Independent progress', busy.pid, 'blocked while', free.pid, 'finished');
    } finally {
      await lock.query('ROLLBACK');
      lock.release();
    }
    await completed(blocked.id);
    await until(() => busy.output.includes(blocked.id + ' simulation completed'), 'first worker completion');
    for (const run of [blocked, other]) {
      const rows = await db.query(
        'SELECT status, attempts FROM run_steps WHERE run_id = $1 ORDER BY step_order', [run.id],
      );
      assert.equal(rows.rowCount, 5);
      assert.ok(rows.rows.every(row => row.status === 'completed' && row.attempts === 1));
    }
    await stop(publisher);
    await Promise.all(workers.map(stop));
  });
  await t.test('workflow recovery', child => verifyRecovery(child, { db, queue, start, until }));
});
