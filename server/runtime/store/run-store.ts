/**
 * RunStore — 运行态 / 事件流 / 产物仓库（原子落盘 + 终态状态机守卫）。
 *
 * 核心保障：
 * 1. 终态不可逆守卫：completed / failed / cancelled 一旦写入，拒绝回退到运行态或被其它终态覆盖，
 *    也不允许继续追加 Artifact 或非 heartbeat 事件，从根本上消除取消/超时/并发回调竞态。
 * 2. 崩溃恢复：启动加载时将遗留的 running / pending 任务自动收敛为 failed，避免 runId 永久锁死。
 * 3. 同 runId 重置：resetRun() 清空旧事件流并归零 seq，杜绝 SSE 回放到上一轮终态而提前断开。
 * 4. 里程碑保留裁剪：事件超出上限时优先保留 run.started / skill.loaded / artifact.created。
 * 5. 快照隔离与原子写盘：读取返回浅拷贝防止外部原地篡改；写入使用 UUID 临时文件 + rename。
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { AgentEvent, AgentEventListener, AgentEventType, ExecutionMode } from '../contracts/events';
import type { ApprovalGate, ArtifactRecord, RunRecord, RunStatus } from '../contracts/artifact';

const MAX_RUNS_RETAINED = 100;
const MAX_EVENTS_PER_RUN = 200;
/** 超出上限时优先保留的关键里程碑事件类型，保证重放时仍能还原生命周期全貌。 */
const PINNED_EVENT_TYPES = new Set<AgentEventType>([
  'run.started',
  'skill.loaded',
  'artifact.created',
  'approval.required',
]);

export const TERMINAL_RUN_STATUSES = new Set<RunStatus>(['completed', 'failed', 'cancelled']);

export function isTerminalStatus(status: RunStatus | undefined | null): boolean {
  return Boolean(status && TERMINAL_RUN_STATUSES.has(status));
}

interface PersistedAgentState {
  runs: RunRecord[];
  events: Record<string, AgentEvent[]>;
}

/** 生成 Run 快照浅拷贝（隔离 artifacts/gates 数组引用），防止调用方意外原地修改内存状态。 */
function cloneRun(run: RunRecord): RunRecord {
  return {
    ...run,
    skillNames: [...run.skillNames],
    toolAllowlist: [...run.toolAllowlist],
    artifacts: run.artifacts.map((a) => ({ ...a })),
    gates: run.gates.map((g) => ({ ...g })),
  };
}

function trimEventsPreservingMilestones(list: AgentEvent[], limit: number): AgentEvent[] {
  if (list.length <= limit) return list;
  const pinned = list.filter((ev) => PINNED_EVENT_TYPES.has(ev.type));
  // 若里程碑本身已接近上限，只保留最早 10 个 + 最新窗口
  if (pinned.length >= Math.floor(limit / 2)) {
    const head = pinned.slice(0, 10);
    const headSeqs = new Set(head.map((e) => e.seq));
    const tail = list.filter((e) => !headSeqs.has(e.seq)).slice(-(limit - head.length));
    return [...head, ...tail].sort((a, b) => a.seq - b.seq);
  }
  const pinnedSeqs = new Set(pinned.map((e) => e.seq));
  const tailBudget = Math.max(1, limit - pinned.length);
  const tail = list.filter((e) => !pinnedSeqs.has(e.seq)).slice(-tailBudget);
  return [...pinned, ...tail].sort((a, b) => a.seq - b.seq);
}

export class RunStore {
  private readonly storeFile: string;
  private runs = new Map<string, RunRecord>();
  private events = new Map<string, AgentEvent[]>();
  private listeners = new Map<string, Set<AgentEventListener>>();
  private seqCounters = new Map<string, number>();

  constructor(storeFile: string) {
    this.storeFile = path.resolve(storeFile);
    this.load();
  }

  private load(): void {
    let recoveredCount = 0;
    try {
      if (!fs.existsSync(this.storeFile)) return;
      const raw = fs.readFileSync(this.storeFile, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedAgentState>;

      if (parsed.events && typeof parsed.events === 'object') {
        for (const [runId, list] of Object.entries(parsed.events)) {
          if (!Array.isArray(list)) continue;
          this.events.set(runId, list);
          const maxSeq = list.reduce((acc, ev) => Math.max(acc, ev.seq || 0), 0);
          this.seqCounters.set(runId, maxSeq);
        }
      }

      if (Array.isArray(parsed.runs)) {
        const now = new Date().toISOString();
        for (const run of parsed.runs) {
          if (!run?.runId) continue;
          // 崩溃恢复：服务重启时内存中执行句柄已丢失，把遗留的 running/pending 收敛为 failed，
          // 避免任务永远卡在「执行中」且锁死同名 runId。
          if (run.status === 'running' || run.status === 'pending') {
            const recovered: RunRecord = {
              ...run,
              status: 'failed',
              finishedAt: now,
              lastEventAt: now,
              lastEventType: 'run.failed',
              lastMessage: '服务重启导致任务中断，请重新发起',
              error: '服务重启导致任务中断，请重新发起',
            };
            this.runs.set(recovered.runId, recovered);
            const nextSeq = (this.seqCounters.get(recovered.runId) || 0) + 1;
            this.seqCounters.set(recovered.runId, nextSeq);
            const prev = this.events.get(recovered.runId) || [];
            prev.push({
              seq: nextSeq,
              type: 'run.failed',
              runId: recovered.runId,
              runtimeId: recovered.runtimeId,
              executionMode: recovered.executionMode,
              message: '服务重启导致任务中断，请重新发起',
              at: now,
              data: { phase: 'recovered', error: 'process_restarted' },
            });
            this.events.set(recovered.runId, trimEventsPreservingMilestones(prev, MAX_EVENTS_PER_RUN));
            recoveredCount += 1;
          } else {
            this.runs.set(run.runId, run);
          }
        }
      }
    } catch (err) {
      console.warn('[runtime/run-store] 加载状态失败，将以空状态启动:', err);
    }

    if (recoveredCount > 0) {
      this.persist();
    }
  }

  private persist(): void {
    const tmpFile = `${this.storeFile}.${process.pid}.${crypto.randomUUID().slice(0, 8)}.tmp`;
    try {
      const dir = path.dirname(this.storeFile);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      // 超出保留条数时按开始时间倒序裁剪最旧记录
      const sortedRuns = Array.from(this.runs.values()).sort((a, b) =>
        b.startedAt.localeCompare(a.startedAt)
      );
      const keptRuns = sortedRuns.slice(0, MAX_RUNS_RETAINED);
      const keptIds = new Set(keptRuns.map((r) => r.runId));
      const keptEvents: Record<string, AgentEvent[]> = {};
      for (const [id, list] of this.events.entries()) {
        if (keptIds.has(id)) keptEvents[id] = list;
      }

      const payload: PersistedAgentState = {
        runs: keptRuns,
        events: keptEvents,
      };
      // 先写唯一临时文件再原子 rename，避免进程崩溃或并发写入破坏主文件
      fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf-8');
      fs.renameSync(tmpFile, this.storeFile);
    } catch (err) {
      try {
        if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
      } catch {
        // 清理临时文件失败不影响主流程
      }
      console.warn('[runtime/run-store] 持久化状态失败:', err);
    }
  }

  /**
   * 开启一次全新执行（可安全复用同一个 runId）：
   * 同步清空历史事件并归零 seq，确保 SSE 订阅方不会回放到上一轮终态而提前断流。
   */
  resetRun(run: RunRecord): RunRecord {
    this.events.set(run.runId, []);
    this.seqCounters.set(run.runId, 0);
    const saved = cloneRun(run);
    this.runs.set(run.runId, saved);
    this.persist();
    return cloneRun(saved);
  }

  upsertRun(run: RunRecord): RunRecord {
    const saved = cloneRun(run);
    this.runs.set(run.runId, saved);
    this.persist();
    return cloneRun(saved);
  }

  /**
   * 更新 Run 状态；默认启用终态不可逆守卫。
   * 返回 null 表示记录不存在或已处于终态（本次更新被拒绝）。
   */
  updateRun(
    runId: string,
    patch: Partial<RunRecord>,
    options?: { allowFromTerminal?: boolean }
  ): RunRecord | null {
    const existing = this.runs.get(runId);
    if (!existing) return null;
    if (isTerminalStatus(existing.status) && !options?.allowFromTerminal) {
      return null;
    }
    const updated: RunRecord = {
      ...existing,
      ...patch,
      artifacts: patch.artifacts ? patch.artifacts.map((a) => ({ ...a })) : existing.artifacts,
      gates: patch.gates ? patch.gates.map((g) => ({ ...g })) : existing.gates,
    };
    this.runs.set(runId, updated);
    this.persist();
    return cloneRun(updated);
  }

  /**
   * 原子化地将 Run 推进到终态并仅发射一次终态事件。
   * 若 Run 已处于任意终态，返回 { transitioned: false }，避免重复发射 run.cancelled / run.completed。
   */
  transitionToTerminal(params: {
    runId: string;
    status: 'completed' | 'failed' | 'cancelled';
    eventType: 'run.completed' | 'run.failed' | 'run.cancelled';
    message: string;
    runtimeId: string;
    executionMode: ExecutionMode;
    patch?: Partial<RunRecord>;
    data?: AgentEvent['data'];
  }): { transitioned: boolean; run: RunRecord | null; event: AgentEvent | null } {
    const existing = this.runs.get(params.runId);
    if (!existing) {
      return { transitioned: false, run: null, event: null };
    }
    if (isTerminalStatus(existing.status)) {
      return { transitioned: false, run: cloneRun(existing), event: null };
    }

    const now = new Date().toISOString();
    const updated: RunRecord = {
      ...existing,
      ...(params.patch || {}),
      status: params.status,
      finishedAt: params.patch?.finishedAt || now,
    };
    this.runs.set(params.runId, updated);
    const event = this.emitEventInternal({
      runId: params.runId,
      runtimeId: params.runtimeId,
      executionMode: params.executionMode,
      type: params.eventType,
      message: params.message,
      data: params.data,
      bypassTerminalGuard: true,
    });
    return { transitioned: true, run: cloneRun(this.runs.get(params.runId)!), event };
  }

  getRun(runId: string): RunRecord | null {
    const run = this.runs.get(runId);
    return run ? cloneRun(run) : null;
  }

  listRuns(): RunRecord[] {
    return Array.from(this.runs.values())
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .map(cloneRun);
  }

  /**
   * 写入一等产物。
   * - 若 Run 已处于终态且非强制补录（如 OpenCode 结束后回采 MCP 产物），拒绝写入；
   * - 若已存在相同 dedupeKey 或 id，直接跳过返回已有记录，防止重复入库。
   */
  addArtifact(
    runId: string,
    artifact: ArtifactRecord,
    options?: { allowOnTerminal?: boolean }
  ): ArtifactRecord | null {
    const run = this.runs.get(runId);
    if (!run) return null;
    if (isTerminalStatus(run.status) && !options?.allowOnTerminal) {
      return null;
    }

    const duplicate = run.artifacts.find(
      (a) => a.id === artifact.id || (artifact.dedupeKey && a.dedupeKey === artifact.dedupeKey)
    );
    if (duplicate) {
      return { ...duplicate };
    }

    const savedArtifact = { ...artifact };
    const updated: RunRecord = {
      ...run,
      artifacts: [...run.artifacts, savedArtifact],
    };
    this.runs.set(runId, updated);
    this.persist();
    return { ...savedArtifact };
  }

  addGate(runId: string, gate: ApprovalGate): ApprovalGate | null {
    const run = this.runs.get(runId);
    if (!run || isTerminalStatus(run.status)) return null;
    const savedGate = { ...gate };
    this.runs.set(runId, { ...run, gates: [...run.gates, savedGate] });
    this.persist();
    return { ...savedGate };
  }

  resolveGate(
    runId: string,
    gateId: string,
    decision: 'approved' | 'rejected',
    resolvedBy: string,
    note?: string
  ): ApprovalGate | null {
    const run = this.runs.get(runId);
    if (!run) return null;
    const idx = run.gates.findIndex((g) => g.id === gateId);
    if (idx < 0) return null;
    // 审批门只允许从 pending 裁决一次，禁止重复覆盖历史审批结论
    if (run.gates[idx].status !== 'pending') return null;

    const resolved: ApprovalGate = {
      ...run.gates[idx],
      status: decision,
      resolvedAt: new Date().toISOString(),
      resolvedBy,
      ...(note ? { note } : {}),
    };
    const nextGates = [...run.gates];
    nextGates[idx] = resolved;
    this.runs.set(runId, { ...run, gates: nextGates });
    this.persist();
    return { ...resolved };
  }

  private emitEventInternal(params: {
    runId: string;
    runtimeId: string;
    executionMode: ExecutionMode;
    type: AgentEventType;
    message: string;
    data?: AgentEvent['data'];
    bypassTerminalGuard?: boolean;
  }): AgentEvent | null {
    const run = this.runs.get(params.runId);
    // 终态后不再允许写入普通过程事件（heartbeat 与终态自身切换除外）
    if (
      run &&
      isTerminalStatus(run.status) &&
      params.type !== 'heartbeat' &&
      !params.bypassTerminalGuard
    ) {
      return null;
    }

    const nextSeq = (this.seqCounters.get(params.runId) || 0) + 1;
    this.seqCounters.set(params.runId, nextSeq);

    const event: AgentEvent = {
      seq: nextSeq,
      type: params.type,
      runId: params.runId,
      runtimeId: params.runtimeId,
      executionMode: params.executionMode,
      message: params.message,
      at: new Date().toISOString(),
      ...(params.data ? { data: params.data } : {}),
    };

    const existing = this.events.get(params.runId) || [];
    const nextList = trimEventsPreservingMilestones([...existing, event], MAX_EVENTS_PER_RUN);
    this.events.set(params.runId, nextList);

    if (run && params.type !== 'heartbeat') {
      this.runs.set(params.runId, {
        ...run,
        lastEventAt: event.at,
        lastEventType: event.type,
        lastMessage: event.message,
      });
      this.persist();
    }

    const subs = this.listeners.get(params.runId);
    if (subs) {
      for (const listener of Array.from(subs)) {
        try {
          listener(event);
        } catch {
          // 单个订阅者异常不得影响事件广播
        }
      }
    }

    return event;
  }

  emitEvent(params: {
    runId: string;
    runtimeId: string;
    executionMode: ExecutionMode;
    type: AgentEventType;
    message: string;
    data?: AgentEvent['data'];
  }): AgentEvent | null {
    return this.emitEventInternal(params);
  }

  /** 支持按 seq 断点续传：仅返回 seq > afterSeq 的事件。 */
  getEvents(runId: string, afterSeq?: number): AgentEvent[] {
    const list = this.events.get(runId) || [];
    if (typeof afterSeq === 'number' && Number.isFinite(afterSeq) && afterSeq > 0) {
      return list.filter((ev) => ev.seq > afterSeq);
    }
    return [...list];
  }

  subscribe(runId: string, listener: AgentEventListener): () => void {
    if (!this.listeners.has(runId)) {
      this.listeners.set(runId, new Set());
    }
    this.listeners.get(runId)!.add(listener);
    return () => {
      const set = this.listeners.get(runId);
      if (!set) return;
      set.delete(listener);
      if (set.size === 0) {
        this.listeners.delete(runId);
      }
    };
  }
}
