/**
 * TraceStore — 可观测性追踪存储（原子持久化 + 自动脱敏 + 崩溃恢复 + 统计聚合）。
 *
 * 关键边界：
 * 1. 所有写入 input/output 的对象都会经过 sanitizeTracePayload()：
 *    自动遮蔽密码/令牌/密钥字段，将 data:image Base64 摘要化，并截断超长字符串。
 * 2. 支持隐私开关 `TRACE_CAPTURE_CONTENT=false`（或构造函数 `captureContent: false`），
 *    关闭后只落盘字段键名与 SHA-256 摘要长度，绝不记录原始提示词或工具载荷正文。
 * 3. 微批防抖写盘 + flush() + 终态立即刷盘，使用 UUID 唯一临时文件 + rename 原子落盘。
 * 4. 导出 toOtelGenAiAttributes() 对齐 OpenTelemetry GenAI 语义规范（gen_ai.* / session.id / error.type）。
 * 5. 启动加载时将遗留 running Span 收敛为 error，避免瀑布图永久悬挂。
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { ExecutionMode } from '../contracts/events';
import type {
  ObservabilityAggregate,
  TraceMetrics,
  TraceSpan,
  TraceSpanKind,
  TraceSpanStatus,
} from '../contracts/trace';

const MAX_TRACES_RETAINED = 100;
const MAX_SPANS_PER_TRACE = 120;
const MAX_STRING_LEN = 800;
const MAX_DEPTH = 4;
const SENSITIVE_KEY_RE = /(password|secret|apikey|api_key|authorization|bearer|token)$/i;

/** 递归脱敏与截断，确保追踪面板安全且轻量。 */
export function sanitizeTracePayload(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (value.startsWith('data:image/')) {
      const mime = value.slice(5, value.indexOf(';') > 5 ? value.indexOf(';') : 32);
      return `[${mime} data-url, ${value.length.toLocaleString()} chars redacted]`;
    }
    if (value.length > MAX_STRING_LEN) {
      return `${value.slice(0, MAX_STRING_LEN)}… (${value.length} chars)`;
    }
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (depth >= MAX_DEPTH) return '[max depth truncated]';

  if (Array.isArray(value)) {
    const sliced = value.slice(0, 12).map((item) => sanitizeTracePayload(item, depth + 1));
    if (value.length > 12) {
      sliced.push(`… (+${value.length - 12} items)`);
    }
    return sliced;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const entries = Object.entries(value as Record<string, unknown>).slice(0, 24);
    for (const [k, v] of entries) {
      if (SENSITIVE_KEY_RE.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeTracePayload(v, depth + 1);
      }
    }
    return out;
  }
  return String(value).slice(0, 120);
}

function asSanitizedRecord(
  value: unknown,
  captureContent = true
): Record<string, unknown> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  if (!captureContent) {
    // 隐私模式：只留键名与内容哈希，避免 PII/商业底稿正文落盘
    const rawJson = JSON.stringify(value);
    const sha = crypto.createHash('sha256').update(rawJson).digest('hex').slice(0, 12);
    return {
      _contentCaptured: false,
      _reason: 'TRACE_CAPTURE_CONTENT=false',
      _keys: Object.keys(value as Record<string, unknown>).slice(0, 16),
      _byteLength: Buffer.byteLength(rawJson, 'utf-8'),
      _sha256: sha,
    };
  }
  return sanitizeTracePayload(value) as Record<string, unknown>;
}

/** 将内部 TraceSpan 映射为 OpenTelemetry GenAI 语义属性字典，便于未来直连 OTel Collector / Langfuse。 */
export function toOtelGenAiAttributes(
  span: TraceSpan,
  fallbackThreadId?: string
): Record<string, string | number | boolean> {
  const opMap: Record<TraceSpanKind, string> = {
    agent_run: 'invoke_agent',
    llm_call: 'chat',
    tool_call: 'execute_tool',
    skill_load: 'retrieval',
    context_build: 'context_build',
    artifact_emit: 'artifact_emit',
    approval_gate: 'human_approval',
    workflow_step: 'workflow_step',
  };
  const attrs: Record<string, string | number | boolean> = {
    'gen_ai.operation.name': opMap[span.kind] || span.kind,
    'gen_ai.system': span.attributes?.provider || span.runtimeId,
    'gen_ai.agent.name': span.runtimeId,
  };
  const sessionId = span.threadId || fallbackThreadId || span.traceId;
  if (sessionId) attrs['session.id'] = sessionId;
  if (span.attributes?.model) attrs['gen_ai.request.model'] = span.attributes.model;
  if (span.attributes?.toolName) attrs['gen_ai.tool.name'] = span.attributes.toolName;
  if (span.attributes?.tokenUsage) {
    attrs['gen_ai.usage.input_tokens'] = span.attributes.tokenUsage.promptTokens;
    attrs['gen_ai.usage.output_tokens'] = span.attributes.tokenUsage.completionTokens;
    attrs['gen_ai.usage.estimated'] = Boolean(span.attributes.tokenUsage.estimated);
  }
  if (span.status === 'error') {
    attrs['error.type'] = span.attributes?.error || 'error';
  }
  return attrs;
}

/** 计算单条 Trace 的关键指标（耗时、工具/LLM/产物计数、Token 汇总与 fallback 标记）。 */
export function computeTraceMetrics(spans: TraceSpan[]): TraceMetrics {
  let toolCallCount = 0;
  let llmCallCount = 0;
  let artifactCount = 0;
  let errorCount = 0;
  let fallbackCount = 0;
  let promptTokens = 0;
  let completionTokens = 0;
  let totalTokens = 0;
  let estimatedTokens = false;

  for (const s of spans) {
    if (s.kind === 'tool_call') toolCallCount += 1;
    if (s.kind === 'llm_call') llmCallCount += 1;
    if (s.kind === 'artifact_emit') artifactCount += 1;
    if (s.status === 'error') errorCount += 1;
    if (s.executionMode === 'fallback') fallbackCount += 1;

    // 仅在 llm_call Span 上累加 Token，避免 tool_call 与 llm_call 双重统计
    const usage = s.attributes?.tokenUsage;
    if (usage && s.kind === 'llm_call') {
      promptTokens += usage.promptTokens || 0;
      completionTokens += usage.completionTokens || 0;
      totalTokens += usage.totalTokens || (usage.promptTokens || 0) + (usage.completionTokens || 0);
      if (usage.estimated) estimatedTokens = true;
    }
  }

  return {
    spanCount: spans.length,
    toolCallCount,
    llmCallCount,
    artifactCount,
    errorCount,
    fallbackCount,
    totalTokens,
    promptTokens,
    completionTokens,
    estimatedTokens,
  };
}

interface PersistedTraceState {
  traces: Record<string, TraceSpan[]>;
}

export interface TraceStoreOptions {
  /** 是否记录 input/output 明文内容（默认跟随 TRACE_CAPTURE_CONTENT，未设为 false 时开启）。 */
  captureContent?: boolean;
  /** 微批防抖写盘间隔（毫秒），0 表示每次写入立即同步落盘。 */
  flushDebounceMs?: number;
}

/**
 * 在单条 Trace 超过上限裁剪时永久保留根 Span（parentSpanId === null），
 * 仅淘汰最早的非根子 Span，避免瀑布图与聚合指标丢失根帧状态。
 */
function trimSpansPreservingRoot(existing: TraceSpan[], nextSpan: TraceSpan, limit: number): TraceSpan[] {
  const combined = [...existing, nextSpan];
  if (combined.length <= limit) return combined;

  const root = combined.find((s) => s.parentSpanId === null);
  if (!root) return combined.slice(-limit);

  const nonRoots = combined.filter((s) => s !== root);
  return [root, ...nonRoots.slice(-(limit - 1))];
}

function getTraceAnchorTime(spans: TraceSpan[]): string {
  const root = spans.find((s) => s.parentSpanId === null) || spans[0];
  return root?.startedAt || '';
}

// 模块级单一退出钩子：避免创建多个 TraceStore 实例（如测试场景）触发 MaxListenersExceededWarning
const liveTraceStores = new Set<WeakRef<TraceStore>>();
let exitHookRegistered = false;
function registerTraceStoreExitFlush(instance: TraceStore): void {
  liveTraceStores.add(new WeakRef(instance));
  if (exitHookRegistered) return;
  exitHookRegistered = true;
  process.once('beforeExit', () => {
    for (const ref of liveTraceStores) {
      const target = ref.deref();
      if (target) target.flush();
      else liveTraceStores.delete(ref);
    }
  });
}

export class TraceStore {
  private readonly storeFile: string;
  private readonly captureContent: boolean;
  private readonly flushDebounceMs: number;
  private traces = new Map<string, TraceSpan[]>();
  private dirty = false;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(storeFile: string, options?: TraceStoreOptions) {
    this.storeFile = path.resolve(storeFile);
    this.captureContent =
      options?.captureContent !== undefined
        ? options.captureContent
        : process.env.TRACE_CAPTURE_CONTENT !== 'false';
    this.flushDebounceMs = options?.flushDebounceMs ?? 120;
    this.load();
    registerTraceStoreExitFlush(this);
  }

  /** 主动释放防抖定时器并立即落盘（供测试清理或服务优雅关闭调用）。 */
  dispose(): void {
    this.flush();
  }

  /** 是否开启了正文采集模式（供 /api/runtime/info 诚实披露）。 */
  isCapturingContent(): boolean {
    return this.captureContent;
  }

  private load(): void {
    let recovered = false;
    try {
      if (!fs.existsSync(this.storeFile)) return;
      const raw = fs.readFileSync(this.storeFile, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedTraceState>;
      if (!parsed.traces || typeof parsed.traces !== 'object') return;
      const now = new Date().toISOString();

      for (const [traceId, list] of Object.entries(parsed.traces)) {
        if (!Array.isArray(list)) continue;
        const normalized = list.map((span) => {
          // 崩溃恢复：服务重启后将遗留 running Span 收敛为 error
          if (span.status === 'running') {
            recovered = true;
            const dur = Math.max(0, Date.parse(now) - Date.parse(span.startedAt));
            return {
              ...span,
              status: 'error' as TraceSpanStatus,
              endedAt: now,
              durationMs: Number.isFinite(dur) ? dur : 0,
              attributes: {
                ...(span.attributes || {}),
                error: span.attributes?.error || '服务重启导致追踪 Span 中断',
              },
            };
          }
          return span;
        });
        this.traces.set(traceId, normalized);
      }
    } catch (err) {
      console.warn('[runtime/trace-store] 加载追踪数据失败，将以空状态启动:', err);
    }
    if (recovered) {
      this.persist();
    }
  }

  private schedulePersist(): void {
    this.dirty = true;
    if (this.flushDebounceMs <= 0) {
      this.flush();
      return;
    }
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      this.flush();
    }, this.flushDebounceMs);
    this.flushTimer.unref?.();
  }

  /** 立即将脏状态原子落盘（用于终态收敛、进程退出前与单测断言）。 */
  flush(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    if (!this.dirty) return;
    this.persistNow();
  }

  private persist(): void {
    this.schedulePersist();
  }

  private persistNow(): void {
    const tmpFile = `${this.storeFile}.${process.pid}.${crypto.randomUUID().slice(0, 8)}.tmp`;
    try {
      const dir = path.dirname(this.storeFile);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      // 按根 Span 开始时间倒序保留最近 MAX_TRACES_RETAINED 条 Trace
      const ordered = Array.from(this.traces.entries()).sort((a, b) =>
        getTraceAnchorTime(b[1]).localeCompare(getTraceAnchorTime(a[1]))
      );
      const kept = Object.fromEntries(ordered.slice(0, MAX_TRACES_RETAINED));
      const payload: PersistedTraceState = { traces: kept };
      fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf-8');
      fs.renameSync(tmpFile, this.storeFile);
      this.dirty = false;
    } catch (err) {
      try {
        if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
      } catch {
        // 忽略临时文件清理异常
      }
      console.warn('[runtime/trace-store] 持久化追踪数据失败:', err);
    }
  }

  /** 清空同名 traceId 的旧 Span（与 RunStore.resetRun 对齐，安全支持重跑）。 */
  resetTrace(traceId: string): void {
    this.traces.set(traceId, []);
    this.persist();
  }

  /** 开启一个新的 Span（自动生成 spanId 与脱敏输入）。 */
  startSpan(params: {
    traceId: string;
    threadId?: string;
    parentSpanId?: string | null;
    name: string;
    kind: TraceSpanKind;
    runtimeId: string;
    executionMode: ExecutionMode;
    startedAt?: string;
    input?: Record<string, unknown>;
    attributes?: TraceSpan['attributes'];
  }): TraceSpan {
    const span: TraceSpan = {
      traceId: params.traceId,
      ...(params.threadId ? { threadId: params.threadId } : {}),
      spanId: `sp_${crypto.randomUUID().slice(0, 10)}`,
      parentSpanId: params.parentSpanId ?? null,
      name: params.name,
      kind: params.kind,
      status: 'running',
      runtimeId: params.runtimeId,
      executionMode: params.executionMode,
      startedAt: params.startedAt || new Date().toISOString(),
      endedAt: null,
      durationMs: null,
      ...(params.input ? { input: asSanitizedRecord(params.input, this.captureContent) } : {}),
      attributes: params.attributes ? { ...params.attributes } : undefined,
      events: [],
    };
    const existing = this.traces.get(params.traceId) || [];
    this.traces.set(params.traceId, trimSpansPreservingRoot(existing, span, MAX_SPANS_PER_TRACE));
    this.persist();
    return { ...span, events: [...span.events] };
  }

  /** 向指定 Span 追加一条轻量时间线事件标记。 */
  addSpanEvent(traceId: string, spanId: string, name: string, message: string): void {
    const list = this.traces.get(traceId);
    if (!list) return;
    const idx = list.findIndex((s) => s.spanId === spanId);
    if (idx < 0) return;
    const target = list[idx];
    const nextEvents = [
      ...target.events.slice(-19),
      { at: new Date().toISOString(), name, message: message.slice(0, 240) },
    ];
    list[idx] = { ...target, events: nextEvents };
    this.persist();
  }

  /** 结束一个 Span 并自动计算耗时（ms）；可同时合并输出、执行模式与扩展属性。 */
  endSpan(params: {
    traceId: string;
    spanId: string;
    status: Exclude<TraceSpanStatus, 'running'>;
    endedAt?: string;
    durationMsOverride?: number;
    executionMode?: ExecutionMode;
    output?: Record<string, unknown>;
    attributes?: TraceSpan['attributes'];
  }): TraceSpan | null {
    const list = this.traces.get(params.traceId);
    if (!list) return null;
    const idx = list.findIndex((s) => s.spanId === params.spanId);
    if (idx < 0) return null;

    const current = list[idx];
    const endedAt = params.endedAt || new Date().toISOString();
    const computedMs = Math.max(0, Date.parse(endedAt) - Date.parse(current.startedAt));
    const durationMs =
      typeof params.durationMsOverride === 'number' && Number.isFinite(params.durationMsOverride)
        ? Math.max(0, Math.round(params.durationMsOverride))
        : Number.isFinite(computedMs)
        ? Math.round(computedMs)
        : 0;

    const updated: TraceSpan = {
      ...current,
      status: params.status,
      endedAt,
      durationMs,
      executionMode: params.executionMode || current.executionMode,
      ...(params.output ? { output: asSanitizedRecord(params.output, this.captureContent) } : {}),
      attributes: {
        ...(current.attributes || {}),
        ...(params.attributes || {}),
      },
    };
    list[idx] = updated;
    // 根 Span 收口时立即刷盘，保证 Trace 完整持久化不丢失
    if (updated.parentSpanId === null) {
      this.dirty = true;
      this.flush();
    } else {
      this.persist();
    }
    return { ...updated, events: [...updated.events] };
  }

  /** 一步写入已完成的历史 Span（适合记录瞬时产物沉淀或回补 LLM 子节点）。 */
  recordInstantSpan(params: {
    traceId: string;
    threadId?: string;
    parentSpanId?: string | null;
    name: string;
    kind: TraceSpanKind;
    status: Exclude<TraceSpanStatus, 'running'>;
    runtimeId: string;
    executionMode: ExecutionMode;
    startedAt?: string;
    endedAt?: string;
    durationMs?: number;
    input?: Record<string, unknown>;
    output?: Record<string, unknown>;
    attributes?: TraceSpan['attributes'];
  }): TraceSpan {
    const now = new Date().toISOString();
    const startedAt = params.startedAt || now;
    const endedAt = params.endedAt || now;
    const span: TraceSpan = {
      traceId: params.traceId,
      ...(params.threadId ? { threadId: params.threadId } : {}),
      spanId: `sp_${crypto.randomUUID().slice(0, 10)}`,
      parentSpanId: params.parentSpanId ?? null,
      name: params.name,
      kind: params.kind,
      status: params.status,
      runtimeId: params.runtimeId,
      executionMode: params.executionMode,
      startedAt,
      endedAt,
      durationMs:
        typeof params.durationMs === 'number' && Number.isFinite(params.durationMs)
          ? Math.max(0, Math.round(params.durationMs))
          : Math.max(0, Math.round(Date.parse(endedAt) - Date.parse(startedAt))),
      ...(params.input ? { input: asSanitizedRecord(params.input, this.captureContent) } : {}),
      ...(params.output ? { output: asSanitizedRecord(params.output, this.captureContent) } : {}),
      attributes: params.attributes ? { ...params.attributes } : undefined,
      events: [],
    };
    const existing = this.traces.get(params.traceId) || [];
    this.traces.set(params.traceId, trimSpansPreservingRoot(existing, span, MAX_SPANS_PER_TRACE));
    this.persist();
    return { ...span, events: [] };
  }

  getSpans(traceId: string): TraceSpan[] {
    const list = this.traces.get(traceId) || [];
    return [...list].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  }

  listTraceIds(): string[] {
    return Array.from(this.traces.entries())
      .sort((a, b) => getTraceAnchorTime(b[1]).localeCompare(getTraceAnchorTime(a[1])))
      .map(([id]) => id);
  }

  /** 聚合全部 Trace 的运行健康度、耗时分位、Token 与工具维度统计。 */
  aggregate(): ObservabilityAggregate {
    const durations: number[] = [];
    let okCount = 0;
    let errorCount = 0;
    let cancelledCount = 0;
    let pausedCount = 0;
    let runningCount = 0;
    let totalTokens = 0;
    let promptTokens = 0;
    let completionTokens = 0;
    let hasEstimatedTokens = false;
    const byMode: Record<ExecutionMode, number> = { live: 0, simulated: 0, fallback: 0 };
    const byRuntime: Record<string, number> = {};
    const toolMap = new Map<string, { calls: number; errors: number; totalMs: number }>();

    for (const spans of this.traces.values()) {
      if (spans.length === 0) continue;
      const root = spans.find((s) => s.parentSpanId === null) || spans[0];
      if (root.status === 'ok') okCount += 1;
      else if (root.status === 'error') errorCount += 1;
      else if (root.status === 'cancelled') cancelledCount += 1;
      else if (root.status === 'paused') pausedCount += 1;
      else runningCount += 1;

      if (typeof root.durationMs === 'number') durations.push(root.durationMs);
      byRuntime[root.runtimeId] = (byRuntime[root.runtimeId] || 0) + 1;

      const metrics = computeTraceMetrics(spans);
      totalTokens += metrics.totalTokens;
      promptTokens += metrics.promptTokens;
      completionTokens += metrics.completionTokens;
      if (metrics.estimatedTokens) hasEstimatedTokens = true;

      if (metrics.fallbackCount > 0) byMode.fallback += 1;
      else if (root.executionMode === 'live') byMode.live += 1;
      else byMode.simulated += 1;

      for (const s of spans) {
        if (s.kind !== 'tool_call') continue;
        const toolName = s.attributes?.toolName || s.name.replace(/^tool:/, '');
        const entry = toolMap.get(toolName) || { calls: 0, errors: 0, totalMs: 0 };
        entry.calls += 1;
        if (s.status === 'error') entry.errors += 1;
        entry.totalMs += s.durationMs || 0;
        toolMap.set(toolName, entry);
      }
    }

    durations.sort((a, b) => a - b);
    const avgDurationMs =
      durations.length > 0
        ? Math.round(durations.reduce((acc, d) => acc + d, 0) / durations.length)
        : 0;
    const p95Idx = durations.length > 0 ? Math.min(durations.length - 1, Math.floor(durations.length * 0.95)) : 0;
    const p95DurationMs = durations.length > 0 ? durations[p95Idx] : 0;

    return {
      totalTraces: this.traces.size,
      okCount,
      errorCount,
      cancelledCount,
      pausedCount,
      runningCount,
      avgDurationMs,
      p95DurationMs,
      totalTokens,
      promptTokens,
      completionTokens,
      hasEstimatedTokens,
      byMode,
      byRuntime,
      toolStats: Array.from(toolMap.entries()).map(([toolName, stat]) => ({
        toolName,
        calls: stat.calls,
        errors: stat.errors,
        avgDurationMs: stat.calls > 0 ? Math.round(stat.totalMs / stat.calls) : 0,
      })),
    };
  }
}
