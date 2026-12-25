/**
 * 可观测性追踪契约（借鉴 OpenTelemetry GenAI / Langfuse Trace-Span 模型）。
 *
 * 严格与业务无关：任何 Agent 产品（Mock / OpenCode / Pi / 自研 ReAct）都复用同一套
 * Trace -> Nested Span 数据结构，供瀑布流面板、耗时分析、Token 统计与故障定位消费。
 */

import type { ExecutionMode } from './events';

export type TraceSpanKind =
  | 'agent_run'
  | 'skill_load'
  | 'context_build'
  | 'tool_call'
  | 'llm_call'
  | 'artifact_emit'
  | 'approval_gate'
  | 'workflow_step';

export type TraceSpanStatus = 'running' | 'ok' | 'error' | 'cancelled' | 'paused';

export interface TraceTokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  /** true 表示字符数估算而非上游真实计费返回值 */
  estimated?: boolean;
}

export interface TraceSpanEvent {
  at: string;
  name: string;
  message: string;
}

export interface TraceSpan {
  /** 逻辑 Trace ID（与 runId 保持一致，便于跨 SSE / Artifact / 审计日志串联）。 */
  traceId: string;
  /** 逻辑线程 ID（对应 LangGraph thread_id / OTel session.id）。 */
  threadId?: string;
  spanId: string;
  /** 父节点 spanId；根 agent_run Span 为 null。 */
  parentSpanId: string | null;
  name: string;
  kind: TraceSpanKind;
  status: TraceSpanStatus;
  runtimeId: string;
  executionMode: ExecutionMode;
  startedAt: string;
  endedAt: string | null;
  durationMs: number | null;
  /** 经脱敏与截断的输入快照（绝不包含密钥或原始 Base64 图片）。 */
  input?: Record<string, unknown>;
  /** 经脱敏与截断的输出快照。 */
  output?: Record<string, unknown>;
  /** 结构化可观测属性（模型、Token、字符预算、清洗词、告警、traceCode 等）。 */
  attributes?: {
    model?: string;
    provider?: string;
    toolName?: string;
    skillName?: string;
    artifactId?: string;
    artifactKind?: string;
    gateId?: string;
    charCount?: number;
    truncated?: boolean;
    source?: string;
    llmLogId?: string;
    traceCode?: string;
    tokenUsage?: TraceTokenUsage;
    purgedBuzzwords?: string[];
    warnings?: string[];
    error?: string;
    [key: string]: unknown;
  };
  events: TraceSpanEvent[];
}

export interface TraceMetrics {
  spanCount: number;
  toolCallCount: number;
  llmCallCount: number;
  artifactCount: number;
  errorCount: number;
  fallbackCount: number;
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
  estimatedTokens: boolean;
}

export interface TraceSummaryView {
  traceId: string;
  runId: string;
  threadId?: string;
  title: string;
  runtimeId: string;
  executionMode: ExecutionMode;
  status: TraceSpanStatus;
  model: string;
  startedAt: string;
  endedAt: string | null;
  totalDurationMs: number;
  metrics: TraceMetrics;
}

export interface TraceDetailView extends TraceSummaryView {
  spans: TraceSpan[];
}

export interface ObservabilityAggregate {
  totalTraces: number;
  okCount: number;
  errorCount: number;
  cancelledCount: number;
  pausedCount: number;
  runningCount: number;
  avgDurationMs: number;
  p95DurationMs: number;
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
  hasEstimatedTokens: boolean;
  byMode: Record<ExecutionMode, number>;
  byRuntime: Record<string, number>;
  toolStats: Array<{
    toolName: string;
    calls: number;
    errors: number;
    avgDurationMs: number;
  }>;
}
