import assert from 'node:assert/strict';
import test from 'node:test';
import { createResearchWorkflow } from '../src/workflow.ts';

const topic = 'Compare solar panel recycling methods';

test('defines the five ordered steps of research workflow version 1', () => {
  assert.deepEqual(createResearchWorkflow(topic), {
    version: 1,
    topic,
    steps: [
      { order: 1, name: 'search', input: 'topic', output: 'sources', dependsOn: null },
      { order: 2, name: 'extract', input: 'sources', output: 'information', dependsOn: 'search' },
      { order: 3, name: 'analyze', input: 'information', output: 'findings', dependsOn: 'extract' },
      { order: 4, name: 'summarize', input: 'findings', output: 'summary', dependsOn: 'analyze' },
      { order: 5, name: 'generate_report', input: 'summary', output: 'report', dependsOn: 'summarize' },
    ],
  });
});

test('returns the same definition in a fresh plan for the same topic', () => {
  const first = createResearchWorkflow(topic);
  const second = createResearchWorkflow(topic);

  assert.deepEqual(second, first);
  assert.notEqual(second, first);
  assert.notEqual(second.steps, first.steps);
});

test('keeps each topic and its step objects in a separate plan', () => {
  const anotherTopic = 'Compare home battery chemistries';
  const first = createResearchWorkflow(topic);
  const second = createResearchWorkflow(anotherTopic);

  assert.equal(first.topic, topic);
  assert.equal(second.topic, anotherTopic);
  assert.deepEqual(second.steps, first.steps);
  assert.notEqual(second.steps, first.steps);
  for (const [index, step] of second.steps.entries()) {
    assert.notEqual(step, first.steps[index]);
  }
});
