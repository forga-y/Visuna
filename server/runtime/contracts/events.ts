/**
 * Canonical Agent Event Protocol.
 *
 * Domain-agnostic event union emitted by every AgentRuntime adapter
 * (mock, in-process LLM loop, OpenCode, Pi, etc.).
 * Upper layers (SSE endpoints, UI panels, audit pipelines) consume ONLY
 * this normalized contract and never inspect provider-native payloads.
 */

export type ExecutionMode = 'live' | 'simulated' | 'fallback';

export type AgentEventType =
  | 'run.started'
  | 'run.phase'
  | 'skill.loaded'
  | 'tool.called'
  | 'tool.completed'
  | 'tool.failed'
  | 'message.delta'
  | 'artifact.created'
  | 'approval.required'
  | 'run.completed'
  | 'run.failed'
  | 'run.cancelled'
  | 'heartbeat';

export interface AgentEvent {
  /** Monotonically increasing sequence number within a run. */
  seq: number;
  /** Canonical event type. */
  type: AgentEventType;
  /** Logical run identifier (also used as SSE channel key). */
  runId: string;
  /** Identifier of the runtime adapter emitting this event (e.g. "mock", "opencode", "pi"). */
  runtimeId: string;
  /** Execution fidelity marker so callers can distinguish live vs simulated runs. */
  executionMode: ExecutionMode;
  /** Human-readable concise status text. */
  message: string;
  /** ISO-8601 timestamp. */
  at: string;
  /** Optional structured payload specific to the event type. */
  data?: {
    phase?: string;
    skillName?: string;
    toolName?: string;
    artifactId?: string;
    artifactKind?: string;
    gateId?: string;
    delta?: string;
    error?: string;
    summary?: Record<string, unknown>;
    [key: string]: unknown;
  };
}

export type AgentEventListener = (event: AgentEvent) => void;

export function formatSseFrame(event: AgentEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

export function isTerminalEventType(type: AgentEventType): boolean {
  return type === 'run.completed' || type === 'run.failed' || type === 'run.cancelled';
}
