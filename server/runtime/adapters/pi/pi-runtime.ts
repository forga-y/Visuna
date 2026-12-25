/**
 * PiRuntimeAdapter — Pi Agent 运行时 SPI 预留适配器。
 *
 * 未完成 RPC 协议绑定前如实报告 configured: false，严禁伪造执行结果。
 */

import type { AgentEventListener } from '../../contracts/events';
import type { RunRecord } from '../../contracts/artifact';
import type { AgentRunRequest, AgentRuntime, RuntimeDescriptor } from '../../contracts/runtime';
import type { RunStore } from '../../store/run-store';

export interface PiAdapterOptions {
  store: RunStore;
  endpoint?: string;
}

export function createPiRuntime(options: PiAdapterOptions): AgentRuntime {
  const { store, endpoint } = options;
  const id = 'pi';
  const normalizedEndpoint = (endpoint || '').trim();
  const hasEndpoint = Boolean(normalizedEndpoint && /^https?:\/\//.test(normalizedEndpoint));

  // 协议绑定完成前始终保持 configured: false，避免前端误认为可直接执行
  const describe = (): RuntimeDescriptor => ({
    id,
    label: 'Pi 运行时（预留）',
    description: '实现同一 AgentRuntime SPI，完成 Pi RPC 协议绑定后即可无缝切换。',
    executionMode: 'live',
    configured: false,
    statusNote: hasEndpoint
      ? `已配置端点 ${normalizedEndpoint}，但 RPC 协议适配器尚未绑定`
      : '未接入（需配置 PI_RUNTIME_ENDPOINT 并完成协议绑定）',
    capabilities: {
      streaming: true,
      cancellation: true,
      humanApproval: true,
      externalMcp: true,
      multimodalInput: true,
    },
  });

  return {
    id,
    describe,
    async startRun(request: AgentRunRequest): Promise<RunRecord> {
      const msg = 'Pi 运行时适配器尚未接入真实协议，请切换至 Mock 或 OpenCode 运行时。';
      const now = new Date().toISOString();
      const run: RunRecord = {
        runId: request.runId,
        runtimeId: id,
        externalSessionId: null,
        executionMode: 'live',
        status: 'failed',
        title: request.title,
        model: request.model || 'pi/unconfigured',
        skillNames: request.skillNames || [],
        toolAllowlist: request.toolAllowlist || [],
        input: request.input,
        startedAt: now,
        finishedAt: now,
        lastEventAt: now,
        lastEventType: 'run.failed',
        lastMessage: msg,
        summary: null,
        error: msg,
        artifacts: [],
        gates: [],
      };
      store.resetRun(run);
      store.transitionToTerminal({
        runId: request.runId,
        status: 'failed',
        eventType: 'run.failed',
        runtimeId: id,
        executionMode: 'live',
        message: msg,
        patch: { error: msg },
        data: { error: msg },
      });
      return store.getRun(request.runId) || run;
    },
    async cancelRun(runId) {
      return store.getRun(runId);
    },
    getRun: (runId) => store.getRun(runId),
    listRuns: () => store.listRuns().filter((r) => r.runtimeId === id),
    getEvents: (runId, afterSeq) => store.getEvents(runId, afterSeq),
    subscribe: (runId, listener: AgentEventListener) => store.subscribe(runId, listener),
  };
}
