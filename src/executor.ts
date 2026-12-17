import { createResearchWorkflow } from './workflow.ts';

type PlannedStep = ReturnType<typeof createResearchWorkflow>['steps'][number];
type StepHandler = (input: string) => string | Promise<string>;
type StepHandlers = Record<PlannedStep['name'], StepHandler>;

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

export async function executeResearch(topic: string, handlers: StepHandlers = simulatedHandlers) {
  const workflow = createResearchWorkflow(topic);
  const steps: CompletedStep[] = [];
  let previousStep: PlannedStep | undefined;
  let input = workflow.topic;

  for (const step of workflow.steps) {
    if (step.dependsOn !== (previousStep?.name ?? null) || step.input !== (previousStep?.output ?? 'topic')) {
      throw new Error(`Invalid workflow dependency or input for ${step.name}`);
    }

    const handler = handlers[step.name];
    if (typeof handler !== 'function') {
      throw new Error(`Missing handler for ${step.name}`);
    }

    const output = await handler(input);
    if (typeof output !== 'string' || output.trim() === '') {
      throw new Error(`Missing or blank output from ${step.name}`);
    }

    steps.push({ name: step.name, order: step.order, input, output });
    previousStep = step;
    input = output;
  }

  return { steps, report: input };
}
