/**
 * 宿主侧确定性护栏契约：Lifecycle Hooks、分级权限策略（deny > ask > allow）、
 * 运行预算（Budget）与结构化工具错误分类。
 *
 * 设计定位：Visuna 等垂直 Agent 产品无需自造通用 Agent，但无论接入 OpenCode、Pi、
 * Claude Agent SDK 还是 Mock，都必须在宿主代码层用确定性规则兜底安全与成本，
 * 而非依赖提示词口头约束。
 */

import type { ToolDescriptor, ToolExecutionResult } from './tool';

/** 统一工具错误分类（用于前端准确展示、重试决策与可观测统计）。 */
export type ToolErrorCode =
  | 'policy_denied'
  | 'approval_required'
  | 'validation'
  | 'timeout'
  | 'cancelled'
  | 'quota_exhausted'
  | 'transient'
  | 'internal';

export class ToolInvocationError extends Error {
  readonly code: ToolErrorCode;
  readonly toolName: string;
  readonly retryable: boolean;
  readonly durationMs: number;

  constructor(params: {
    message: string;
    code: ToolErrorCode;
    toolName: string;
    retryable?: boolean;
    durationMs?: number;
    cause?: unknown;
  }) {
    super(params.message);
    this.name = 'ToolInvocationError';
    this.code = params.code;
    this.toolName = params.toolName;
    this.retryable = params.retryable ?? params.code === 'transient';
    this.durationMs = params.durationMs ?? 0;
    if (params.cause !== undefined) {
      (this as { cause?: unknown }).cause = params.cause;
    }
  }
}

export type HookDecision = 'allow' | 'deny' | 'ask';

export interface PermissionPolicy {
  /** 显式拒绝名单（优先级最高，高于 ask/allow）。支持通配符前缀如 `danger_*` 或 `*`。 */
  deny?: string[];
  /** 强制人工审批名单（高于 allow）。 */
  ask?: string[];
  /** 显式放行名单（传入时默认拒绝不在列表内的工具，strict fail-closed）。 */
  allow?: string[];
}

export interface RunBudget {
  /** 最大编排步数硬上限（未传则不限制）。 */
  maxSteps?: number;
  /** 最大工具调用次数硬上限。 */
  maxToolCalls?: number;
  /** 累计 Token 软/硬上限（到达后拒绝后续工具步骤，允许当前响应收敛）。 */
  maxTokens?: number;
}

export interface ToolHookContext {
  runId?: string;
  threadId?: string;
  runtimeId?: string;
  toolName: string;
  descriptor: ToolDescriptor;
  input: unknown;
  operatorName: string;
  stepIndex?: number;
  signal?: AbortSignal;
}

export interface PreToolUseResult {
  decision: HookDecision;
  reason?: string;
  /** 可选参数重写（例如强制注入安全默认标志）。 */
  modifiedInput?: unknown;
}

export interface PostToolUseResult {
  /** 可选输出覆盖（例如清洗禁用空泛词或脱敏字段）。 */
  output?: unknown;
  warnings?: string[];
  /** true 表示阻断本次工具结果继续进入后续流程。 */
  block?: boolean;
  reason?: string;
}

export interface StopHookContext {
  runId: string;
  threadId?: string;
  runtimeId: string;
  outputs: Record<string, unknown>;
  artifactCount: number;
  totalTokens: number;
}

export interface StopHookResult {
  allowComplete: boolean;
  reason?: string;
}

export interface RuntimeHooks {
  preToolUse?: (ctx: ToolHookContext) => Promise<PreToolUseResult | void> | PreToolUseResult | void;
  postToolUse?: (
    ctx: ToolHookContext & { result: ToolExecutionResult }
  ) => Promise<PostToolUseResult | void> | PostToolUseResult | void;
  onStop?: (ctx: StopHookContext) => Promise<StopHookResult | void> | StopHookResult | void;
}

/** 支持简单精确匹配与末尾 `*` 前缀通配。 */
function matchPatternList(name: string, patterns?: string[]): boolean {
  if (!patterns || patterns.length === 0) return false;
  for (const raw of patterns) {
    const p = raw.trim();
    if (!p) continue;
    if (p === '*' || p === name) return true;
    if (p.endsWith('*') && name.startsWith(p.slice(0, -1))) return true;
  }
  return false;
}

/**
 * 确定性权限策略求值（顺序严格固定：Deny → Ask → Allow）。
 * 借鉴 Claude Agent SDK 的权限底线设计：一旦命中 Deny，任何后续规则都不能覆盖放行。
 */
export function evaluatePermissionPolicy(
  toolName: string,
  policy?: PermissionPolicy,
  allowlist?: string[]
): { decision: HookDecision; reason?: string } {
  if (matchPatternList(toolName, policy?.deny)) {
    return { decision: 'deny', reason: `工具 "${toolName}" 命中策略拒绝规则 (deny)` };
  }
  if (allowlist !== undefined && !allowlist.includes(toolName)) {
    return { decision: 'deny', reason: `工具 "${toolName}" 不在当前运行的白名单内` };
  }
  if (matchPatternList(toolName, policy?.ask)) {
    return { decision: 'ask', reason: `工具 "${toolName}" 命中人工审批策略 (ask)` };
  }
  if (policy?.allow !== undefined && !matchPatternList(toolName, policy.allow)) {
    return { decision: 'deny', reason: `工具 "${toolName}" 未在策略 allow 规则中放行` };
  }
  return { decision: 'allow' };
}

/** 将未知异常归类为标准 ToolErrorCode，便于区分是否可安全重试。 */
export function classifyToolError(err: unknown): { code: ToolErrorCode; retryable: boolean; message: string } {
  if (err instanceof ToolInvocationError) {
    return { code: err.code, retryable: err.retryable, message: err.message };
  }
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();

  if (lower.includes('aborted') || lower.includes('cancelled') || lower.includes('canceled')) {
    return { code: 'cancelled', retryable: false, message };
  }
  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('etimedout')) {
    return { code: 'timeout', retryable: true, message };
  }
  if (
    lower.includes('quota') ||
    lower.includes('billing') ||
    lower.includes('402') ||
    lower.includes('insufficient')
  ) {
    return { code: 'quota_exhausted', retryable: false, message };
  }
  if (
    lower.includes('429') ||
    lower.includes('rate limit') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('504')
  ) {
    return { code: 'transient', retryable: true, message };
  }
  if (lower.includes('校验失败') || lower.includes('validation') || lower.includes('schema')) {
    return { code: 'validation', retryable: false, message };
  }
  return { code: 'internal', retryable: false, message };
}
