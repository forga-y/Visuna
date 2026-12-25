/**
 * First-class Run, Artifact, and Approval Gate contracts.
 *
 * Replaces ad-hoc log scraping: every runtime emits typed ArtifactRecords
 * directly into RunStore so consumers hydrate outputs deterministically.
 */

import type { ExecutionMode } from './events';

export type RunStatus =
  | 'pending'
  | 'running'
  | 'awaiting_approval'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface ArtifactRecord<T = unknown> {
  id: string;
  runId: string;
  /** 业务侧定义的产物类型标识（如 "visual_dna"、"derived_shots"、"trial_review"）。 */
  kind: string;
  title: string;
  /** 产出该产物的工具或运行时步骤名称。 */
  producedBy: string;
  executionMode: ExecutionMode;
  createdAt: string;
  payload: T;
  /** 幂等去重键（例如上游日志 ID）：同一 Run 内重复收集时自动跳过。 */
  dedupeKey?: string;
  metadata?: Record<string, unknown>;
}

export interface ApprovalGate {
  id: string;
  runId: string;
  title: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
  note?: string;
}

export interface RunSummaryResult {
  recommendedTitle?: string;
  reason?: string;
  data?: Record<string, unknown>;
  finalText?: string | null;
}

export interface RunRecord {
  runId: string;
  /** 逻辑会话/主题线程 ID（用于串联多次重跑或跨天审批，对齐 LangGraph thread_id / OTel session.id）。 */
  threadId?: string;
  runtimeId: string;
  /** External provider session identifier (e.g. OpenCode or Pi session ID). */
  externalSessionId: string | null;
  executionMode: ExecutionMode;
  status: RunStatus;
  title: string;
  model: string;
  skillNames: string[];
  toolAllowlist: string[];
  input: Record<string, unknown>;
  startedAt: string;
  finishedAt: string | null;
  lastEventAt: string | null;
  lastEventType: string | null;
  lastMessage: string | null;
  summary: RunSummaryResult | null;
  error: string | null;
  artifacts: ArtifactRecord[];
  gates: ApprovalGate[];
}
