/**
 * Agent 可观测性追踪面板（Trace / Waterfall Span Inspector）。
 *
 * 严格遵循 Visuna Atelier Workbench 账本美学（矿物棉纸 / 1px 发丝线 / 等宽表格数字 / 零胶囊堆叠），
 * 面向 Mock / OpenCode / Pi 等任意实现了 AgentRuntime SPI 的运行时，可视化呈现每个关键环节：
 * agent_run → skill_load → context_build → tool_call → llm_call / artifact_emit → approval_gate。
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Cpu,
  GitBranch,
  Layers,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Terminal,
  Wrench,
} from 'lucide-react';

type TraceSpanKind =
  | 'agent_run'
  | 'skill_load'
  | 'context_build'
  | 'tool_call'
  | 'llm_call'
  | 'artifact_emit'
  | 'approval_gate'
  | 'workflow_step';

type TraceSpanStatus = 'running' | 'ok' | 'error' | 'cancelled' | 'paused';
type ExecutionMode = 'live' | 'simulated' | 'fallback';

interface TraceTokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimated?: boolean;
}

interface TraceSpanEvent {
  at: string;
  name: string;
  message: string;
}

interface TraceSpan {
  traceId: string;
  threadId?: string;
  spanId: string;
  parentSpanId: string | null;
  name: string;
  kind: TraceSpanKind;
  status: TraceSpanStatus;
  runtimeId: string;
  executionMode: ExecutionMode;
  startedAt: string;
  endedAt: string | null;
  durationMs: number | null;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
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
    otel?: Record<string, string | number | boolean>;
    [key: string]: unknown;
  };
  events: TraceSpanEvent[];
}

interface TraceMetrics {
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

interface TraceSummaryView {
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

interface TraceDetailView extends TraceSummaryView {
  spans: TraceSpan[];
}

interface ObservabilityAggregate {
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

interface CanonicalEvent {
  seq: number;
  type: string;
  runId: string;
  runtimeId: string;
  executionMode: ExecutionMode;
  message: string;
  at: string;
  data?: Record<string, unknown>;
}

interface TreeNode {
  span: TraceSpan;
  depth: number;
  hasChildren: boolean;
  offsetMs: number;
  durationMs: number;
}

export interface AgentTracePanelProps {
  /** 从「AI 探索」弹层跳转过来时预选中的 traceId（等于 runId） */
  initialTraceId?: string | null;
  onConsumedInitialTrace?: () => void;
}

const SPAN_KIND_META: Record<
  TraceSpanKind,
  {
    label: string;
    shortTag: string;
    barClass: string;
    textClass: string;
    icon: React.FC<{ className?: string }>;
  }
> = {
  agent_run: {
    label: '运行根帧',
    shortTag: 'RUN',
    barClass: 'bg-foreground/75',
    textClass: 'text-foreground',
    icon: Activity,
  },
  skill_load: {
    label: '技能装载',
    shortTag: 'SKILL',
    barClass: 'bg-brand/75',
    textClass: 'text-brand-strong',
    icon: BookOpen,
  },
  context_build: {
    label: '上下文装配',
    shortTag: 'CTX',
    barClass: 'bg-muted-foreground/65',
    textClass: 'text-muted-foreground',
    icon: Layers,
  },
  tool_call: {
    label: '工具调用',
    shortTag: 'TOOL',
    barClass: 'bg-brand-strong',
    textClass: 'text-brand-strong',
    icon: Wrench,
  },
  llm_call: {
    label: '模型推理',
    shortTag: 'LLM',
    barClass: 'bg-warning/85',
    textClass: 'text-warning',
    icon: Sparkles,
  },
  artifact_emit: {
    label: '产物沉淀',
    shortTag: 'ART',
    barClass: 'bg-success/85',
    textClass: 'text-success',
    icon: Box,
  },
  approval_gate: {
    label: '人工审批门',
    shortTag: 'GATE',
    barClass: 'bg-warning',
    textClass: 'text-warning',
    icon: ShieldCheck,
  },
  workflow_step: {
    label: '流程节点',
    shortTag: 'STEP',
    barClass: 'bg-foreground/55',
    textClass: 'text-foreground',
    icon: GitBranch,
  },
};

function formatDuration(ms: number | null | undefined): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

function formatClock(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('zh-CN', { hour12: false });
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')} ${d.toLocaleTimeString('zh-CN', {
    hour12: false,
  })}`;
}

function statusLabel(status: TraceSpanStatus): string {
  switch (status) {
    case 'ok':
      return '成功';
    case 'running':
      return '执行中';
    case 'paused':
      return '待审批';
    case 'cancelled':
      return '已取消';
    case 'error':
      return '异常';
  }
}

function statusTone(status: TraceSpanStatus): string {
  switch (status) {
    case 'ok':
      return 'text-success';
    case 'running':
      return 'text-brand-strong';
    case 'paused':
      return 'text-warning';
    case 'cancelled':
      return 'text-muted-foreground';
    case 'error':
      return 'text-destructive';
  }
}

function modeBadge(mode: ExecutionMode): { label: string; tone: string } {
  if (mode === 'live') {
    return { label: 'live', tone: 'border-success/40 bg-success/10 text-success' };
  }
  if (mode === 'fallback') {
    return { label: 'fallback', tone: 'border-warning/40 bg-warning/10 text-warning' };
  }
  return { label: 'simulated', tone: 'border-border bg-secondary text-muted-foreground' };
}

function StatusIcon({ status, className = 'h-3.5 w-3.5' }: { status: TraceSpanStatus; className?: string }) {
  if (status === 'ok') return <CheckCircle2 className={`${className} text-success`} aria-hidden="true" />;
  if (status === 'running') return <Loader2 className={`${className} animate-spin text-brand-strong`} aria-hidden="true" />;
  if (status === 'paused') return <ShieldCheck className={`${className} text-warning`} aria-hidden="true" />;
  if (status === 'cancelled') return <Square className={`${className} text-muted-foreground`} aria-hidden="true" />;
  return <AlertTriangle className={`${className} text-destructive`} aria-hidden="true" />;
}

/**
 * 将平铺 Span 列表按 parentSpanId 还原为 DFS 瀑布树，
 * 同时容错孤儿节点（父 Span 缺失或超限裁剪时自动挂至根级）。
 */
function buildWaterfallTree(spans: TraceSpan[], collapsedIds: Set<string>, totalDurationMs: number): TreeNode[] {
  if (spans.length === 0) return [];
  const byId = new Map<string, TraceSpan>();
  const childrenMap = new Map<string, TraceSpan[]>();

  for (const s of spans) {
    byId.set(s.spanId, s);
  }

  const roots: TraceSpan[] = [];
  for (const s of spans) {
    if (s.parentSpanId && byId.has(s.parentSpanId) && s.parentSpanId !== s.spanId) {
      const list = childrenMap.get(s.parentSpanId) || [];
      list.push(s);
      childrenMap.set(s.parentSpanId, list);
    } else {
      roots.push(s);
    }
  }

  const byStart = (a: TraceSpan, b: TraceSpan) => Date.parse(a.startedAt) - Date.parse(b.startedAt);
  roots.sort(byStart);
  for (const list of childrenMap.values()) {
    list.sort(byStart);
  }

  const rootStartMs = Date.parse(roots[0].startedAt);
  const visited = new Set<string>();
  const result: TreeNode[] = [];

  const visit = (node: TraceSpan, depth: number) => {
    if (visited.has(node.spanId)) return;
    visited.add(node.spanId);
    const children = childrenMap.get(node.spanId) || [];
    const startMs = Date.parse(node.startedAt);
    const rawOffset = Number.isFinite(startMs - rootStartMs) ? Math.max(0, startMs - rootStartMs) : 0;
    const rawDur =
      typeof node.durationMs === 'number'
        ? Math.max(0, node.durationMs)
        : Math.max(0, (node.endedAt ? Date.parse(node.endedAt) : Date.now()) - startMs);
    const cappedDur = Math.min(rawDur, Math.max(1, totalDurationMs) - Math.min(rawOffset, totalDurationMs));

    result.push({
      span: node,
      depth: Math.min(depth, 5),
      hasChildren: children.length > 0,
      offsetMs: rawOffset,
      durationMs: Number.isFinite(cappedDur) ? Math.max(0, rawDur) : 0,
    });

    if (!collapsedIds.has(node.spanId)) {
      for (const child of children) {
        visit(child, depth + 1);
      }
    }
  };

  for (const r of roots) {
    visit(r, 0);
  }
  return result;
}

function CopyButton({ text, label = '复制' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    try {
      void navigator.clipboard?.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // 忽略剪贴板受限环境
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 rounded-[2px] border border-border bg-card px-2 py-0.5 font-mono text-[10px] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
      title={label}
    >
      {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
      <span>{copied ? '已复制' : label}</span>
    </button>
  );
}

export const AgentTracePanel: React.FC<AgentTracePanelProps> = ({
  initialTraceId,
  onConsumedInitialTrace,
}) => {
  const [traces, setTraces] = useState<TraceSummaryView[]>([]);
  const [summary, setSummary] = useState<ObservabilityAggregate | null>(null);
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(initialTraceId || null);
  const [detail, setDetail] = useState<TraceDetailView | null>(null);
  const [events, setEvents] = useState<CanonicalEvent[]>([]);
  const [selectedSpanId, setSelectedSpanId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'io' | 'attrs' | 'events'>('io');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());

  const [searchQuery, setSearchQuery] = useState('');
  const [threadFilter, setThreadFilter] = useState('');
  const [runtimeFilter, setRuntimeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [autoRefresh, setAutoRefresh] = useState(false);

  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 拉取 Trace 列表与全局聚合指标
  const fetchList = useCallback(async () => {
    setLoadingList(true);
    try {
      const params = new URLSearchParams();
      if (runtimeFilter !== 'all') params.set('runtimeId', runtimeFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (modeFilter !== 'all') params.set('mode', modeFilter);
      if (threadFilter.trim()) params.set('threadId', threadFilter.trim());
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      const qs = params.toString();
      const resp = await fetch(`/api/observability/traces${qs ? `?${qs}` : ''}`);
      if (!resp.ok) throw new Error(`拉取追踪列表失败 (${resp.status})`);
      const data = await resp.json();
      const nextTraces = Array.isArray(data.traces) ? (data.traces as TraceSummaryView[]) : [];
      setTraces(nextTraces);
      setSummary(data.summary || null);
      setErrorMsg(null);

      setSelectedTraceId((prev) => {
        if (initialTraceId && nextTraces.some((t) => t.traceId === initialTraceId)) {
          return initialTraceId;
        }
        if (prev && nextTraces.some((t) => t.traceId === prev)) return prev;
        return nextTraces[0]?.traceId || null;
      });
    } catch (err: any) {
      setErrorMsg(err?.message || '无法连接可观测性接口');
    } finally {
      setLoadingList(false);
    }
  }, [runtimeFilter, statusFilter, modeFilter, threadFilter, searchQuery, initialTraceId]);

  // 拉取单个 Trace 的完整 Span 树与关联 AgentEvent 序列
  const fetchDetail = useCallback(async (traceId: string) => {
    setLoadingDetail(true);
    try {
      const resp = await fetch(`/api/observability/traces/${encodeURIComponent(traceId)}`);
      if (!resp.ok) {
        if (resp.status === 404) {
          setDetail(null);
          setEvents([]);
          return;
        }
        throw new Error(`拉取 Trace 详情失败 (${resp.status})`);
      }
      const data = await resp.json();
      const nextDetail = data.trace as TraceDetailView;
      setDetail(nextDetail);
      setEvents(Array.isArray(data.events) ? (data.events as CanonicalEvent[]) : []);
      setSelectedSpanId((prev) => {
        if (prev && nextDetail.spans.some((s) => s.spanId === prev)) return prev;
        const root = nextDetail.spans.find((s) => s.parentSpanId === null) || nextDetail.spans[0];
        return root?.spanId || null;
      });
    } catch (err: any) {
      setErrorMsg(err?.message || '读取 Trace 详情失败');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  useEffect(() => {
    if (initialTraceId) {
      setSelectedTraceId(initialTraceId);
      setCollapsedIds(new Set());
      onConsumedInitialTrace?.();
    }
  }, [initialTraceId, onConsumedInitialTrace]);

  useEffect(() => {
    if (!selectedTraceId) {
      setDetail(null);
      setEvents([]);
      setSelectedSpanId(null);
      return;
    }
    setCollapsedIds(new Set());
    void fetchDetail(selectedTraceId);
  }, [selectedTraceId, fetchDetail]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      void fetchList();
      if (selectedTraceId) void fetchDetail(selectedTraceId);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, fetchList, fetchDetail, selectedTraceId]);

  const totalDurationMs = useMemo(() => {
    if (!detail) return 1;
    return Math.max(1, detail.totalDurationMs);
  }, [detail]);

  const waterfallNodes = useMemo(() => {
    if (!detail) return [];
    return buildWaterfallTree(detail.spans, collapsedIds, totalDurationMs);
  }, [detail, collapsedIds, totalDurationMs]);

  const selectedSpan = useMemo(() => {
    if (!detail || !selectedSpanId) return null;
    return detail.spans.find((s) => s.spanId === selectedSpanId) || null;
  }, [detail, selectedSpanId]);

  const rootStartMs = useMemo(() => {
    if (!detail || detail.spans.length === 0) return 0;
    const root = detail.spans.find((s) => s.parentSpanId === null) || detail.spans[0];
    const t = Date.parse(root.startedAt);
    return Number.isFinite(t) ? t : 0;
  }, [detail]);

  const toggleCollapse = (spanId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(spanId)) next.delete(spanId);
      else next.add(spanId);
      return next;
    });
  };

  const runtimeBreakdownText = useMemo(() => {
    if (!summary) return '暂无运行数据';
    const entries = Object.entries(summary.byRuntime);
    if (entries.length === 0) return '暂无运行数据';
    return entries.map(([rt, count]) => `${rt} ${count}`).join(' · ');
  }, [summary]);

  const runtimeOptions = useMemo(() => {
    const keys = new Set(['mock', 'opencode', 'pi']);
    if (summary) {
      for (const k of Object.keys(summary.byRuntime)) keys.add(k);
    }
    return Array.from(keys);
  }, [summary]);

  const handleRefreshAll = () => {
    void fetchList();
    if (selectedTraceId) void fetchDetail(selectedTraceId);
  };

  return (
    <div className="space-y-4">
      {/* 1. 全局可观测性聚合指标栏 */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[2px] border border-border bg-border md:grid-cols-4">
        <div className="min-w-0 space-y-1.5 border-t-2 border-t-brand bg-card p-3.5">
          <span className="block truncate font-mono text-[11px] tracking-[0.04em] text-muted-foreground">
            追踪总数 (Traces)
          </span>
          <span className="block font-mono text-2xl font-semibold leading-none tabular-nums text-foreground">
            {(summary?.totalTraces ?? 0).toLocaleString()}
          </span>
          <span className="block truncate font-mono text-[11px] text-muted-foreground">
            {runtimeBreakdownText}
          </span>
        </div>

        <div className="min-w-0 space-y-1.5 bg-card p-3.5">
          <span className="block truncate font-mono text-[11px] tracking-[0.04em] text-muted-foreground">
            状态分布
          </span>
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 font-mono text-sm font-semibold tabular-nums">
            <span className="text-success">{summary?.okCount ?? 0} 成功</span>
            <span className="text-destructive">{summary?.errorCount ?? 0} 异常</span>
            {(summary?.pausedCount ?? 0) > 0 && (
              <span className="text-warning">{summary?.pausedCount} 待审</span>
            )}
          </div>
          <span className="block truncate font-mono text-[11px] text-muted-foreground">
            取消 {summary?.cancelledCount ?? 0} · 执行中 {summary?.runningCount ?? 0}
          </span>
        </div>

        <div className="min-w-0 space-y-1.5 bg-card p-3.5">
          <span className="block truncate font-mono text-[11px] tracking-[0.04em] text-muted-foreground">
            平均 / P95 耗时
          </span>
          <span className="block font-mono text-xl font-semibold leading-none tabular-nums text-foreground">
            {summary && summary.totalTraces > 0 ? formatDuration(summary.avgDurationMs) : '—'}
          </span>
          <span className="block truncate font-mono text-[11px] tabular-nums text-muted-foreground">
            P95：{summary && summary.totalTraces > 0 ? formatDuration(summary.p95DurationMs) : '—'}
          </span>
        </div>

        <div className="min-w-0 space-y-1.5 bg-card p-3.5">
          <span className="block truncate font-mono text-[11px] tracking-[0.04em] text-muted-foreground">
            累计 Token 消耗
          </span>
          <span className="block font-mono text-2xl font-semibold leading-none tabular-nums text-foreground">
            {summary?.hasEstimatedTokens ? '~' : ''}
            {(summary?.totalTokens ?? 0).toLocaleString()}
          </span>
          <span className="block truncate font-mono text-[11px] text-muted-foreground">
            {summary?.hasEstimatedTokens
              ? '含字符估算（降级/模拟调用）'
              : '仅统计 llm_call 节点（避免重复）'}
          </span>
        </div>
      </div>

      {/* 2. 工具级耗时与错误率细条 */}
      {summary && summary.toolStats.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[2px] border border-border bg-secondary/35 px-4 py-2 font-mono text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Wrench className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
            <span>工具性能：</span>
          </span>
          {summary.toolStats.map((tool) => (
            <div key={tool.toolName} className="inline-flex items-center gap-2 tabular-nums">
              <span className="font-semibold text-foreground">{tool.toolName}</span>
              <span className="text-muted-foreground">×{tool.calls}</span>
              <span className="text-muted-foreground">{formatDuration(tool.avgDurationMs)}</span>
              {tool.errors > 0 && <span className="text-destructive">错误 {tool.errors}</span>}
            </div>
          ))}
        </div>
      )}

      {/* 3. 筛选与刷新工具栏 */}
      <div className="flex flex-wrap items-center gap-2 rounded-[2px] border border-border bg-card p-2.5">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="检索 Trace ID、课题名称、运行时或模型…"
            className="h-8 w-full rounded-[2px] border border-border bg-input pl-8 pr-3 font-mono text-[11px] text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none"
          />
        </div>

        <select
          aria-label="按运行时筛选"
          value={runtimeFilter}
          onChange={(e) => setRuntimeFilter(e.target.value)}
          className="h-8 rounded-[2px] border border-border bg-input px-2.5 font-mono text-[11px] text-foreground focus:border-brand focus:outline-none"
        >
          <option value="all">全部运行时</option>
          {runtimeOptions.map((rt) => (
            <option key={rt} value={rt}>
              runtime: {rt}
            </option>
          ))}
        </select>

        <select
          aria-label="按执行模式筛选"
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
          className="h-8 rounded-[2px] border border-border bg-input px-2.5 font-mono text-[11px] text-foreground focus:border-brand focus:outline-none"
        >
          <option value="all">全部模式</option>
          <option value="live">live（真实）</option>
          <option value="simulated">simulated（模拟）</option>
          <option value="fallback">fallback（降级）</option>
        </select>

        <select
          aria-label="按状态筛选"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-8 rounded-[2px] border border-border bg-input px-2.5 font-mono text-[11px] text-foreground focus:border-brand focus:outline-none"
        >
          <option value="all">全部状态</option>
          <option value="ok">成功 (ok)</option>
          <option value="running">执行中 (running)</option>
          <option value="paused">待审批 (paused)</option>
          <option value="cancelled">已取消 (cancelled)</option>
          <option value="error">异常 (error)</option>
        </select>

        <button
          type="button"
          onClick={() => setAutoRefresh((v) => !v)}
          className={`inline-flex h-8 items-center gap-1.5 rounded-[2px] border px-2.5 font-mono text-[11px] transition-colors ${
            autoRefresh
              ? 'border-brand bg-secondary text-brand-strong'
              : 'border-border bg-card text-muted-foreground hover:text-foreground'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${autoRefresh ? 'bg-brand animate-pulse' : 'bg-muted-foreground/40'}`}
          />
          <span>5s 轮询</span>
        </button>

        <button
          type="button"
          onClick={handleRefreshAll}
          disabled={loadingList}
          className="inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-border bg-card px-2.5 font-mono text-[11px] text-foreground transition-colors hover:bg-secondary disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>刷新</span>
        </button>
      </div>

      {threadFilter && (
        <div className="flex items-center justify-between gap-2 rounded-[2px] border border-brand/35 bg-secondary/50 px-3.5 py-2 font-mono text-[11px] text-foreground">
          <span>
            当前仅显示会话 <span className="font-semibold text-brand-strong">{threadFilter}</span> 下的追踪记录
          </span>
          <button
            type="button"
            onClick={() => setThreadFilter('')}
            className="rounded-[2px] border border-border bg-card px-2 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
          >
            清除筛选
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-[2px] border border-destructive/35 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 4. 主从式 Trace 列表 + 瀑布流详情检视台 */}
      {traces.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[2px] border border-border bg-card px-6 py-16 text-center">
          <Activity className="mb-3 h-7 w-7 text-muted-foreground/50" aria-hidden="true" />
          <h4 className="font-editorial text-xl text-foreground">暂无 Agent 追踪记录</h4>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
            前往「主题预研」点击「AI 探索」发起一次运行后，完整的 Skill 装载、上下文装配、工具调用、大模型推理与产物沉淀瀑布流将自动归档至此。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[2px] border border-border bg-border lg:grid-cols-12">
          {/* 左侧：Trace 列表 */}
          <div className="flex max-h-[760px] flex-col bg-card lg:col-span-4">
            <div className="flex items-center justify-between border-b border-border bg-secondary/45 px-3.5 py-2 font-mono text-[11px] text-muted-foreground">
              <span>追踪队列</span>
              <span className="tabular-nums">{traces.length} 条</span>
            </div>
            <div className="divide-y divide-border overflow-y-auto">
              {traces.map((t) => {
                const active = t.traceId === selectedTraceId;
                const badge = modeBadge(t.executionMode);
                return (
                  <button
                    key={t.traceId}
                    type="button"
                    onClick={() => setSelectedTraceId(t.traceId)}
                    className={`w-full px-3.5 py-3 text-left transition-colors ${
                      active
                        ? 'border-l-2 border-l-brand bg-secondary/60'
                        : 'border-l-2 border-l-transparent hover:bg-secondary/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <StatusIcon status={t.status} />
                        <span className="truncate text-xs font-semibold text-foreground">
                          {t.title}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-foreground">
                        {formatDuration(t.totalDurationMs)}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                      <span className={`rounded-[2px] border px-1.5 py-0.5 ${badge.tone}`}>
                        {badge.label}
                      </span>
                      <span className="rounded-[2px] border border-border bg-background px-1.5 py-0.5 text-muted-foreground">
                        {t.runtimeId}
                      </span>
                      <span className="text-muted-foreground tabular-nums">
                        {t.metrics.spanCount} spans
                      </span>
                      {t.metrics.totalTokens > 0 && (
                        <span className="text-muted-foreground tabular-nums">
                          {t.metrics.estimatedTokens ? '~' : ''}
                          {t.metrics.totalTokens} tok
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10px] text-muted-foreground">
                      <span className="truncate">{t.traceId}</span>
                      <span className="shrink-0 tabular-nums">{formatDateTime(t.startedAt)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 右侧：瀑布流时间轴 + Span 详情 */}
          <div className="flex min-w-0 flex-col bg-card lg:col-span-8">
            {loadingDetail && !detail ? (
              <div className="flex flex-1 items-center justify-center py-20 text-xs text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-brand-strong" />
                正在读取 Span 追踪树…
              </div>
            ) : !detail ? (
              <div className="flex flex-1 items-center justify-center py-20 text-xs text-muted-foreground">
                请从左侧选择一条 Trace 查看详情
              </div>
            ) : (
              <>
                {/* Trace 概览头 */}
                <div className="border-b border-border bg-secondary/30 px-4 py-3 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusIcon status={detail.status} className="h-4 w-4" />
                        <h4 className="font-editorial text-lg leading-tight text-foreground">
                          {detail.title}
                        </h4>
                        <span
                          className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] ${
                            modeBadge(detail.executionMode).tone
                          }`}
                        >
                          {detail.executionMode}
                        </span>
                        <span className={`font-mono text-[11px] font-medium ${statusTone(detail.status)}`}>
                          {statusLabel(detail.status)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] text-muted-foreground">
                        <span>traceId: {detail.traceId}</span>
                        <CopyButton text={detail.traceId} label="复制 ID" />
                        {detail.threadId && (
                          <>
                            <span>·</span>
                            <button
                              type="button"
                              onClick={() => setThreadFilter(detail.threadId || '')}
                              className="underline decoration-dotted underline-offset-2 hover:text-brand-strong"
                              title="按该会话 threadId 筛选"
                            >
                              thread: {detail.threadId}
                            </button>
                          </>
                        )}
                        <span>·</span>
                        <span>runtime={detail.runtimeId}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Cpu className="h-3 w-3" aria-hidden="true" />
                          {detail.model}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 text-right font-mono">
                      <div className="text-base font-semibold tabular-nums text-foreground">
                        {formatDuration(detail.totalDurationMs)}
                      </div>
                      <div className="text-[10px] tabular-nums text-muted-foreground">
                        始于 {formatClock(detail.startedAt)}
                      </div>
                    </div>
                  </div>

                  {/* 子级指标汇总 */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border/60 pt-2 font-mono text-[11px] text-muted-foreground tabular-nums">
                    <span>Span {detail.metrics.spanCount}</span>
                    <span>工具 {detail.metrics.toolCallCount}</span>
                    <span>LLM {detail.metrics.llmCallCount}</span>
                    <span>产物 {detail.metrics.artifactCount}</span>
                    {detail.metrics.fallbackCount > 0 && (
                      <span className="text-warning">降级 {detail.metrics.fallbackCount}</span>
                    )}
                    {detail.metrics.errorCount > 0 && (
                      <span className="text-destructive">错误 {detail.metrics.errorCount}</span>
                    )}
                    <span>
                      Token {detail.metrics.estimatedTokens ? '~' : ''}
                      {detail.metrics.totalTokens.toLocaleString()}
                      {detail.metrics.estimatedTokens ? '（含估算）' : ''}
                    </span>
                  </div>
                </div>

                {/* 交互式瀑布流时间轴 */}
                <div className="border-b border-border">
                  {/* 时间标尺 */}
                  <div className="grid grid-cols-12 items-center border-b border-border bg-secondary/45 px-3 py-1.5 font-mono text-[10px] text-muted-foreground">
                    <div className="col-span-6 pr-2">Span 链路树（点击节点检视详情）</div>
                    <div className="col-span-6 flex items-center justify-between pl-2 tabular-nums">
                      <span>0 ms</span>
                      <span>{formatDuration(totalDurationMs * 0.25)}</span>
                      <span>{formatDuration(totalDurationMs * 0.5)}</span>
                      <span>{formatDuration(totalDurationMs * 0.75)}</span>
                      <span>{formatDuration(totalDurationMs)}</span>
                    </div>
                  </div>

                  <div className="max-h-[320px] divide-y divide-border/60 overflow-y-auto">
                    {waterfallNodes.map(({ span, depth, hasChildren, offsetMs, durationMs }) => {
                      const meta = SPAN_KIND_META[span.kind] || SPAN_KIND_META.workflow_step;
                      const Icon = meta.icon;
                      const isSelected = span.spanId === selectedSpanId;
                      const isCollapsed = collapsedIds.has(span.spanId);
                      const leftPct = Math.min(98, Math.max(0, (offsetMs / totalDurationMs) * 100));
                      const widthPct = Math.min(
                        100 - leftPct,
                        Math.max(1.2, (durationMs / totalDurationMs) * 100)
                      );
                      const barColor =
                        span.status === 'error'
                          ? 'bg-destructive/85'
                          : span.status === 'cancelled'
                          ? 'bg-muted-foreground/45'
                          : meta.barClass;

                      return (
                        <div
                          key={span.spanId}
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedSpanId(span.spanId)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedSpanId(span.spanId);
                            }
                          }}
                          className={`grid cursor-pointer grid-cols-12 items-center px-3 py-1.5 text-xs transition-colors ${
                            isSelected ? 'bg-secondary/80' : 'hover:bg-secondary/35'
                          }`}
                        >
                          <div
                            className="col-span-6 flex min-w-0 items-center gap-1.5 pr-2"
                            style={{ paddingLeft: `${depth * 14}px` }}
                          >
                            {hasChildren ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleCollapse(span.spanId);
                                }}
                                className="rounded-[2px] p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
                                aria-label={isCollapsed ? '展开子节点' : '折叠子节点'}
                              >
                                {isCollapsed ? (
                                  <ChevronRight className="h-3 w-3" />
                                ) : (
                                  <ChevronDown className="h-3 w-3" />
                                )}
                              </button>
                            ) : (
                              <span className="inline-block w-4 shrink-0" />
                            )}
                            <Icon className={`h-3 w-3 shrink-0 ${meta.textClass}`} />
                            <span className={`font-mono text-[9px] font-semibold shrink-0 ${meta.textClass}`}>
                              {meta.shortTag}
                            </span>
                            <span
                              className={`truncate text-[11px] ${
                                isSelected ? 'font-semibold text-foreground' : 'text-foreground/90'
                              }`}
                              title={span.name}
                            >
                              {span.name}
                            </span>
                            {span.status === 'error' && (
                              <AlertTriangle className="h-3 w-3 shrink-0 text-destructive" aria-hidden="true" />
                            )}
                            {span.executionMode === 'fallback' && span.kind === 'llm_call' && (
                              <span className="shrink-0 font-mono text-[9px] text-warning">降级</span>
                            )}
                          </div>

                          <div className="col-span-6 flex items-center gap-2 pl-2">
                            <div className="relative h-4 flex-1 overflow-hidden rounded-[2px] bg-secondary/70">
                              <div
                                className={`absolute top-1 bottom-1 rounded-[1px] transition-all ${barColor}`}
                                style={{
                                  left: `${leftPct}%`,
                                  width: `${widthPct}%`,
                                }}
                                title={`${span.name} · +${Math.round(offsetMs)}ms · 耗时 ${formatDuration(durationMs)}`}
                              />
                            </div>
                            <span className="w-14 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted-foreground">
                              {formatDuration(durationMs)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Span 详情检视器 */}
                <div className="flex-1 bg-background/40">
                  {!selectedSpan ? (
                    <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                      点击上方瀑布流任意节点以检查输入输出与指标
                    </div>
                  ) : (
                    <div className="flex flex-col">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-2.5">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span
                            className={`rounded-[2px] border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                              (SPAN_KIND_META[selectedSpan.kind] || SPAN_KIND_META.workflow_step).textClass
                            }`}
                          >
                            {(SPAN_KIND_META[selectedSpan.kind] || SPAN_KIND_META.workflow_step).label}
                          </span>
                          <span className="truncate font-mono text-xs font-semibold text-foreground">
                            {selectedSpan.name}
                          </span>
                          <span className={`font-mono text-[10px] ${statusTone(selectedSpan.status)}`}>
                            · {statusLabel(selectedSpan.status)}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 font-mono text-[10px] text-muted-foreground tabular-nums">
                          <span>
                            偏移 +
                            {Math.max(
                              0,
                              Math.round(Date.parse(selectedSpan.startedAt) - rootStartMs)
                            )}{' '}
                            ms
                          </span>
                          <span>耗时 {formatDuration(selectedSpan.durationMs)}</span>
                          <CopyButton text={selectedSpan.spanId} label="spanId" />
                        </div>
                      </div>

                      {/* 详情子标签 */}
                      <div className="flex items-center gap-4 border-b border-border bg-card px-4 font-mono text-[11px]">
                        {[
                          { id: 'io' as const, label: '输入 / 输出' },
                          { id: 'attrs' as const, label: '属性与指标' },
                          { id: 'events' as const, label: `关联事件 (${events.length})` },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setInspectorTab(tab.id)}
                            className={`border-b-2 py-2 transition-colors ${
                              inspectorTab === tab.id
                                ? 'border-brand font-semibold text-foreground'
                                : 'border-transparent text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <div className="p-4">
                        {inspectorTab === 'io' && (
                          <div className="space-y-3">
                            {(selectedSpan.input?._contentCaptured === false ||
                              selectedSpan.output?._contentCaptured === false) && (
                              <div className="flex items-center gap-2 rounded-[2px] border border-brand/35 bg-secondary/45 px-3 py-2 font-mono text-[10px] text-foreground">
                                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand-strong" aria-hidden="true" />
                                <span>
                                  隐私保护模式已开启（TRACE_CAPTURE_CONTENT=false）：此处仅保留字段键名、字节数与 SHA-256 摘要，不记录明文正文。
                                </span>
                              </div>
                            )}
                            <p className="font-mono text-[10px] text-muted-foreground">
                              写入前已自动脱敏：敏感密钥 / Token / 密码字段已遮罩，Base64 图片载荷已替换为摘要占位。
                            </p>
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                              <div className="overflow-hidden rounded-[2px] border border-border bg-card">
                                <div className="flex items-center justify-between border-b border-border bg-secondary/45 px-3 py-1.5 font-mono text-[10px] text-muted-foreground">
                                  <span>INPUT（入参快照）</span>
                                  {selectedSpan.input && (
                                    <CopyButton
                                      text={JSON.stringify(selectedSpan.input, null, 2)}
                                      label="复制"
                                    />
                                  )}
                                </div>
                                <pre className="max-h-60 overflow-auto p-3 font-mono text-[11px] leading-relaxed text-foreground">
                                  {selectedSpan.input
                                    ? JSON.stringify(selectedSpan.input, null, 2)
                                    : '（无记录入参）'}
                                </pre>
                              </div>

                              <div className="overflow-hidden rounded-[2px] border border-border bg-card">
                                <div className="flex items-center justify-between border-b border-border bg-secondary/45 px-3 py-1.5 font-mono text-[10px] text-muted-foreground">
                                  <span>OUTPUT（出参快照）</span>
                                  {selectedSpan.output && (
                                    <CopyButton
                                      text={JSON.stringify(selectedSpan.output, null, 2)}
                                      label="复制"
                                    />
                                  )}
                                </div>
                                <pre className="max-h-60 overflow-auto p-3 font-mono text-[11px] leading-relaxed text-foreground">
                                  {selectedSpan.output
                                    ? JSON.stringify(selectedSpan.output, null, 2)
                                    : '（无记录出参）'}
                                </pre>
                              </div>
                            </div>
                          </div>
                        )}

                        {inspectorTab === 'attrs' && (
                          <div className="space-y-3">
                            {selectedSpan.attributes?.error && (
                              <div className="flex items-start gap-2 rounded-[2px] border border-destructive/35 bg-destructive/10 p-2.5 text-xs text-destructive">
                                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                <span className="font-mono text-[11px]">{selectedSpan.attributes.error}</span>
                              </div>
                            )}

                            {selectedSpan.attributes?.tokenUsage && (
                              <div className="grid grid-cols-3 gap-px overflow-hidden rounded-[2px] border border-border bg-border font-mono text-[11px]">
                                <div className="bg-card px-3 py-2">
                                  <div className="text-[10px] text-muted-foreground">Prompt Tokens</div>
                                  <div className="mt-0.5 font-semibold tabular-nums text-foreground">
                                    {selectedSpan.attributes.tokenUsage.promptTokens.toLocaleString()}
                                  </div>
                                </div>
                                <div className="bg-card px-3 py-2">
                                  <div className="text-[10px] text-muted-foreground">Completion Tokens</div>
                                  <div className="mt-0.5 font-semibold tabular-nums text-foreground">
                                    {selectedSpan.attributes.tokenUsage.completionTokens.toLocaleString()}
                                  </div>
                                </div>
                                <div className="bg-card px-3 py-2">
                                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                                    <span>Total Tokens</span>
                                    <span
                                      className={
                                        selectedSpan.attributes.tokenUsage.estimated
                                          ? 'text-warning'
                                          : 'text-success'
                                      }
                                    >
                                      {selectedSpan.attributes.tokenUsage.estimated ? '估算' : '实测'}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 font-semibold tabular-nums text-foreground">
                                    {selectedSpan.attributes.tokenUsage.estimated ? '~' : ''}
                                    {selectedSpan.attributes.tokenUsage.totalTokens.toLocaleString()}
                                  </div>
                                </div>
                              </div>
                            )}

                            <div className="overflow-hidden rounded-[2px] border border-border bg-card">
                              <table className="w-full text-left font-mono text-[11px]">
                                <tbody className="divide-y divide-border">
                                  <tr>
                                    <td className="w-36 bg-secondary/35 px-3 py-2 text-muted-foreground">
                                      executionMode
                                    </td>
                                    <td className="px-3 py-2 text-foreground">{selectedSpan.executionMode}</td>
                                  </tr>
                                  <tr>
                                    <td className="bg-secondary/35 px-3 py-2 text-muted-foreground">runtimeId</td>
                                    <td className="px-3 py-2 text-foreground">{selectedSpan.runtimeId}</td>
                                  </tr>
                                  <tr>
                                    <td className="bg-secondary/35 px-3 py-2 text-muted-foreground">起止时间</td>
                                    <td className="px-3 py-2 tabular-nums text-foreground">
                                      {formatClock(selectedSpan.startedAt)} → {formatClock(selectedSpan.endedAt)}
                                    </td>
                                  </tr>
                                  {selectedSpan.attributes &&
                                    Object.entries(selectedSpan.attributes)
                                      .filter(
                                        ([k, v]) =>
                                          k !== 'tokenUsage' && k !== 'error' && k !== 'otel' && v !== undefined
                                      )
                                      .map(([k, v]) => (
                                        <tr key={k}>
                                          <td className="bg-secondary/35 px-3 py-2 align-top text-muted-foreground">
                                            {k}
                                          </td>
                                          <td className="break-all px-3 py-2 text-foreground">
                                            {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                                          </td>
                                        </tr>
                                      ))}
                                </tbody>
                              </table>
                            </div>

                            {selectedSpan.attributes?.otel &&
                              Object.keys(selectedSpan.attributes.otel).length > 0 && (
                                <div className="overflow-hidden rounded-[2px] border border-border bg-card">
                                  <div className="flex items-center justify-between border-b border-border bg-secondary/45 px-3 py-1.5 font-mono text-[10px] text-muted-foreground">
                                    <span>OpenTelemetry GenAI 语义映射 (gen_ai.*)</span>
                                    <CopyButton
                                      text={JSON.stringify(selectedSpan.attributes.otel, null, 2)}
                                      label="复制 JSON"
                                    />
                                  </div>
                                  <table className="w-full text-left font-mono text-[11px]">
                                    <tbody className="divide-y divide-border">
                                      {Object.entries(selectedSpan.attributes.otel).map(([k, v]) => (
                                        <tr key={k}>
                                          <td className="w-48 bg-secondary/25 px-3 py-1.5 text-muted-foreground">
                                            {k}
                                          </td>
                                          <td className="break-all px-3 py-1.5 text-foreground">
                                            {String(v)}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}

                            {selectedSpan.events.length > 0 && (
                              <div className="overflow-hidden rounded-[2px] border border-border bg-card">
                                <div className="border-b border-border bg-secondary/45 px-3 py-1.5 font-mono text-[10px] text-muted-foreground">
                                  Span 内部事件日志 ({selectedSpan.events.length})
                                </div>
                                <div className="divide-y divide-border/70">
                                  {selectedSpan.events.map((ev, idx) => (
                                    <div
                                      key={`${ev.at}-${ev.name}-${idx}`}
                                      className="flex items-start gap-2.5 px-3 py-2 font-mono text-[11px]"
                                    >
                                      <span className="shrink-0 tabular-nums text-muted-foreground">
                                        {formatClock(ev.at)}
                                      </span>
                                      <span className="shrink-0 font-semibold text-brand-strong">{ev.name}</span>
                                      <span className="min-w-0 flex-1 text-foreground">{ev.message}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {inspectorTab === 'events' && (
                          <div className="overflow-hidden rounded-[2px] border border-border bg-card">
                            {events.length === 0 ? (
                              <div className="flex items-center justify-center gap-2 px-4 py-8 text-xs text-muted-foreground">
                                <Terminal className="h-4 w-4" aria-hidden="true" />
                                <span>当前运行未记录标准化 SSE 事件</span>
                              </div>
                            ) : (
                              <div className="max-h-72 divide-y divide-border/70 overflow-y-auto">
                                {events.map((ev, idx) => (
                                  <div
                                    key={`${ev.seq}-${ev.type}-${idx}`}
                                    className="flex items-start gap-2.5 px-3 py-2 font-mono text-[11px]"
                                  >
                                    <span className="w-8 shrink-0 tabular-nums text-muted-foreground">
                                      #{ev.seq}
                                    </span>
                                    <span className="shrink-0 tabular-nums text-muted-foreground">
                                      {formatClock(ev.at)}
                                    </span>
                                    <span className="w-28 shrink-0 font-semibold text-brand-strong">
                                      {ev.type}
                                    </span>
                                    <span className="min-w-0 flex-1 text-foreground">{ev.message}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 页脚说明 */}
      <div className="flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>
          数据持久化于服务端 .runtime/agent-traces.json（最多保留 100 条 Trace / 单条 120 个 Span），写入前已执行密钥与 Base64 载荷脱敏。
        </span>
      </div>
    </div>
  );
};
