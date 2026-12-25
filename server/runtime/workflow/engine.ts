/**
 * Minimal Deterministic Workflow Engine.
 *
 * Distinct from an open-ended Agent Loop: executes a known sequence of steps
 * with explicit inputs/outputs, optional conditional skipping, and clean
 * human-approval pause points.
 */

export interface WorkflowStepContext<TState extends Record<string, unknown>> {
  state: TState;
  stepId: string;
  signal?: AbortSignal;
}

export interface WorkflowStep<TState extends Record<string, unknown>> {
  id: string;
  title: string;
  requiresApproval?: boolean;
  shouldSkip?: (state: TState) => boolean;
  run: (ctx: WorkflowStepContext<TState>) => Promise<Partial<TState> | void>;
}

export interface WorkflowResult<TState extends Record<string, unknown>> {
  status: 'completed' | 'paused_for_approval' | 'cancelled' | 'failed';
  state: TState;
  completedSteps: string[];
  pausedAtStep?: string;
  error?: string;
}

export async function runDeterministicWorkflow<TState extends Record<string, unknown>>(
  steps: WorkflowStep<TState>[],
  initialState: TState,
  options?: {
    signal?: AbortSignal;
    startFromStepId?: string;
    onStepStart?: (step: WorkflowStep<TState>) => void;
    onStepComplete?: (step: WorkflowStep<TState>, state: TState) => void;
    onApprovalPause?: (step: WorkflowStep<TState>, state: TState) => void;
  }
): Promise<WorkflowResult<TState>> {
  let state: TState = { ...initialState };
  const completedSteps: string[] = [];
  let started = !options?.startFromStepId;

  for (const step of steps) {
    if (!started) {
      if (step.id === options?.startFromStepId) started = true;
      else continue;
    }

    if (options?.signal?.aborted) {
      return { status: 'cancelled', state, completedSteps };
    }

    if (step.shouldSkip?.(state)) {
      completedSteps.push(step.id);
      continue;
    }

    if (step.requiresApproval) {
      options?.onApprovalPause?.(step, state);
      return {
        status: 'paused_for_approval',
        state,
        completedSteps,
        pausedAtStep: step.id,
      };
    }

    try {
      options?.onStepStart?.(step);
      const patch = await step.run({ state, stepId: step.id, signal: options?.signal });
      if (patch && typeof patch === 'object') {
        state = { ...state, ...patch };
      }
      completedSteps.push(step.id);
      options?.onStepComplete?.(step, state);
    } catch (err) {
      return {
        status: 'failed',
        state,
        completedSteps,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  return { status: 'completed', state, completedSteps };
}
