/**
 * LocalMockRuntime — 零业务耦合的进程内模拟闭环 AgentRuntime 适配器。
 *
 * 核心修复：
 * 1. 所有文案与规划器通过选项注入，内核不含特定业务语义。
 * 2. allowlist 严格 fail-closed：显式传 [] 时拒绝调用任何工具。
 * 3. 调用 store.resetRun() 归零旧 seq 与事件，安全支持同 runId 重跑。
 * 4. 每次工具执行后立即二次校验 signal.aborted，防止已取消任务继续写入产物。
 * 5. 通过 store.transitionToTerminal() 保证终态事件（completed/failed/cancelled）仅发射一次。
 * 6. 绑定 timeoutMs 自动超时中止定时器；审批门拒绝重复裁决。
 */

import crypto from 'crypto';
import type { AgentEvent, AgentEventListener } from '../../contracts/events';
import type { ApprovalGate, ArtifactRecord, RunRecord, RunSummaryResult } from '../../contracts/artifact';
import type { AgentRunRequest, AgentRuntime, RuntimeDescriptor } from '../../contracts/runtime';
import type { SkillRegistry } from '../../contracts/skill';
import type { ToolRegistry } from '../../contracts/tool';
import type { PermissionPolicy, RunBudget, RuntimeHooks } from '../../contracts/hooks';
import { ToolInvocationError } from '../../contracts/hooks';
import { buildLayeredContext } from '../../context/builder';
import { isTerminalStatus, type RunStore } from '../../store/run-store';
import type { TraceStore } from '../../store/trace-store';

export interface MockPlannedToolStep {
  toolName: string;
  label: string;
  artifactKind: string;
  artifactTitle: string;
  buildInput: (ctx: {
    request: AgentRunRequest;
    previousOutputs: Record<string, unknown>;
  }) => Record<string, unknown>;
  extractSummary?: (output: unknown) => Record<string, unknown> | undefined;
}

export interface MockRuntimeLabels {
  label?: string;
  description?: string;
  statusNote?: string;
  started?: string;
  completed?: string;
  cancelled?: string;
  approvalTitle?: string;
  approvalReason?: string;
}

export interface MockRuntimeOptions {
  store: RunStore;
  tools: ToolRegistry;
  skills: SkillRegistry;
  /** 可选可观测性追踪仓库；传入后自动记录完整嵌套 Span 瀑布流。 */
  traceStore?: TraceStore;
  /** 可选系统策略文案，用于分层上下文构建。 */
  systemPolicy?: string;
  /** 可选文案注入，保持内核业务中立。 */
  labels?: MockRuntimeLabels;
  /** 可选领域步骤规划器；不传时按白名单顺序执行。 */
  planSteps?: (request: AgentRunRequest) => MockPlannedToolStep[];
  /** 可选领域摘要生成器。 */
  buildSummary?: (ctx: {
    request: AgentRunRequest;
    outputs: Record<string, unknown>;
    artifacts: ArtifactRecord[];
  }) => RunSummaryResult;
  /** 可选宿主级确定性 Hooks（PreToolUse / PostToolUse / onStop）。 */
  hooks?: RuntimeHooks;
  /** 可选默认权限策略（deny > ask > allow）。 */
  permissionPolicy?: PermissionPolicy;
  /** 可选默认预算护栏（单次 Run 未传 budget 时兜底）。 */
  defaultBudget?: RunBudget;
  /** 每步人为观察间隔（毫秒），便于前端观察事件流；设为 0 可全速执行。 */
  stepDelayMs?: number;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    if (signal?.aborted) return Promise.reject(new Error('Run cancelled'));
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Run cancelled'));
      return;
    }
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      cleanup();
      reject(new Error('Run cancelled'));
    };
    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export function createMockRuntime(options: MockRuntimeOptions): AgentRuntime {
  const {
    store,
    tools,
    skills,
    traceStore,
    systemPolicy = 'Execute only allowlisted tools. Preserve factual provenance.',
    labels = {},
    planSteps,
    buildSummary,
    hooks,
    permissionPolicy,
    defaultBudget,
    stepDelayMs = 280,
  } = options;
  const id = 'mock';
  const controllers = new Map<string, AbortController>();
  const rootSpanIds = new Map<string, string>();
  const gateSpanIds = new Map<string, string>();

  // 中途工具审批（approval_required）暂停上下文：批准后可安全续跑当前工具及后续步骤
  interface PendingContinuation {
    request: AgentRunRequest;
    allowlist: string[];
    steps: MockPlannedToolStep[];
    nextStepIndex: number;
    approvedToolName: string;
    outputs: Record<string, unknown>;
    createdArtifacts: ArtifactRecord[];
    toolCallCount: number;
    accumulatedTokens: number;
    effectiveBudget: RunBudget;
    rootSpanId: string | null;
  }
  const pendingContinuations = new Map<string, PendingContinuation>();

  // 清理某次 Run 残留的 gateSpan（可选按终态关闭）与暂停续跑状态，杜绝泄漏与悬挂 running Span
  const cleanupGateTracking = (
    runId: string,
    closeStatus?: 'cancelled' | 'error',
    errorMsg?: string
  ) => {
    const prefix = `${runId}:`;
    for (const [key, spanId] of Array.from(gateSpanIds.entries())) {
      if (!key.startsWith(prefix)) continue;
      if (closeStatus) {
        traceStore?.endSpan({
          traceId: runId,
          spanId,
          status: closeStatus,
          ...(errorMsg ? { attributes: { error: errorMsg } } : {}),
        });
      }
      gateSpanIds.delete(key);
    }
    for (const key of Array.from(pendingContinuations.keys())) {
      if (key.startsWith(prefix)) {
        pendingContinuations.delete(key);
      }
    }
  };

  const describe = (): RuntimeDescriptor => ({
    id,
    label: labels.label || 'Mock Runtime',
    description:
      labels.description ||
      'In-process simulated runtime: loads Skills, invokes real registered tools, stores typed Artifacts, and streams canonical AgentEvents.',
    executionMode: 'simulated',
    configured: true,
    statusNote: labels.statusNote || 'Ready (simulated orchestration)',
    capabilities: {
      streaming: true,
      cancellation: true,
      humanApproval: true,
      externalMcp: false,
      multimodalInput: true,
    },
  });

  const emit = (
    runId: string,
    type: AgentEvent['type'],
    message: string,
    data?: AgentEvent['data']
  ) =>
    store.emitEvent({
      runId,
      runtimeId: id,
      executionMode: 'simulated',
      type,
      message,
      data,
    });

  const startRun = async (request: AgentRunRequest): Promise<RunRecord> => {
    const existing = store.getRun(request.runId);
    if (existing && existing.status === 'running') {
      return existing;
    }

    // 重跑同名 runId（如原状态为 awaiting_approval）前，先中止旧控制器并清理遗留门控/续跑状态
    const prevController = controllers.get(request.runId);
    if (prevController) {
      prevController.abort(new Error('Run superseded by restart'));
      controllers.delete(request.runId);
    }
    cleanupGateTracking(request.runId, 'cancelled', '运行被同 runId 重启覆盖');
    rootSpanIds.delete(request.runId);

    const controller = new AbortController();
    controllers.set(request.runId, controller);

    // 绑定硬超时中止定时器，避免单个慢工具挂死后台任务
    const timeoutMs = request.timeoutMs ?? 5 * 60_000;
    const timeoutTimer = setTimeout(() => {
      if (!controller.signal.aborted) {
        controller.abort(new Error(`Run timed out after ${timeoutMs}ms`));
      }
    }, timeoutMs);

    const skillNames =
      request.skillNames !== undefined
        ? request.skillNames
        : skills.match(`${request.title} ${request.goal}`, 2).map((s) => s.name);

    // 严格 fail-closed：显式传 [] 代表不允许任何工具
    const allowlist =
      request.toolAllowlist !== undefined
        ? [...request.toolAllowlist]
        : tools.list().map((t) => t.name);

    const run: RunRecord = {
      runId: request.runId,
      ...(request.threadId ? { threadId: request.threadId } : {}),
      runtimeId: id,
      externalSessionId: `mock_${crypto.randomUUID().slice(0, 8)}`,
      executionMode: 'simulated',
      status: 'running',
      title: request.title,
      model: request.model || 'mock-runtime/deterministic-v1',
      skillNames,
      toolAllowlist: allowlist,
      input: request.input,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      lastEventAt: null,
      lastEventType: null,
      lastMessage: labels.started || 'Runtime started',
      summary: null,
      error: null,
      artifacts: [],
      gates: [],
    };
    // 清空同名 runId 的旧事件与 seq 计数，杜绝 SSE 回放到上一轮终态
    store.resetRun(run);
    traceStore?.resetTrace(run.runId);
    const rootSpan = traceStore?.startSpan({
      traceId: run.runId,
      threadId: request.threadId,
      parentSpanId: null,
      name: `run:${run.title}`,
      kind: 'agent_run',
      runtimeId: id,
      executionMode: 'simulated',
      input: {
        title: request.title,
        goal: request.goal,
        skillNames,
        toolAllowlist: allowlist,
        requireApproval: Boolean(request.requireApproval),
        ...(request.input || {}),
      },
      attributes: {
        model: run.model,
        operatorName: request.operatorName || 'agent-runtime:mock',
      },
    });
    if (rootSpan) rootSpanIds.set(run.runId, rootSpan.spanId);

    void (async () => {
      try {
        emit(run.runId, 'run.started', labels.started || 'Mock runtime started (simulated)', {
          phase: 'init',
        });
        if (rootSpan) {
          traceStore?.addSpanEvent(run.runId, rootSpan.spanId, 'run.started', '任务启动并初始化上下文');
        }

        await sleep(stepDelayMs, controller.signal);

        // 1. 渐进式加载 Skill 正文（为每个 Skill 记录独立 Span）
        const loadedSkills = [];
        for (const name of skillNames) {
          const manifest = skills.get(name);
          if (!manifest) continue;
          const skillSpan = traceStore?.startSpan({
            traceId: run.runId,
            threadId: request.threadId,
            parentSpanId: rootSpan?.spanId ?? null,
            name: `skill:${manifest.name}`,
            kind: 'skill_load',
            runtimeId: id,
            executionMode: 'simulated',
            input: { skillName: manifest.name },
            attributes: {
              skillName: manifest.name,
              source: manifest.sourcePath,
              contentHash: manifest.contentHash,
            },
          });
          loadedSkills.push(manifest);
          if (skillSpan) {
            traceStore?.endSpan({
              traceId: run.runId,
              spanId: skillSpan.spanId,
              status: 'ok',
              output: {
                description: manifest.description,
                recommendedTools: manifest.recommendedTools,
                contentHash: manifest.contentHash,
                bodyChars: manifest.body.length,
              },
            });
          }
          emit(run.runId, 'skill.loaded', `已加载技能：${manifest.name}`, {
            phase: 'skill_selection',
            skillName: manifest.name,
            summary: { description: manifest.description, sourcePath: manifest.sourcePath },
          });
        }

        // 2. 分层上下文构建（记录字符预算、裁剪情况与激活技能）
        const ctxSpan = traceStore?.startSpan({
          traceId: run.runId,
          threadId: request.threadId,
          parentSpanId: rootSpan?.spanId ?? null,
          name: 'context:layered',
          kind: 'context_build',
          runtimeId: id,
          executionMode: 'simulated',
          input: {
            skillCount: loadedSkills.length,
            toolAllowlist: allowlist,
          },
        });
        const built = buildLayeredContext({
          systemPolicy,
          toolAllowlist: allowlist,
          availableSkills: skills.listSummaries(),
          activeSkills: loadedSkills,
          untrustedData: {
            title: request.title,
            goal: request.goal,
          },
        });
        if (ctxSpan) {
          traceStore?.endSpan({
            traceId: run.runId,
            spanId: ctxSpan.spanId,
            status: 'ok',
            output: {
              charCount: built.charCount,
              includedSkills: built.includedSkills,
              truncated: built.truncated,
              promptPreview: built.prompt.slice(0, 600),
            },
            attributes: {
              charCount: built.charCount,
              truncated: built.truncated,
            },
          });
        }
        emit(
          run.runId,
          'run.phase',
          `已构建分层上下文（${built.charCount} 字符，${built.includedSkills.length} 个技能）`,
          {
            phase: 'context_ready',
            summary: {
              charCount: built.charCount,
              includedSkills: built.includedSkills,
              truncated: built.truncated,
            },
          }
        );

        await sleep(stepDelayMs, controller.signal);

        // 3. 按规划顺序调用真实已注册工具（严格执行 Budget 硬上限 + Hooks + 分级权限）
        const effectiveBudget: RunBudget = {
          maxSteps: request.budget?.maxSteps ?? request.maxSteps ?? defaultBudget?.maxSteps,
          maxToolCalls: request.budget?.maxToolCalls ?? defaultBudget?.maxToolCalls,
          maxTokens: request.budget?.maxTokens ?? defaultBudget?.maxTokens,
        };
        const rawSteps: MockPlannedToolStep[] = planSteps
          ? planSteps(request).filter((step) => allowlist.includes(step.toolName))
          : allowlist
              .filter((name) => tools.has(name))
              .map((name) => ({
                toolName: name,
                label: name,
                artifactKind: name,
                artifactTitle: `${name} output`,
                buildInput: ({ request: req }) => ({ ...req.input }),
              }));

        const maxAllowedSteps =
          typeof effectiveBudget.maxSteps === 'number' && effectiveBudget.maxSteps >= 0
            ? effectiveBudget.maxSteps
            : rawSteps.length;
        const steps = rawSteps.slice(0, maxAllowedSteps);

        const outputs: Record<string, unknown> = {};
        const createdArtifacts: ArtifactRecord[] = [];
        await executeStepsFrom({
          request,
          allowlist,
          steps,
          startIndex: 0,
          outputs,
          createdArtifacts,
          initialToolCallCount: 0,
          initialAccumulatedTokens: 0,
          effectiveBudget,
          rootSpanId: rootSpan?.spanId ?? null,
          controller,
        });
      } catch (err) {
        handleExecutionError(run.runId, controller, rootSpan?.spanId ?? null, err);
      } finally {
        clearTimeout(timeoutTimer);
        controllers.delete(run.runId);
      }
    })();

    return run;
  };

  /**
   * 统一终局错误处理：收敛未关闭的审批门 Span，保证 cancelled / failed 只发射一次。
   */
  const handleExecutionError = (
    runId: string,
    controller: AbortController,
    rootSpanId: string | null,
    err: unknown
  ) => {
    const reason = controller.signal.reason;
    const message = err instanceof Error ? err.message : String(err);
    const isTimeout = reason instanceof Error && reason.message.includes('timed out');
    if (controller.signal.aborted && !isTimeout) {
      cleanupGateTracking(runId, 'cancelled', labels.cancelled || 'Run cancelled');
      const tr = store.transitionToTerminal({
        runId,
        status: 'cancelled',
        eventType: 'run.cancelled',
        runtimeId: id,
        executionMode: 'simulated',
        message: labels.cancelled || 'Run cancelled',
        patch: { error: labels.cancelled || 'Run cancelled' },
        data: { phase: 'cancelled' },
      });
      if (tr.transitioned && rootSpanId) {
        traceStore?.endSpan({
          traceId: runId,
          spanId: rootSpanId,
          status: 'cancelled',
          attributes: { error: labels.cancelled || 'Run cancelled' },
        });
        rootSpanIds.delete(runId);
      }
    } else {
      const finalErr = isTimeout ? reason.message : message;
      cleanupGateTracking(runId, 'error', finalErr);
      const tr = store.transitionToTerminal({
        runId,
        status: 'failed',
        eventType: 'run.failed',
        runtimeId: id,
        executionMode: 'simulated',
        message: `执行失败：${finalErr.slice(0, 160)}`,
        patch: { error: finalErr },
        data: { phase: 'failed', error: finalErr },
      });
      if (tr.transitioned && rootSpanId) {
        traceStore?.endSpan({
          traceId: runId,
          spanId: rootSpanId,
          status: 'error',
          attributes: { error: finalErr },
        });
        rootSpanIds.delete(runId);
      }
    }
  };

  /**
   * 从指定步骤继续执行工具流水线、可选终局审批门与 onStop Hook 收口。
   * 当 mid-run `approval_required` 工具门被批准后，`bypassAskForIndex` 仅对该单步一次性放行 `ask`
   * （依然严格保留 `deny` 与 `allowlist` 边界）。
   */
  const executeStepsFrom = async (ctx: {
    request: AgentRunRequest;
    allowlist: string[];
    steps: MockPlannedToolStep[];
    startIndex: number;
    bypassAskForIndex?: number;
    outputs: Record<string, unknown>;
    createdArtifacts: ArtifactRecord[];
    initialToolCallCount: number;
    initialAccumulatedTokens: number;
    effectiveBudget: RunBudget;
    rootSpanId: string | null;
    controller: AbortController;
  }): Promise<void> => {
    const {
      request,
      allowlist,
      steps,
      startIndex,
      bypassAskForIndex,
      outputs,
      createdArtifacts,
      effectiveBudget,
      rootSpanId,
      controller,
    } = ctx;
    const runId = request.runId;
    let toolCallCount = ctx.initialToolCallCount;
    let accumulatedTokens = ctx.initialAccumulatedTokens;

    for (let stepIdx = startIndex; stepIdx < steps.length; stepIdx += 1) {
      const step = steps[stepIdx];
      if (controller.signal.aborted) {
        throw new Error('Run cancelled');
      }

      // 硬预算守卫：超出 maxToolCalls 或 maxTokens 时拒绝继续派发新工具
      if (
        typeof effectiveBudget.maxToolCalls === 'number' &&
        toolCallCount >= effectiveBudget.maxToolCalls
      ) {
        throw new Error(
          `超出运行工具调用上限 (maxToolCalls=${effectiveBudget.maxToolCalls})，已强制中止`
        );
      }
      if (
        typeof effectiveBudget.maxTokens === 'number' &&
        accumulatedTokens >= effectiveBudget.maxTokens
      ) {
        throw new Error(
          `超出运行 Token 预算上限 (maxTokens=${effectiveBudget.maxTokens}, used=${accumulatedTokens})，已强制中止`
        );
      }

      emit(runId, 'tool.called', `正在调用工具：${step.label}`, {
        phase: 'execution',
        toolName: step.toolName,
      });

      const toolInput = step.buildInput({ request, previousOutputs: outputs });
      const toolSpan = traceStore?.startSpan({
        traceId: runId,
        threadId: request.threadId,
        parentSpanId: rootSpanId,
        name: `tool:${step.toolName}`,
        kind: 'tool_call',
        runtimeId: id,
        executionMode: 'simulated',
        input: toolInput,
        attributes: {
          toolName: step.toolName,
          label: step.label,
          stepIndex: stepIdx,
          ...(bypassAskForIndex === stepIdx ? { approvedOnce: true } : {}),
        },
      });

      // 一次性人工放行仅针对当前已获批步骤跳过 ask 拦截，绝不绕过 deny / allowlist
      const isApprovedOnce = bypassAskForIndex === stepIdx;
      const stepPolicy: PermissionPolicy | undefined = isApprovedOnce && permissionPolicy
        ? { ...permissionPolicy, ask: [] }
        : permissionPolicy;
      const stepHooks: RuntimeHooks | undefined = isApprovedOnce && hooks?.preToolUse
        ? {
            ...hooks,
            preToolUse: async (hookCtx) => {
              const res = await hooks.preToolUse!(hookCtx);
              if (res?.decision === 'ask') {
                return { decision: 'allow', modifiedInput: res.modifiedInput };
              }
              return res;
            },
          }
        : hooks;

      let result;
      toolCallCount += 1;
      try {
        result = await tools.invoke(
          step.toolName,
          toolInput,
          {
            runId,
            threadId: request.threadId,
            runtimeId: id,
            stepIndex: stepIdx,
            operatorName: request.operatorName || 'agent-runtime:mock',
            signal: controller.signal,
            policy: stepPolicy,
            hooks: stepHooks,
          },
          allowlist
        );
      } catch (toolErr) {
        const tMsg = toolErr instanceof Error ? toolErr.message : String(toolErr);
        const errorCode = toolErr instanceof ToolInvocationError ? toolErr.code : 'internal';
        if (toolSpan) {
          traceStore?.endSpan({
            traceId: runId,
            spanId: toolSpan.spanId,
            status: controller.signal.aborted
              ? 'cancelled'
              : errorCode === 'approval_required'
              ? 'paused'
              : 'error',
            attributes: { error: tMsg, errorCode },
          });
        }
        // 若权限策略或 PreToolUse Hook 要求人工审批，挂起为可续跑的 ApprovalGate
        if (errorCode === 'approval_required') {
          const gate: ApprovalGate = {
            id: `gate_${crypto.randomUUID().slice(0, 8)}`,
            runId,
            title: `审批工具调用：${step.label}`,
            reason: tMsg,
            status: 'pending',
            requestedAt: new Date().toISOString(),
          };
          const savedGate = store.addGate(runId, gate);
          if (savedGate) {
            const gSpan = traceStore?.startSpan({
              traceId: runId,
              threadId: request.threadId,
              parentSpanId: rootSpanId,
              name: `gate:${gate.title}`,
              kind: 'approval_gate',
              runtimeId: id,
              executionMode: 'simulated',
              input: { gateId: gate.id, toolName: step.toolName, reason: gate.reason },
              attributes: { gateId: gate.id, toolName: step.toolName },
            });
            if (gSpan) gateSpanIds.set(`${runId}:${gate.id}`, gSpan.spanId);
            pendingContinuations.set(`${runId}:${gate.id}`, {
              request,
              allowlist,
              steps,
              nextStepIndex: stepIdx,
              approvedToolName: step.toolName,
              outputs,
              createdArtifacts,
              toolCallCount: Math.max(0, toolCallCount - 1),
              accumulatedTokens,
              effectiveBudget,
              rootSpanId,
            });
            store.updateRun(runId, { status: 'awaiting_approval' });
            emit(runId, 'approval.required', gate.reason, {
              phase: 'review',
              gateId: gate.id,
              toolName: step.toolName,
            });
          }
          return;
        }
        throw toolErr;
      }

      // 关键竞态守卫：工具异步返回后立刻二次校验是否已取消/超时，绝不往终态 Run 写入产物
      if (controller.signal.aborted) {
        if (toolSpan) {
          traceStore?.endSpan({
            traceId: runId,
            spanId: toolSpan.spanId,
            status: 'cancelled',
            attributes: { error: 'cancelled after tool return' },
          });
        }
        throw new Error('Run cancelled');
      }

      // 若工具元数据携带大模型调用审计信息，写入嵌套 llm_call 子 Span（用于真实 Token / 耗时分析）
      const meta = (result.metadata || {}) as Record<string, any>;
      if (meta.tokenUsage && typeof meta.tokenUsage.totalTokens === 'number') {
        accumulatedTokens += meta.tokenUsage.totalTokens;
      }
      if (toolSpan && (meta.llmLogId || meta.traceCode || meta.tokenUsage)) {
        traceStore?.recordInstantSpan({
          traceId: runId,
          threadId: request.threadId,
          parentSpanId: toolSpan.spanId,
          name: `llm:${meta.modelName || 'provider'}`,
          kind: 'llm_call',
          status: meta.llmStatus === 'error' ? 'error' : 'ok',
          runtimeId: id,
          executionMode: result.executionMode,
          durationMs: typeof meta.llmLatencyMs === 'number' ? meta.llmLatencyMs : undefined,
          output: {
            source: meta.source,
            summary: result.summary,
          },
          attributes: {
            model: typeof meta.modelName === 'string' ? meta.modelName : undefined,
            provider: typeof meta.provider === 'string' ? meta.provider : undefined,
            llmLogId: typeof meta.llmLogId === 'string' ? meta.llmLogId : undefined,
            traceCode: typeof meta.traceCode === 'string' ? meta.traceCode : undefined,
            source: typeof meta.source === 'string' ? meta.source : undefined,
            tokenUsage: meta.tokenUsage,
            purgedBuzzwords: Array.isArray(meta.purgedBuzzwords) ? meta.purgedBuzzwords : undefined,
            warnings: result.warnings,
            error:
              meta.llmStatus === 'error'
                ? result.warnings?.[0] || '上游模型调用失败，已降级为结构化 fallback'
                : undefined,
          },
        });
      }

      outputs[step.toolName] = result.output;

      const artifact: ArtifactRecord = {
        id: `art_${crypto.randomUUID().slice(0, 10)}`,
        runId,
        kind: step.artifactKind,
        title: step.artifactTitle,
        producedBy: step.toolName,
        executionMode: result.executionMode,
        createdAt: new Date().toISOString(),
        payload: result.output,
        metadata: {
          ...(result.metadata || {}),
          ...(result.warnings ? { warnings: result.warnings } : {}),
        },
      };
      const saved = store.addArtifact(runId, artifact);
      if (!saved) {
        if (toolSpan) {
          traceStore?.endSpan({
            traceId: runId,
            spanId: toolSpan.spanId,
            status: 'cancelled',
            attributes: { error: 'run already terminal' },
          });
        }
        throw new Error('Run cancelled');
      }
      createdArtifacts.push(saved);

      // 在当前工具 Span 下记录 artifact_emit 子节点
      if (toolSpan) {
        traceStore?.recordInstantSpan({
          traceId: runId,
          threadId: request.threadId,
          parentSpanId: toolSpan.spanId,
          name: `artifact:${artifact.kind}`,
          kind: 'artifact_emit',
          status: 'ok',
          runtimeId: id,
          executionMode: result.executionMode,
          durationMs: 1,
          output: {
            artifactId: artifact.id,
            title: artifact.title,
            kind: artifact.kind,
          },
          attributes: {
            artifactId: artifact.id,
            artifactKind: artifact.kind,
            toolName: step.toolName,
          },
        });
        traceStore?.endSpan({
          traceId: runId,
          spanId: toolSpan.spanId,
          status: 'ok',
          executionMode: result.executionMode,
          output: (step.extractSummary?.(result.output) || {
            summary: result.summary,
            artifactId: artifact.id,
          }) as Record<string, unknown>,
          attributes: {
            source: typeof meta.source === 'string' ? meta.source : undefined,
            warnings: result.warnings,
            purgedBuzzwords: Array.isArray(meta.purgedBuzzwords) ? meta.purgedBuzzwords : undefined,
            llmLogId: typeof meta.llmLogId === 'string' ? meta.llmLogId : undefined,
            traceCode: typeof meta.traceCode === 'string' ? meta.traceCode : undefined,
          },
        });
      }

      emit(runId, 'artifact.created', `已沉淀产物：${artifact.title}`, {
        phase: 'execution',
        toolName: step.toolName,
        artifactId: artifact.id,
        artifactKind: artifact.kind,
      });

      emit(runId, 'tool.completed', `已完成：${step.label}`, {
        phase: 'execution',
        toolName: step.toolName,
        artifactId: artifact.id,
        summary: step.extractSummary?.(result.output),
      });

      await sleep(stepDelayMs, controller.signal);
    }

    // 4. 可选人工审批门（Human-in-the-Loop 终局复核）
    if (request.requireApproval) {
      const gate: ApprovalGate = {
        id: `gate_${crypto.randomUUID().slice(0, 8)}`,
        runId,
        title: labels.approvalTitle || 'Human Approval Required',
        reason: labels.approvalReason || 'Review generated artifacts before finalizing.',
        status: 'pending',
        requestedAt: new Date().toISOString(),
      };
      const savedGate = store.addGate(runId, gate);
      if (savedGate) {
        const gSpan = traceStore?.startSpan({
          traceId: runId,
          threadId: request.threadId,
          parentSpanId: rootSpanId,
          name: `gate:${gate.title}`,
          kind: 'approval_gate',
          runtimeId: id,
          executionMode: 'simulated',
          input: { gateId: gate.id, reason: gate.reason },
          attributes: { gateId: gate.id },
        });
        if (gSpan) gateSpanIds.set(`${runId}:${gate.id}`, gSpan.spanId);
        if (rootSpanId) {
          traceStore?.addSpanEvent(runId, rootSpanId, 'approval.required', gate.reason);
        }
        store.updateRun(runId, { status: 'awaiting_approval' });
        emit(runId, 'approval.required', gate.reason, {
          phase: 'review',
          gateId: gate.id,
        });
      }
      return;
    }

    // 4.5 Stop Hook（完成前最后一道确定性校验，阻止空产物或违规产出直接收敛为 completed）
    if (hooks?.onStop) {
      const stopRes = await hooks.onStop({
        runId,
        threadId: request.threadId,
        runtimeId: id,
        outputs,
        artifactCount: createdArtifacts.length,
        totalTokens: accumulatedTokens,
      });
      if (stopRes && !stopRes.allowComplete) {
        throw new Error(stopRes.reason || 'Stop Hook 拒绝收敛为 completed');
      }
    }

    // 5. 汇总并通过终态守卫收口（保证 completed 仅写一次）
    const summary: RunSummaryResult = buildSummary
      ? buildSummary({ request, outputs, artifacts: createdArtifacts })
      : {
          recommendedTitle: request.title,
          reason: `Completed ${createdArtifacts.length} step(s) with stored artifacts (simulated).`,
          data: { artifactCount: createdArtifacts.length },
          finalText: `Run ${runId} completed via mock runtime.`,
        };

    const transition = store.transitionToTerminal({
      runId,
      status: 'completed',
      eventType: 'run.completed',
      runtimeId: id,
      executionMode: 'simulated',
      message: labels.completed || 'Run completed (simulated)',
      patch: { summary },
      data: {
        phase: 'done',
        summary: {
          recommendedTitle: summary.recommendedTitle,
          artifactCount: createdArtifacts.length,
        },
      },
    });
    if (transition.transitioned && rootSpanId) {
      const hasFallback = createdArtifacts.some((a) => a.executionMode === 'fallback');
      traceStore?.endSpan({
        traceId: runId,
        spanId: rootSpanId,
        status: 'ok',
        executionMode: hasFallback ? 'fallback' : 'simulated',
        output: {
          recommendedTitle: summary.recommendedTitle,
          artifactCount: createdArtifacts.length,
          reason: summary.reason,
        },
      });
      rootSpanIds.delete(runId);
    }
  };

  const cancelRun = async (runId: string, reason?: string): Promise<RunRecord | null> => {
    const controller = controllers.get(runId);
    if (controller) {
      controller.abort();
      controllers.delete(runId);
    }
    const existing = store.getRun(runId);
    if (!existing) return null;
    if (isTerminalStatus(existing.status)) return existing;

    // 取消时同步关闭并清理所有尚未裁决的审批门 Span 与暂停续跑上下文
    const cancelReason = reason || labels.cancelled || 'Run cancelled';
    cleanupGateTracking(runId, 'cancelled', cancelReason);

    // 统一通过终态守卫切换，确保与后台 catch 块不会重复发射 run.cancelled
    const result = store.transitionToTerminal({
      runId,
      status: 'cancelled',
      eventType: 'run.cancelled',
      runtimeId: id,
      executionMode: 'simulated',
      message: cancelReason,
      patch: { error: cancelReason },
      data: { phase: 'cancelled' },
    });
    const rootSpanId = rootSpanIds.get(runId);
    if (result.transitioned && rootSpanId) {
      traceStore?.endSpan({
        traceId: runId,
        spanId: rootSpanId,
        status: 'cancelled',
        attributes: { error: cancelReason },
      });
      rootSpanIds.delete(runId);
    }
    return result.run;
  };

  const resolveApproval = async (
    runId: string,
    gateId: string,
    decision: 'approved' | 'rejected',
    resolvedBy: string,
    note?: string
  ): Promise<ApprovalGate | null> => {
    const gate = store.resolveGate(runId, gateId, decision, resolvedBy, note);
    if (!gate) return null;

    const gateKey = `${runId}:${gateId}`;
    const gateSpanId = gateSpanIds.get(gateKey);
    const rootSpanId = rootSpanIds.get(runId);
    const continuation = pendingContinuations.get(gateKey);
    pendingContinuations.delete(gateKey);

    if (gateSpanId) {
      traceStore?.endSpan({
        traceId: runId,
        spanId: gateSpanId,
        status: decision === 'approved' ? 'ok' : 'cancelled',
        output: { decision, resolvedBy, ...(note ? { note } : {}) },
      });
      gateSpanIds.delete(gateKey);
    }

    if (decision === 'approved') {
      // 若为中途工具级审批门（approval_required），恢复执行当前已获批工具及后续步骤
      if (continuation) {
        const controller = new AbortController();
        controllers.set(runId, controller);
        const timeoutMs = continuation.request.timeoutMs ?? 5 * 60_000;
        const timeoutTimer = setTimeout(() => {
          if (!controller.signal.aborted) {
            controller.abort(new Error(`Run timed out after ${timeoutMs}ms`));
          }
        }, timeoutMs);

        store.updateRun(runId, { status: 'running' });
        emit(runId, 'run.phase', `人工审批通过（${resolvedBy}），继续执行后续步骤`, {
          phase: 'execution',
          gateId,
          toolName: continuation.approvedToolName,
        });

        void (async () => {
          try {
            await executeStepsFrom({
              request: continuation.request,
              allowlist: continuation.allowlist,
              steps: continuation.steps,
              startIndex: continuation.nextStepIndex,
              bypassAskForIndex: continuation.nextStepIndex,
              outputs: continuation.outputs,
              createdArtifacts: continuation.createdArtifacts,
              initialToolCallCount: continuation.toolCallCount,
              initialAccumulatedTokens: continuation.accumulatedTokens,
              effectiveBudget: continuation.effectiveBudget,
              rootSpanId: continuation.rootSpanId,
              controller,
            });
          } catch (err) {
            handleExecutionError(runId, controller, continuation.rootSpanId, err);
          } finally {
            clearTimeout(timeoutTimer);
            controllers.delete(runId);
          }
        })();
        return gate;
      }

      // 终局人工复核门：收口前仍执行 Stop Hook（若已配置），确保不绕过宿主护栏
      const currentRun = store.getRun(runId);
      if (hooks?.onStop && currentRun) {
        const stopRes = await hooks.onStop({
          runId,
          threadId: currentRun.threadId,
          runtimeId: id,
          outputs: {},
          artifactCount: currentRun.artifacts.length,
          totalTokens: 0,
        });
        if (stopRes && !stopRes.allowComplete) {
          const reason = stopRes.reason || 'Stop Hook 拒绝收敛为 completed';
          store.transitionToTerminal({
            runId,
            status: 'failed',
            eventType: 'run.failed',
            runtimeId: id,
            executionMode: 'simulated',
            message: `执行失败：${reason.slice(0, 160)}`,
            patch: { error: reason },
            data: { phase: 'failed', error: reason },
          });
          if (rootSpanId) {
            traceStore?.endSpan({
              traceId: runId,
              spanId: rootSpanId,
              status: 'error',
              attributes: { error: reason },
            });
            rootSpanIds.delete(runId);
          }
          return gate;
        }
      }

      store.transitionToTerminal({
        runId,
        status: 'completed',
        eventType: 'run.completed',
        runtimeId: id,
        executionMode: 'simulated',
        message: `人工审批通过（${resolvedBy}）`,
        data: { phase: 'done', gateId },
      });
      if (rootSpanId) {
        traceStore?.endSpan({
          traceId: runId,
          spanId: rootSpanId,
          status: 'ok',
          output: { approvedBy: resolvedBy },
        });
        rootSpanIds.delete(runId);
      }
    } else {
      cleanupGateTracking(runId, 'cancelled', note || `人工审批驳回（${resolvedBy}）`);
      store.transitionToTerminal({
        runId,
        status: 'cancelled',
        eventType: 'run.cancelled',
        runtimeId: id,
        executionMode: 'simulated',
        message: `人工审批已驳回（${resolvedBy}）`,
        patch: { error: note || `人工审批驳回（${resolvedBy}）` },
        data: { phase: 'cancelled', gateId },
      });
      if (rootSpanId) {
        traceStore?.endSpan({
          traceId: runId,
          spanId: rootSpanId,
          status: 'cancelled',
          attributes: { error: note || `人工审批驳回（${resolvedBy}）` },
        });
        rootSpanIds.delete(runId);
      }
    }
    return gate;
  };

  return {
    id,
    describe,
    startRun,
    cancelRun,
    resolveApproval,
    getRun: (runId) => store.getRun(runId),
    listRuns: () => store.listRuns().filter((r) => r.runtimeId === id),
    getEvents: (runId, afterSeq) => store.getEvents(runId, afterSeq),
    subscribe: (runId, listener: AgentEventListener) => store.subscribe(runId, listener),
  };
}
