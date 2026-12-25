/**
 * AI 自主探索弹层：消费统一的 /api/runtime/* 与标准化 AgentEvent SSE 流。
 *
 * 本次修复清单：
 * 1. 关闭后重新以「新建」打开时彻底清空 sessionIdRef 与旧任务状态，不再误拉历史结果。
 * 2. 回看历史任务时通过 ?includeEvents=1 自动回放完整事件时间线。
 * 3. 修复 executionMode === 'fallback' 被误标成「真实调用 (live)」的问题。
 * 4. 使用 titleRef / consumedRef 消除 SSE 事件回调中的陈旧闭包。
 * 5. SSE 遇到 404 / 连续错误时自动断开，防止无限重连轰炸服务端。
 * 6. 未配置的运行时（如未接入的 Pi）在界面禁用并给出原因提示；切换运行时同步后端与 localStorage。
 * 7. 支持人工审批门（approval.required）内联通过/驳回操作。
 * 8. runId 使用时间戳 + 随机熵，事件列表 key 追加索引防冲突。
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bot,
  X,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Minimize2,
  Square,
  Cpu,
  ShieldCheck,
  Activity,
} from 'lucide-react';
import { SafeImage } from '../../common/SafeImage';
import { useApp } from '../../../context/AppContext';

export interface AgentExploreModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** 探索完成后回调：父组件优先拉取 /api/rd/agent/artifacts/:runId 水合产物 */
  onCompleted: (sessionId: string, finalJson: Record<string, any> | null) => void;
  /** 运行中任务被"收起"时的回调：父页面渲染常驻任务条 */
  onMinimize: (job: AgentRunningJob) => void;
  /** 从常驻任务条"展开回弹层"时传入的既有任务（回接 SSE 或回放历史） */
  resumeJob?: AgentRunningJob | null;
  referenceImageUrl?: string;
  referenceLabel?: string;
  defaultTitle?: string;
  defaultCategory?: string;
  defaultDirectorNote?: string;
}

export interface AgentRunningJob {
  sessionId: string;
  title: string;
  launchedAt: string;
  status: 'running' | 'done' | 'error';
  lastMessage: string;
  finalJson: Record<string, any> | null;
  error: string | null;
  consumed: boolean;
  runtimeId?: string;
  executionMode?: 'live' | 'simulated' | 'fallback';
}

interface RuntimeDescriptor {
  id: string;
  label: string;
  description: string;
  executionMode: 'live' | 'simulated' | 'fallback';
  configured: boolean;
  statusNote: string;
}

interface ApprovalGateView {
  id: string;
  title: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
}

interface NormalizedAgentEvent {
  seq: number;
  type:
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
  runId: string;
  runtimeId: string;
  executionMode: 'live' | 'simulated' | 'fallback';
  message: string;
  at: string;
  data?: Record<string, any>;
}

const STREAM_EVENT_TYPES: NormalizedAgentEvent['type'][] = [
  'run.started',
  'run.phase',
  'skill.loaded',
  'tool.called',
  'tool.completed',
  'tool.failed',
  'message.delta',
  'artifact.created',
  'approval.required',
  'run.completed',
  'run.failed',
  'run.cancelled',
];

const RUNTIME_PREF_KEY = 'visuna_preferred_agent_runtime';

function executionModeLabel(mode: 'live' | 'simulated' | 'fallback'): string {
  if (mode === 'live') return '真实调用 (live)';
  if (mode === 'fallback') return '降级占位 (fallback)';
  return '模拟编排 (simulated)';
}

function eventToneClass(type: NormalizedAgentEvent['type']): string {
  if (type === 'tool.completed' || type === 'artifact.created' || type === 'run.completed') {
    return 'text-success';
  }
  if (type === 'tool.failed' || type === 'run.failed') {
    return 'text-destructive';
  }
  if (type === 'skill.loaded' || type === 'tool.called' || type === 'run.started') {
    return 'text-brand-strong';
  }
  if (type === 'approval.required' || type === 'run.cancelled') {
    return 'text-warning';
  }
  return 'text-muted-foreground';
}

function eventTag(type: NormalizedAgentEvent['type']): string {
  switch (type) {
    case 'skill.loaded':
      return 'SKILL';
    case 'tool.called':
    case 'tool.completed':
    case 'tool.failed':
      return 'TOOL';
    case 'artifact.created':
      return 'ARTIFACT';
    case 'run.phase':
      return 'CTX';
    case 'approval.required':
      return 'GATE';
    case 'run.completed':
      return 'DONE';
    case 'run.failed':
    case 'run.cancelled':
      return 'STOP';
    default:
      return 'RUN';
  }
}

export const AgentExploreModal: React.FC<AgentExploreModalProps> = ({
  isOpen,
  onClose,
  onCompleted,
  onMinimize,
  resumeJob,
  referenceImageUrl,
  referenceLabel,
  defaultTitle,
  defaultCategory,
  defaultDirectorNote,
}) => {
  const { setCurrentView } = useApp();
  const [title, setTitle] = useState(resumeJob?.title || defaultTitle || '');
  const [directorNote, setDirectorNote] = useState(defaultDirectorNote || '');
  const [runtimes, setRuntimes] = useState<RuntimeDescriptor[]>([]);
  const [selectedRuntimeId, setSelectedRuntimeId] = useState<string>(resumeJob?.runtimeId || 'mock');
  const [running, setRunning] = useState(false);
  const [awaitingApproval, setAwaitingApproval] = useState(false);
  const [pendingGate, setPendingGate] = useState<ApprovalGateView | null>(null);
  const [activeRuntimeId, setActiveRuntimeId] = useState<string>(resumeJob?.runtimeId || 'mock');
  const [activeExecMode, setActiveExecMode] = useState<'live' | 'simulated' | 'fallback'>(
    resumeJob?.executionMode || 'simulated'
  );
  const [events, setEvents] = useState<NormalizedAgentEvent[]>([]);
  const [finalJson, setFinalJson] = useState<Record<string, any> | null>(resumeJob?.finalJson || null);
  const [error, setError] = useState<string | null>(resumeJob?.error || null);
  const [consumed, setConsumed] = useState(resumeJob?.consumed || false);
  const [artifactCount, setArtifactCount] = useState(0);

  const esRef = useRef<EventSource | null>(null);
  const sessionIdRef = useRef<string>(resumeJob?.sessionId || '');
  // 用 ref 始终持有最新表单标题与消费态，避免 SSE 事件回调读取到陈旧闭包
  const titleRef = useRef(title);
  const consumedRef = useRef(consumed);
  const sseErrorCountRef = useRef(0);

  useEffect(() => {
    titleRef.current = title;
  }, [title]);

  useEffect(() => {
    consumedRef.current = consumed;
  }, [consumed]);

  // 每次打开弹窗时严格区分「回看既有任务」与「全新发起探索」，防止残留上次 sessionIdRef
  useEffect(() => {
    if (!isOpen) {
      esRef.current?.close();
      esRef.current = null;
      return;
    }

    if (resumeJob) {
      sessionIdRef.current = resumeJob.sessionId;
      setTitle(resumeJob.title);
      setFinalJson(resumeJob.finalJson || null);
      setError(resumeJob.error || null);
      setConsumed(resumeJob.consumed);
      setEvents([]);
      setPendingGate(null);
      setAwaitingApproval(false);
      if (resumeJob.runtimeId) {
        setSelectedRuntimeId(resumeJob.runtimeId);
        setActiveRuntimeId(resumeJob.runtimeId);
      }
      if (resumeJob.executionMode) {
        setActiveExecMode(resumeJob.executionMode);
      }
    } else {
      sessionIdRef.current = '';
      setRunning(false);
      setAwaitingApproval(false);
      setPendingGate(null);
      setEvents([]);
      setFinalJson(null);
      setError(null);
      setConsumed(false);
      setArtifactCount(0);
      setTitle(defaultTitle || '');
      setDirectorNote(defaultDirectorNote || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, resumeJob?.sessionId]);

  // 拉取运行时列表并恢复上次偏好
  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/runtime/info')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.runtimes) return;
        const list = d.runtimes as RuntimeDescriptor[];
        setRuntimes(list);
        if (!resumeJob) {
          const saved = (() => {
            try {
              return localStorage.getItem(RUNTIME_PREF_KEY);
            } catch {
              return null;
            }
          })();
          const savedValid = saved && list.some((rt) => rt.id === saved && rt.configured);
          setSelectedRuntimeId(savedValid ? saved! : d.activeRuntimeId || 'mock');
        }
      })
      .catch(() => {});
  }, [isOpen, resumeJob]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const activeSessionId = sessionIdRef.current;

  const syncStatusFromServer = async (sid: string, includeEvents = false) => {
    const query = includeEvents ? '?includeEvents=1' : '';
    const resp = await fetch(`/api/rd/agent/status/${sid}${query}`);
    if (!resp.ok) return null;
    const data = await resp.json();
    const run = data.agentRun;
    if (!run) return null;

    setActiveRuntimeId(run.runtimeId || selectedRuntimeId);
    if (run.executionMode) setActiveExecMode(run.executionMode);
    if (typeof run.artifactCount === 'number') setArtifactCount(run.artifactCount);
    if (Array.isArray(data.events) && data.events.length > 0) {
      setEvents(data.events.filter((e: NormalizedAgentEvent) => e.type !== 'heartbeat'));
    }

    const gates: ApprovalGateView[] = Array.isArray(run.gates) ? run.gates : [];
    const activeGate = gates.find((g) => g.status === 'pending') || null;
    setPendingGate(activeGate);
    setAwaitingApproval(run.lifecycleStatus === 'awaiting_approval' && Boolean(activeGate));

    if (run.status === 'done') {
      setFinalJson(run.finalJson || { recommended_title: titleRef.current });
      setRunning(false);
    } else if (run.status === 'error') {
      setError(run.error || 'Agent 执行异常');
      setRunning(false);
    } else if (run.lifecycleStatus === 'awaiting_approval') {
      setRunning(false);
    }
    return run;
  };

  const attachSse = (sid: string) => {
    esRef.current?.close();
    sseErrorCountRef.current = 0;
    const seenSeq = new Set<string>();
    const es = new EventSource(`/api/rd/agent/events/${sid}`);
    esRef.current = es;

    const handleCanonicalEvent = (ev: Event) => {
      try {
        sseErrorCountRef.current = 0;
        const payload = JSON.parse((ev as MessageEvent).data) as NormalizedAgentEvent;
        const key = `${payload.seq}:${payload.type}`;
        if (seenSeq.has(key)) return;
        seenSeq.add(key);

        if (payload.runtimeId) setActiveRuntimeId(payload.runtimeId);
        if (payload.executionMode) setActiveExecMode(payload.executionMode);
        if (payload.type === 'artifact.created') {
          setArtifactCount((c) => c + 1);
        }
        setEvents((prev) => [...prev.slice(-80), payload]);

        if (payload.type === 'approval.required') {
          setRunning(false);
          setAwaitingApproval(true);
          void syncStatusFromServer(sid, false);
        } else if (payload.type === 'run.completed') {
          es.close();
          void syncStatusFromServer(sid, false).then((run) => {
            onMinimize({
              sessionId: sid,
              title: titleRef.current || 'AI 探索任务',
              launchedAt: new Date().toISOString(),
              status: 'done',
              lastMessage: payload.message,
              finalJson: run?.finalJson || null,
              error: null,
              consumed: consumedRef.current,
              runtimeId: payload.runtimeId,
              executionMode: run?.executionMode || payload.executionMode,
            });
          });
        } else if (payload.type === 'run.failed' || payload.type === 'run.cancelled') {
          es.close();
          setError(payload.data?.error || payload.message || '任务已结束');
          setRunning(false);
          setAwaitingApproval(false);
          onMinimize({
            sessionId: sid,
            title: titleRef.current || 'AI 探索任务',
            launchedAt: new Date().toISOString(),
            status: 'error',
            lastMessage: payload.message,
            finalJson: null,
            error: payload.data?.error || payload.message,
            consumed: consumedRef.current,
            runtimeId: payload.runtimeId,
            executionMode: payload.executionMode,
          });
        }
      } catch {
        // 忽略单帧解析异常
      }
    };

    for (const evType of STREAM_EVENT_TYPES) {
      es.addEventListener(evType, handleCanonicalEvent);
    }

    es.onerror = () => {
      sseErrorCountRef.current += 1;
      void syncStatusFromServer(sid, false).then((run) => {
        // 修复 404 无限重连：任务不存在或已结束或连续异常达 2 次立即关闭流
        if (!run || run.status !== 'running' || sseErrorCountRef.current >= 2) {
          es.close();
          if (!run) {
            setRunning(false);
            setError('未找到该运行记录（可能已被清理或服务已重启）');
          }
        }
      });
    };
  };

  // 回看/恢复既有任务时同步状态并完整回放历史事件时间线
  useEffect(() => {
    if (!isOpen || !resumeJob?.sessionId) return;
    let cancelled = false;
    void syncStatusFromServer(resumeJob.sessionId, true)
      .then((run) => {
        if (cancelled || !run) return;
        if (run.status === 'running' && run.lifecycleStatus !== 'awaiting_approval') {
          setRunning(true);
          attachSse(resumeJob.sessionId);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, resumeJob?.sessionId]);

  useEffect(() => {
    return () => {
      esRef.current?.close();
      esRef.current = null;
    };
  }, []);

  if (!isOpen || typeof document === 'undefined') return null;

  const selectedDescriptor = runtimes.find((rt) => rt.id === selectedRuntimeId);

  const handleSelectRuntime = (rt: RuntimeDescriptor) => {
    if (!rt.configured) return;
    setSelectedRuntimeId(rt.id);
    try {
      localStorage.setItem(RUNTIME_PREF_KEY, rt.id);
    } catch {
      // 忽略本地存储受限场景
    }
    void fetch('/api/runtime/select', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ runtimeId: rt.id }),
    }).catch(() => {});
  };

  const handleLaunch = async () => {
    if (!title.trim()) return;
    if (selectedDescriptor && !selectedDescriptor.configured) {
      setError(selectedDescriptor.statusNote);
      return;
    }
    const sid = `agent_ui_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    sessionIdRef.current = sid;
    setRunning(true);
    setAwaitingApproval(false);
    setPendingGate(null);
    setEvents([]);
    setFinalJson(null);
    setError(null);
    setConsumed(false);
    setArtifactCount(0);

    try {
      const resp = await fetch('/api/rd/agent/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({
          sessionId: sid,
          title: title.trim(),
          category: defaultCategory,
          directorNote: directorNote.trim() || undefined,
          referenceImageUrl,
          runtimeId: selectedRuntimeId,
          skillNames: ['theme-exploration'],
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error || `启动失败 (${resp.status})`);
      }
      const data = await resp.json();
      const rtId = data.runtimeId || selectedRuntimeId;
      const execMode = data.agentRun?.executionMode || 'simulated';
      setActiveRuntimeId(rtId);
      setActiveExecMode(execMode);
      onMinimize({
        sessionId: sid,
        title: title.trim(),
        launchedAt: new Date().toISOString(),
        status: 'running',
        lastMessage: '已启动，正在加载 Skill 与工具…',
        finalJson: null,
        error: null,
        consumed: false,
        runtimeId: rtId,
        executionMode: execMode,
      });
    } catch (err: any) {
      setError(err.message || '启动请求失败');
      setRunning(false);
      return;
    }

    attachSse(sid);
  };

  const handleCancel = async () => {
    if (!activeSessionId || !running) return;
    try {
      await fetch(`/api/rd/agent/cancel/${activeSessionId}`, { method: 'POST' });
    } catch {
      // SSE 或状态轮询负责收敛 UI 状态
    }
  };

  const handleApproval = async (decision: 'approved' | 'rejected') => {
    if (!activeSessionId || !pendingGate) return;
    try {
      const resp = await fetch(`/api/rd/agent/approval/${activeSessionId}/${pendingGate.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, resolvedBy: 'admin' }),
      });
      if (resp.ok) {
        await syncStatusFromServer(activeSessionId, true);
      }
    } catch {
      setError('审批提交失败，请重试');
    }
  };

  const handleConsume = () => {
    setConsumed(true);
    onCompleted(activeSessionId, finalJson);
    onClose();
  };

  const handleMinimizeRunning = () => {
    const lastMsg = [...events].reverse().find((e) => e.type !== 'heartbeat');
    onMinimize({
      sessionId: activeSessionId,
      title: title || 'AI 探索任务',
      launchedAt: new Date().toISOString(),
      status: running ? 'running' : error ? 'error' : finalJson ? 'done' : 'running',
      lastMessage: lastMsg?.message || '执行中…',
      finalJson,
      error,
      consumed,
      runtimeId: activeRuntimeId,
      executionMode: activeExecMode,
    });
    onClose();
  };

  const handleJumpToTrace = () => {
    if (!activeSessionId) return;
    try {
      sessionStorage.setItem('visuna_focus_trace_id', activeSessionId);
    } catch {
      // 忽略受限存储环境
    }
    onClose();
    setCurrentView('admin-audit');
  };

  const lastEvent = [...events].reverse().find((e) => e.type !== 'heartbeat');
  const isResumedRunning = running && !!resumeJob;
  const resolvedDisplayMode: 'live' | 'simulated' | 'fallback' =
    finalJson?.execution_mode === 'fallback' ? 'fallback' : activeExecMode;

  return createPortal(
    <div
      className="glass-backdrop anim-backdrop-in fixed inset-0 z-[80] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="AI 自主探索"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="surface-modal anim-modal-in flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-border/60 px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Bot className="w-5 h-5 shrink-0 text-brand-strong" aria-hidden="true" />
            <div className="min-w-0">
              <h3 className="font-editorial text-[22px] leading-tight text-foreground">
                {isResumedRunning ? 'AI 探索 · 执行中' : resumeJob ? 'AI 探索 · 记录回看' : 'AI 自主探索'}
              </h3>
              <p className="text-xs text-muted-foreground truncate max-w-[360px]">
                {resumeJob?.title || '统一 AgentRuntime SPI · 标准化事件流与一等产物沉淀'}
              </p>
            </div>
          </div>
          {running && (
            <button
              type="button"
              onClick={handleMinimizeRunning}
              className="p-1.5 rounded-[2px] hover:bg-secondary text-muted-foreground"
              aria-label="收起（任务继续在后台执行）"
              title="收起弹层，任务继续执行；可从页面任务条回到这里"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[2px] hover:bg-secondary text-muted-foreground"
            aria-label="关闭"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {!running && !awaitingApproval && events.length === 0 && !resumeJob && (
            <>
              {/* 可插拔运行时选择器（未接入运行时诚实禁用） */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                    <Cpu className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
                    <span>选择 Agent 运行时</span>
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    AgentRuntime SPI
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(runtimes.length > 0
                    ? runtimes
                    : [
                        {
                          id: 'mock',
                          label: '模拟运行时（Mock）',
                          description: '零外部依赖闭环',
                          executionMode: 'simulated' as const,
                          configured: true,
                          statusNote: '就绪',
                        },
                      ]
                  ).map((rt) => {
                    const active = selectedRuntimeId === rt.id;
                    const disabled = !rt.configured;
                    return (
                      <button
                        key={rt.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleSelectRuntime(rt)}
                        title={rt.statusNote}
                        className={`rounded-[2px] border p-2.5 text-left transition-colors ${
                          disabled
                            ? 'cursor-not-allowed border-border/60 bg-muted/40 text-muted-foreground/60'
                            : active
                            ? 'border-brand bg-secondary text-foreground'
                            : 'border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold truncate">{rt.label}</span>
                        </div>
                        <div className="mt-1 font-mono text-[10px] text-muted-foreground truncate">
                          {rt.executionMode === 'simulated'
                            ? 'simulated · 闭环就绪'
                            : rt.configured
                            ? 'live · 已配置'
                            : '未配置 / 未接入'}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {selectedDescriptor && (
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {selectedDescriptor.statusNote}
                  </p>
                )}
              </div>

              {referenceImageUrl && (
                <div className="flex items-center gap-3 rounded-[2px] border border-border bg-secondary p-2.5">
                  <div className="h-12 w-10 shrink-0 overflow-hidden rounded-[2px] border border-border bg-muted">
                    <SafeImage
                      src={referenceImageUrl}
                      alt={referenceLabel || '当前参考底片'}
                      fallbackTitle="参考底片"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-foreground">本次探索的参考底片</div>
                    <div className="mt-0.5 truncate text-xs text-muted-foreground">
                      {referenceLabel || '当前会话参考图'} · 激活技能：theme-exploration
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  预研课题名称 *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="如：雨夜石库门 · 冷暖双色积水倒影"
                  className="h-9 w-full bg-input border border-border rounded-[2px] px-3 text-xs text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  摄影总监批注（可选）
                </label>
                <textarea
                  rows={2}
                  value={directorNote}
                  onChange={(e) => setDirectorNote(e.target.value)}
                  placeholder="如：保留冷暖双色倒影与亚麻质感，剥离原图五官"
                  className="w-full bg-input border border-border rounded-[2px] px-3 py-2 text-xs text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 resize-none"
                />
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                仅允许调用白名单工具（rd_extract_dna / rd_derive_shots / rd_trial_shoot），产出写入一等 Artifact 仓库并进入人工校准流程，不直接上架。
              </p>
            </>
          )}

          {(running || events.length > 0) && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-brand-strong min-w-0">
                  {running ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : error ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-destructive shrink-0" />
                  ) : awaitingApproval ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-warning shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />
                  )}
                  <span className="truncate">
                    {lastEvent ? lastEvent.message : running ? '正在启动运行时…' : '已结束'}
                  </span>
                </div>
                <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                  runtime={activeRuntimeId} · mode={resolvedDisplayMode}
                  {artifactCount > 0 ? ` · artifacts=${artifactCount}` : ''}
                </span>
              </div>

              <div className="bg-secondary/50 rounded-[2px] border border-border p-3 max-h-60 overflow-y-auto space-y-1.5">
                {events.map((e, idx) => (
                  <div key={`${e.seq}-${e.type}-${idx}`} className="flex items-start gap-2 text-xs">
                    <span className="font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
                      {new Date(e.at).toLocaleTimeString('zh-CN', { hour12: false })}
                    </span>
                    <span
                      className={`font-mono text-[10px] w-14 shrink-0 ${eventToneClass(e.type)}`}
                    >
                      [{eventTag(e.type)}]
                    </span>
                    <span className={`min-w-0 flex-1 ${eventToneClass(e.type)}`}>
                      {e.message}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {awaitingApproval && pendingGate && (
            <div className="rounded-[2px] border border-warning/40 bg-warning/10 p-3 space-y-2.5 text-xs">
              <div className="flex items-center gap-2 font-medium text-warning">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{pendingGate.title}</span>
              </div>
              <p className="text-muted-foreground leading-relaxed">{pendingGate.reason}</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleApproval('approved')}
                  className="px-3 py-1.5 rounded-[2px] bg-primary text-primary-foreground font-medium"
                >
                  审批通过
                </button>
                <button
                  type="button"
                  onClick={() => handleApproval('rejected')}
                  className="px-3 py-1.5 rounded-[2px] border border-destructive/40 text-destructive"
                >
                  驳回取消
                </button>
              </div>
            </div>
          )}

          {!running && !awaitingApproval && finalJson && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-success text-sm font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  探索完成
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {executionModeLabel(resolvedDisplayMode)}
                </span>
              </div>
              <div className="bg-secondary/40 rounded-[2px] border border-border p-3 space-y-1.5 text-xs">
                <div>
                  <span className="text-muted-foreground">推荐课题：</span>
                  <span className="font-semibold text-foreground">
                    {finalJson.recommended_title || title || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">机位数：</span>
                  <span className="text-foreground">{finalJson.shot_count ?? '—'}</span>
                </div>
                {finalJson.reason && (
                  <p className="text-muted-foreground leading-relaxed">{finalJson.reason}</p>
                )}
              </div>
              <p className="text-xs text-warning leading-relaxed">
                产物将从一等 Artifact 仓库载入预研会话供人工校准；未经过真实模型审校的条目须摄影总监复核后方可归档。
              </p>
            </div>
          )}

          {!running && error && (
            <div className="flex items-start gap-2 bg-destructive/10 border border-destructive/30 rounded-[2px] p-3 text-xs text-destructive">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-border flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            {activeSessionId && (
              <button
                type="button"
                onClick={handleJumpToTrace}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs rounded-[2px] border border-border text-muted-foreground hover:border-brand/50 hover:text-brand-strong transition-colors"
                title="前往审计流水查看该任务的完整 Trace 瀑布流"
              >
                <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                <span>查看 Trace</span>
              </button>
            )}
            {running && <span className="text-xs text-muted-foreground hidden sm:inline">收起不会中断任务</span>}
          </div>

          {running ? (
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-[2px] border border-destructive/35 text-destructive hover:bg-destructive/10"
            >
              <Square className="w-3 h-3 fill-current" />
              中止任务
            </button>
          ) : finalJson && !awaitingApproval ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2 text-xs rounded-[2px] border border-border text-muted-foreground hover:text-foreground"
              >
                仅关闭
              </button>
              <button
                type="button"
                onClick={handleConsume}
                disabled={consumed}
                className="px-4 py-2 text-xs font-semibold rounded-[2px] bg-primary text-primary-foreground hover:bg-primary-hover anim-press disabled:opacity-50"
              >
                {consumed ? '已载入' : '载入预研会话校准'}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2 text-xs rounded-[2px] border border-border text-muted-foreground hover:text-foreground"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleLaunch}
                disabled={!title.trim() || (selectedDescriptor ? !selectedDescriptor.configured : false)}
                className="px-4 py-2 text-xs font-semibold rounded-[2px] bg-primary text-primary-foreground hover:bg-primary-hover anim-press disabled:opacity-50"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5" />
                  启动探索
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
