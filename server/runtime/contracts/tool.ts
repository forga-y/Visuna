/**
 * Domain-agnostic Tool contract & Registry interface.
 *
 * A Tool is a single atomic capability with strict input/output metadata.
 * The same ToolDefinition can be exposed simultaneously to:
 *  - In-process Agent runtimes (mock / in-process LLM loop)
 *  - HTTP REST routes
 *  - MCP servers (stdio / Streamable HTTP)
 */

import type { ExecutionMode } from './events';
import type { PermissionPolicy, RuntimeHooks } from './hooks';

export type ToolPermission = 'read' | 'write' | 'network' | 'compute';

/** 对齐 MCP 2025/2026 标准工具注解，供宿主与外部通用 Agent 判断风险等级。 */
export interface ToolAnnotations {
  /** 只读且无副作用 */
  readOnlyHint?: boolean;
  /** 可能产生破坏性或不可逆变更（需人工审批） */
  destructiveHint?: boolean;
  /** 重复调用是否幂等（决定宿主是否允许自动重试） */
  idempotentHint?: boolean;
  /** 是否会访问外部网络或开放世界 */
  openWorldHint?: boolean;
}

export interface ToolExecutionContext {
  runId?: string;
  threadId?: string;
  operatorName: string;
  signal?: AbortSignal;
  runtimeId?: string;
  stepIndex?: number;
  policy?: PermissionPolicy;
  hooks?: RuntimeHooks;
  /** 显式单次调用超时（覆盖工具默认值） */
  timeoutMs?: number;
  emitProgress?: (message: string, data?: Record<string, unknown>) => void;
}

export interface ToolExecutionResult<TOutput = unknown> {
  output: TOutput;
  executionMode: ExecutionMode;
  summary?: string;
  warnings?: string[];
  metadata?: Record<string, unknown>;
}

export interface ToolDescriptor {
  name: string;
  title: string;
  description: string;
  permissions: ToolPermission[];
  idempotent: boolean;
  /** MCP 标准语义注解 */
  annotations?: ToolAnnotations;
  /** 单工具执行超时（毫秒），防止外部或上游接口无限挂起 */
  timeoutMs?: number;
  /** 仅对 idempotent: true 工具生效的最大瞬态重试次数 */
  maxRetries?: number;
  /** JSON Schema object describing accepted input parameters. */
  inputSchema: Record<string, unknown>;
}

export interface ToolDefinition<TInput = Record<string, unknown>, TOutput = unknown>
  extends ToolDescriptor {
  execute: (input: TInput, ctx: ToolExecutionContext) => Promise<ToolExecutionResult<TOutput>>;
}

export interface ToolRegistry {
  register<TInput = Record<string, unknown>, TOutput = unknown>(
    tool: ToolDefinition<TInput, TOutput>
  ): void;
  get(name: string): ToolDefinition<any, any> | undefined;
  has(name: string): boolean;
  list(allowlist?: string[]): ToolDescriptor[];
  /** 计算当前工具目录的确定性 SHA-256 指纹，用于防工具描述篡改（Rug Pull Pinning）。 */
  computeCatalogHash(allowlist?: string[]): string;
  invoke<TOutput = unknown>(
    name: string,
    input: unknown,
    ctx: ToolExecutionContext,
    allowlist?: string[]
  ): Promise<ToolExecutionResult<TOutput>>;
}
