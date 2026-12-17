export type RunStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

// An empty list means the run has ended. A retry stays running.
const allowed: Record<RunStatus, readonly RunStatus[]> = {
  pending: ['running', 'cancelled'],
  running: ['completed', 'failed', 'cancelled'],
  completed: [],
  failed: [],
  cancelled: [],
};

export function transitionRun(current: RunStatus, next: RunStatus): RunStatus {
  if (!Object.hasOwn(allowed, current) || !allowed[current].includes(next)) {
    throw new Error(`Invalid run transition: ${current} -> ${next}`);
  }
  return next;
}
