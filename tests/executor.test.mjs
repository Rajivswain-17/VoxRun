import assert from 'node:assert/strict';
import test from 'node:test';
import { executeResearch, simulatedHandlers } from '../src/executor.ts';
import { processRun } from '../src/process-run.ts';

const topic = 'Compare solar panel recycling methods';

// A scripted client checks transaction decisions without a PostgreSQL service.
function fakePool(pending = true) {
  const events = [];
  const client = {
    async query(sql, params) {
      if (!params) return events.push(sql);
      const [id, status] = params;
      assert.equal(id, 'run-1');
      events.push(status);
      return { rows: pending ? [{ topic }] : [], rowCount: pending ? 1 : 0 };
    },
    release() { events.push('release'); },
  };
  return { events, connect: async () => client };
}

test('a worker commits after generating the simulated report', async () => {
  const db = fakePool();
  const result = await processRun(db, 'run-1');
  assert.equal(result.steps.length, 5);
  assert.ok(result.report.includes(topic));
  assert.deepEqual(db.events, ['BEGIN', 'running', 'completed', 'COMMIT', 'release']);
});

test('a duplicate delivery skips execution', async () => {
  const db = fakePool(false);
  assert.equal(await processRun(db, 'run-1', assert.fail), null);
  assert.deepEqual(db.events, ['BEGIN', 'running', 'ROLLBACK', 'release']);
});

test('a failed simulation rolls back and propagates the error for retry', async () => {
  const db = fakePool();
  const fail = async () => { throw new Error('Analysis failed'); };
  await assert.rejects(processRun(db, 'run-1', fail), /Analysis failed/);
  assert.deepEqual(db.events, ['BEGIN', 'running', 'ROLLBACK', 'release']);
});

test('awaits each step and passes its output into the next handler', async () => {
  const calls = [];
  const expected = [
    { name: 'search', order: 1, input: topic, output: 'Two source documents' },
    { name: 'extract', order: 2, input: 'Two source documents', output: 'Key passages' },
    { name: 'analyze', order: 3, input: 'Key passages', output: 'Three findings' },
    { name: 'summarize', order: 4, input: 'Three findings', output: 'One paragraph' },
    { name: 'generate_report', order: 5, input: 'One paragraph', output: 'Final report' },
  ];
  const handlers = Object.fromEntries(expected.map(({ name, output }) => [
    name,
    async input => {
      calls.push({ name, input });
      await Promise.resolve();
      return output;
    },
  ]));

  assert.deepEqual(await executeResearch(topic, handlers), {
    steps: expected,
    report: 'Final report',
  });
  assert.deepEqual(calls, expected.map(({ name, input }) => ({ name, input })));
});

test('default simulated handlers produce a repeatable report containing the topic', async () => {
  const result = await executeResearch(topic);

  assert.ok(result.report.includes(topic));
  assert.deepEqual(await executeResearch(topic, simulatedHandlers), result);
});

const failedHandlers = [
  ['throws an error', async () => { throw new Error('Extraction failed'); }],
  ['returns blank output', () => ' \t\n'],
  ['returns no output', () => undefined],
];

for (const [failure, extract] of failedHandlers) {
  test(`stops before analysis when extraction ${failure}`, async () => {
    const calls = [];
    const handlers = {
      search: () => {
        calls.push('search');
        return 'Two source documents';
      },
      extract: input => {
        calls.push('extract');
        return extract(input);
      },
      analyze: () => {
        calls.push('analyze');
        return 'Three findings';
      },
      summarize: () => {
        calls.push('summarize');
        return 'One paragraph';
      },
      generate_report: () => {
        calls.push('generate_report');
        return 'Final report';
      },
    };

    await assert.rejects(executeResearch(topic, handlers));
    assert.deepEqual(calls, ['search', 'extract']);
  });
}
