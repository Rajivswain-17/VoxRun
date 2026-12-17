const researchSteps = [
  { name: 'search', output: 'sources' },
  { name: 'extract', output: 'information' },
  { name: 'analyze', output: 'findings' },
  { name: 'summarize', output: 'summary' },
  { name: 'generate_report', output: 'report' },
] as const;

type StepName = (typeof researchSteps)[number]['name'];
type StepOutput = (typeof researchSteps)[number]['output'];

type ResearchWorkflow = {
  version: 1;
  topic: string;
  steps: {
    order: number;
    name: StepName;
    input: 'topic' | StepOutput;
    output: StepOutput;
    dependsOn: StepName | null;
  }[];
};

export function createResearchWorkflow(topic: string): ResearchWorkflow {
  return {
    version: 1,
    topic,
    steps: researchSteps.map((step, index) => {
      const previousStep = researchSteps[index - 1];

      return {
        order: index + 1,
        name: step.name,
        input: previousStep?.output ?? 'topic',
        output: step.output,
        dependsOn: previousStep?.name ?? null,
      };
    }),
  };
}
