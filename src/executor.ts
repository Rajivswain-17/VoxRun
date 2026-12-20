import { createResearchWorkflow } from './workflow.ts';

export type PlannedStep = ReturnType<typeof createResearchWorkflow>['steps'][number];
type StepHandler = (input: string) => string | Promise<string>;
export type StepHandlers = Record<PlannedStep['name'], StepHandler>;

export class InvalidOutput extends Error {}

export type StepRunner = (
  step: PlannedStep, input: string, version: number, perform: () => Promise<string>, last: boolean,
) => Promise<string>;

type CompletedStep = {
  name: PlannedStep['name'];
  order: number;
  input: string;
  output: string;
};

export const simulatedHandlers: StepHandlers = {
  search: (topic) => `Simulated sources for ${topic}`,
  extract: (sources) => `Extracted information from ${sources}`,
  analyze: (information) => `Findings from ${information}`,
  summarize: (findings) => `Summary of ${findings}`,
  generate_report: (summary) => `Simulated report\n\n${summary}`,
};

export async function executeResearch(
  topic: string,
  handlers: StepHandlers = simulatedHandlers,
  runStep: StepRunner = (_step, _input, _version, perform) => perform(),
) {
  const workflow = createResearchWorkflow(topic);
  const steps: CompletedStep[] = [];
  let previousStep: PlannedStep | undefined;
  let input = workflow.topic;

  for (const step of workflow.steps) {
    if (step.dependsOn !== (previousStep?.name ?? null) || step.input !== (previousStep?.output ?? 'topic')) {
      throw new Error(`Invalid workflow dependency or input for ${step.name}`);
    }

    // A durable runner may return a saved result without calling the handler.
    const output = await runStep(step, input, workflow.version, async () => {
      const handler = handlers[step.name];
      if (typeof handler !== 'function') throw new Error(`Missing handler for ${step.name}`);
      const value = await handler(input);
      if (typeof value !== 'string' || !value.trim()) {
        throw new InvalidOutput(`Missing or blank output from ${step.name}`);
      }
      return value;
    }, step.order === workflow.steps.length);

    steps.push({ name: step.name, order: step.order, input, output });
    previousStep = step;
    input = output;
  }

  return { steps, report: input };
}
