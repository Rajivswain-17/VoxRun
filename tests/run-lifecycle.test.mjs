import assert from 'node:assert/strict';
import test from 'node:test';
import { transitionRun } from '../src/run-lifecycle.ts';

const states = ['pending', 'running', 'completed', 'failed', 'cancelled'];
const valid = new Set([
  'pending -> running',
  'pending -> cancelled',
  'running -> completed',
  'running -> failed',
  'running -> cancelled',
]);

for (const from of states) {
  for (const to of states) {
    const change = `${from} -> ${to}`;
    test(`${valid.has(change) ? 'allows' : 'rejects'} ${change}`, () => {
      if (valid.has(change)) {
        assert.equal(transitionRun(from, to), to);
      } else {
        assert.throws(() => transitionRun(from, to), { message: 'Invalid run transition: ' + change });
      }
    });
  }
}

test('a late job cannot restart a completed run', () => {
  let status = transitionRun('pending', 'running');
  status = transitionRun(status, 'completed');
  assert.throws(() => { status = transitionRun(status, 'running'); }, /Invalid run transition/);
  assert.equal(status, 'completed');
});

test('unknown states are rejected at runtime', () => {
  assert.throws(() => transitionRun('unknown', 'running'), /Invalid run transition/);
  assert.throws(() => transitionRun('running', 'unknown'), /Invalid run transition/);
});
