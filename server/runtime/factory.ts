/**
 * RuntimeManager — 管理已注册的 AgentRuntime 适配器并提供安全切换。
 *
 * 关键修复：
 * - 当调用方显式指定 runtimeIdOverride 时，若不存在则直接抛错，严禁静默回退到其它运行时。
 * - getEvents 支持 afterSeq 断点续传参数，透传给底层 RunStore。
 */

import type { AgentEvent, AgentEventListener } from './contracts/events';
import type { ApprovalGate, RunRecord } from './contracts/artifact';
import type { AgentRunRequest, AgentRuntime, RuntimeDescriptor } from './contracts/runtime';
import type { RunStore } from './store/run-store';

export interface RuntimeManager {
  register(runtime: AgentRuntime): void;
  getActiveId(): string;
  getActive(): AgentRuntime;
  getRuntime(runtimeId: string): AgentRuntime | undefined;
  setActive(runtimeId: string): RuntimeDescriptor;
  listDescriptors(): RuntimeDescriptor[];
  startRun(request: AgentRunRequest, runtimeIdOverride?: string): Promise<RunRecord>;
  cancelRun(runId: string, reason?: string): Promise<RunRecord | null>;
  resolveApproval(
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

export function createRuntimeManager(params: {
  store: RunStore;
  runtimes: AgentRuntime[];
  defaultRuntimeId?: string;
}): RuntimeManager {
  const { store, runtimes } = params;
  const registry = new Map<string, AgentRuntime>();
  for (const rt of runtimes) {
    registry.set(rt.id, rt);
  }
  if (registry.size === 0) {
    throw new Error('RuntimeManager 至少需要注册一个 AgentRuntime 适配器');
  }

  let activeId =
    params.defaultRuntimeId && registry.has(params.defaultRuntimeId)
      ? params.defaultRuntimeId
      : runtimes[0].id;

  const getRuntimeForRun = (runId: string): AgentRuntime | undefined => {
    const run = store.getRun(runId);
    if (run && registry.has(run.runtimeId)) {
      return registry.get(run.runtimeId);
    }
    return registry.get(activeId);
  };

  return {
    register(runtime) {
      registry.set(runtime.id, runtime);
    },

    getActiveId: () => activeId,

    getActive() {
      const rt = registry.get(activeId);
      if (!rt) throw new Error(`当前激活运行时 "${activeId}" 未找到`);
      return rt;
    },

    getRuntime: (runtimeId) => registry.get(runtimeId),

    setActive(runtimeId) {
      const rt = registry.get(runtimeId);
      if (!rt) {
        throw new Error(
          `未知运行时 "${runtimeId}"。可用选项：${Array.from(registry.keys()).join(', ')}`
        );
      }
      activeId = runtimeId;
      return rt.describe();
    },

    listDescriptors: () => Array.from(registry.values()).map((rt) => rt.describe()),

    async startRun(request, runtimeIdOverride) {
      // 严禁在显式指定运行时不存在时静默降级到默认运行时（避免把 mock 当 live）
      const targetId = runtimeIdOverride !== undefined ? runtimeIdOverride : activeId;
      const rt = registry.get(targetId);
      if (!rt) {
        throw new Error(
          `指定的运行时 "${targetId}" 不存在。可用选项：${Array.from(registry.keys()).join(', ')}`
        );
      }
      const desc = rt.describe();
      if (!desc.configured) {
        throw new Error(`运行时 "${desc.label}" 尚未配置完成：${desc.statusNote}`);
      }
      return rt.startRun(request);
    },

    async cancelRun(runId, reason) {
      const rt = getRuntimeForRun(runId);
      return rt ? rt.cancelRun(runId, reason) : null;
    },

    async resolveApproval(runId, gateId, decision, resolvedBy, note) {
      const rt = getRuntimeForRun(runId);
      if (!rt?.resolveApproval) return null;
      return rt.resolveApproval(runId, gateId, decision, resolvedBy, note);
    },

    getRun: (runId) => store.getRun(runId),
    listRuns: () => store.listRuns(),
    getEvents: (runId, afterSeq) => store.getEvents(runId, afterSeq),
    subscribe: (runId, listener) => store.subscribe(runId, listener),
  };
}
