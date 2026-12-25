/**
 * Pluggable AgentRuntime SPI (Service Provider Interface).
 *
 * Any execution backend (LocalMockRuntime, InProcessLlmRuntime, OpenCode,
 * Pi, Claude Agent SDK, remote queue worker) implements this exact interface.
 */

import type { AgentEvent, AgentEventListener, ExecutionMode } from './events';
import type { ApprovalGate, RunRecord } from './artifact';
import type { RunBudget } from './hooks';

export interface RuntimeCapabilities {
  streaming: boolean;
  cancellation: boolean;
  humanApproval: boolean;
  externalMcp: boolean;
  multimodalInput: boolean;
}

export interface RuntimeDescriptor {
  id: string;
  label: string;
  description: string;
  executionMode: ExecutionMode;
  configured: boolean;
  statusNote: string;
  capabilities: RuntimeCapabilities;
}

export interface AgentRunRequest {
  runId: string;
  /** 逻辑会话线程 ID（多轮运行归组串联）。 */
  threadId?: string;
  title: string;
  /** Free-form goal or task brief. */
  goal: string;
  /** Structured domain-specific input (opaque to the kernel). */
  input: Record<string, unknown>;
  /** Skill names requested for progressive loading. */
  skillNames?: string[];
  /** Explicit allowlist of registered tool names this run may invoke. */
  toolAllowlist?: string[];
  /** Optional model identifier override. */
  model?: string;
  /** Max autonomous steps before halting. */
  maxSteps?: number;
  /** Optional hard execution budget guardrails enforced by the host runtime. */
  budget?: RunBudget;
  /** Hard execution timeout in milliseconds. */
  timeoutMs?: number;
  /** Require explicit human approval gate before finalizing. */
  requireApproval?: boolean;
  /** Audit actor label. */
  operatorName?: string;
}

export interface AgentRuntime {
  readonly id: string;
  describe(): RuntimeDescriptor;
  startRun(request: AgentRunRequest): Promise<RunRecord>;
  cancelRun(runId: string, reason?: string): Promise<RunRecord | null>;
  resolveApproval?(
    runId: string,
    gateId: string,
    decision: 'approved' | 'rejected',
    resolvedBy: string,
    note?: string
  ): Promise<ApprovalGate | null>;
  getRun(runId: string): RunRecord | null;
  listRuns(): RunRecord[];
  getEvents(runId: string, afterSeq?: number): AgentEvent[];
  subscribe(runId: string, listener: AgentEventListener): () => void;
}
