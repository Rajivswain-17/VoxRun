import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { db } from '../src/db.ts';

test('PostgreSQL stores and validates run steps', async t => {
  t.after(() => db.end());
  const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  const schemaName = 'test_steps_' + randomUUID().replaceAll('-', '');
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    // All schema objects and fixtures disappear when this transaction rolls back.
    await client.query(`CREATE SCHEMA ${schemaName}`);
    await client.query(`SET LOCAL search_path TO ${schemaName}`);
    await client.query(schema);

    const runs = await client.query(`
      INSERT INTO runs (topic) VALUES ('First research run'), ('Second research run')
      RETURNING id
    `);
    const [firstRun, secondRun] = runs.rows.map(row => row.id);

    await t.test('keeps ordered steps, defaults and saved JSON across schema initialization', async () => {
      const input = { query: 'solar power', options: { limit: 2 } };
      const output = { sources: [{ title: 'Fixture report' }] };
      const started = new Date('2026-12-17T08:00:00Z');
      const completed = new Date('2026-12-17T08:00:01Z');

      await client.query(`
        INSERT INTO run_steps (run_id, step_name, step_order)
        VALUES ($1, 'summarize', 2), ($2, 'search', 1)
      `, [firstRun, secondRun]);
      const saved = await client.query(`
        INSERT INTO run_steps (run_id, step_name, step_order, input)
        VALUES ($1, 'search', 1, $2) RETURNING id
      `, [firstRun, input]);
      assert.match(saved.rows[0].id, /^[0-9a-f-]{36}$/);
      await client.query(`
        UPDATE run_steps SET status = 'completed', output = $2, attempts = 1,
          started_at = $3, completed_at = $4
        WHERE id = $1
      `, [saved.rows[0].id, output, started, completed]);

      await client.query(schema);

      const steps = await client.query(`
        SELECT step_name, step_order, status, input, output, attempts, error, started_at, completed_at
        FROM run_steps WHERE run_id = $1 ORDER BY step_order
      `, [firstRun]);
      assert.deepEqual(steps.rows, [
        {
          step_name: 'search', step_order: 1, status: 'completed', input, output,
          attempts: 1, error: null, started_at: started, completed_at: completed,
        },
        {
          step_name: 'summarize', step_order: 2, status: 'pending', input: null, output: null,
          attempts: 0, error: null, started_at: null, completed_at: null,
        },
      ]);

      const other = await client.query(`
        SELECT step_name, step_order, status FROM run_steps WHERE run_id = $1
      `, [secondRun]);
      assert.deepEqual(other.rows, [{ step_name: 'search', step_order: 1, status: 'pending' }]);
    });

    const invalidSteps = [
      ['duplicate name within a run', '23505', { name: 'search' }],
      ['duplicate order within a run', '23505', { order: 1 }],
      ['unknown run', '23503', { runId: randomUUID() }],
      ['blank name', '23514', { name: ' \t\n' }],
      ['zero order', '23514', { order: 0 }],
      ['unknown status', '23514', { status: 'unknown' }],
      ['negative attempts', '23514', { attempts: -1 }],
      ['completed step without output', '23514', { status: 'completed', completed: '2026-12-17T08:00:01Z' }],
      ['JSON null as a completed output', '23514', {
        status: 'completed', output: 'null', completed: '2026-12-17T08:00:01Z',
      }],
      ['completed step without completion time', '23514', { status: 'completed', output: { sources: [] } }],
      ['completion before start', '23514', {
        status: 'completed', output: { sources: [] },
        started: '2026-12-17T08:00:02Z', completed: '2026-12-17T08:00:01Z',
      }],
    ];
    for (const [description, code, overrides] of invalidSteps) {
      await t.test(`rejects ${description}`, async () => {
        const {
          runId = firstRun, name = 'draft', order = 3, status = 'pending',
          attempts = 0, output = null, started = null, completed = null,
        } = overrides;
        await client.query('SAVEPOINT invalid_step');
        try {
          await assert.rejects(client.query(`
            INSERT INTO run_steps (run_id, step_name, step_order, status, attempts,
              output, started_at, completed_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          `, [runId, name, order, status, attempts, output, started, completed]), { code });
        } finally {
          await client.query('ROLLBACK TO SAVEPOINT invalid_step');
          await client.query('RELEASE SAVEPOINT invalid_step');
        }
      });
    }
  } finally {
    try {
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }
  }
});
