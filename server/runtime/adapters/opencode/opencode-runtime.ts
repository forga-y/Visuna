/**
 * OpencodeRuntimeAdapter — 将外部 OpenCode HTTP 服务封装在统一的 AgentRuntime SPI 之后。
 *
 * 关键修复：
 * 1. 修复三段式模型名截断：按首个 `/` 切分（`magpie/zcode/GLM-5.3-Flash` → providerID=`magpie`, modelID=`zcode/GLM-5.3-Flash`）。
 * 2. 修复嵌套 JSON 提取：改用括号深度配对扫描（跳过字符串与转义引号），完整解析任意嵌套层级的 JSON 对象。
 * 3. 真正接入 SkillRegistry 与 buildLayeredContext()：向 OpenCode 注入分层策略、白名单与已加载技能正文，并发射对称的 skill.loaded / tool.called / tool.completed 事件。
 * 4. 真实取消语义：为每次运行维护 AbortController 立即中断 in-flight fetch，并尝试通知远端 `POST /session/:id/abort`；通过 RunStore 终态守卫防止迟到的 idle 轮询把 cancelled 覆盖回 completed。
 * 5. 内核去业务化：默认模型、文案与结果匹配谓词均改为可选注入参数。
 */

import type { AgentEvent, AgentEventListener } from '../../contracts/events';
import type { RunRecord } from '../../contracts/artifact';
import type { AgentRunRequest, AgentRuntime, RuntimeDescriptor } from '../../contracts/runtime';
import type { SkillRegistry } from '../../contracts/skill';
import { buildLayeredContext } from '../../context/builder';
import { isTerminalStatus, type RunStore } from '../../store/run-store';
import type { TraceStore } from '../../store/trace-store';

export interface OpencodeAdapterOptions {
  store: RunStore;
  baseUrl: string;
  authHeaders: () => Record<string, string>;
  /** 工作目录锚点，使 OpenCode 能加载项目级 MCP 配置。 */
  projectDirectory: string;
  /** 可选默认模型（格式 provider/model，支持多段斜杠）。 */
  defaultModel?: string;
  /** 可选技能注册表，用于在启动前渐进加载并组装分层上下文。 */
  skills?: SkillRegistry;
  /** 可选系统策略文案。 */
  systemPolicy?: string;
  /** 可选工具展示名称映射。 */
  mapToolLabel?: (toolName: string) => string;
  /** 可选结果 JSON 校验谓词（替代硬编码业务字段名）。 */
  matchResultJson?: (parsed: Record<string, any>) => boolean;
  /** 可选从结果 JSON 中提取展示标题（保持内核业务无关）。 */
  extractSummaryTitle?: (parsed: Record<string, any>) => string | undefined;
  /** 可选远端产物回采回调（例如从共享审计日志提取 MCP 工具产物）。 */
  collectArtifacts?: (runId: string) => Promise<void>;
  /** 可选可观测性追踪仓库。 */
  traceStore?: TraceStore;
}

/**
 * 按首个 `/` 切分 providerID 与 modelID，兼容 `magpie/zcode/GLM-5.3-Flash` 等多段模型 ID。
 */
export function splitModelIdentifier(modelSpec: string): { providerID: string; modelID: string } {
  const trimmed = modelSpec.trim();
  const slashIdx = trimmed.indexOf('/');
  if (slashIdx <= 0) {
    return { providerID: trimmed, modelID: trimmed };
  }
  return {
    providerID: trimmed.slice(0, slashIdx),
    modelID: trimmed.slice(slashIdx + 1),
  };
}

/**
 * 平衡花括号 JSON 对象提取器：
 * 正确跳过字符串字面量与转义引号，从外到内尝试解析所有顶层 JSON 对象，
 * 返回最后一个满足 matchPredicate 的合法对象。
 */
export function extractBalancedJsonObject(
  text: string,
  matchPredicate: (parsed: Record<string, any>) => boolean = () => true
): Record<string, any> | null {
  const candidates: string[] = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escape = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === '\\') {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === '}' && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        candidates.push(text.slice(start, i + 1));
        start = -1;
      }
    }
  }

  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    try {
      const parsed = JSON.parse(candidates[i]);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && matchPredicate(parsed)) {
        return parsed;
      }
    } catch {
      // 跳过非 JSON 花括号片段
    }
  }
  return null;
}

export function createOpencodeRuntime(options: OpencodeAdapterOptions): AgentRuntime {
  const {
    store,
    baseUrl,
    authHeaders,
    projectDirectory,
    defaultModel = '',
    skills,
    systemPolicy = 'Follow the active skill playbooks and invoke only allowlisted MCP tools.',
    mapToolLabel = (name) => name,
    matchResultJson = (parsed) => Object.keys(parsed).length > 0,
    extractSummaryTitle,
    collectArtifacts,
    traceStore,
  } = options;
  const id = 'opencode';
  const normalizedBaseUrl = (baseUrl || '').trim().replace(/\/+$/, '');
  const controllers = new Map<string, AbortController>();
  const rootSpanIds = new Map<string, string>();
  const toolSpanMaps = new Map<string, Map<string, string>>();

  // 统一关闭指定 runId 下所有未收口的工具 Span，防止异常/取消导致瀑布图永久悬挂
  const closeOpenToolSpans = (
    runId: string,
    status: 'ok' | 'error' | 'cancelled',
    errorMsg?: string
  ) => {
    const map = toolSpanMaps.get(runId);
    if (!map) return;
    for (const openSpanId of map.values()) {
      traceStore?.endSpan({
        traceId: runId,
        spanId: openSpanId,
        status,
        ...(errorMsg ? { attributes: { error: errorMsg } } : {}),
      });
    }
    map.clear();
    toolSpanMaps.delete(runId);
  };

  // 严格诚实检测：只有显式配置了 http(s) baseUrl 才报告 configured: true
  const isConfigured = () => Boolean(normalizedBaseUrl && /^https?:\/\//.test(normalizedBaseUrl));

  const describe = (): RuntimeDescriptor => ({
    id,
    label: 'OpenCode 运行时',
    description: '经官方 HTTP API 驱动外部 OpenCode 服务，通过 MCP 自主调用已注册工具。',
    executionMode: 'live',
    configured: isConfigured(),
    statusNote: isConfigured()
      ? `已指向 ${normalizedBaseUrl}（需确保目标服务在线）`
      : '未配置 OPENCODE_BASE_URL，请先配置环境变量或切换至 Mock 运行时',
    capabilities: {
      streaming: true,
      cancellation: true,
      humanApproval: false,
      externalMcp: true,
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
      executionMode: 'live',
      type,
      message,
      data,
    });

  async function api(
    endpoint: string,
    init?: { method?: string; body?: unknown; timeoutMs?: number; signal?: AbortSignal }
  ): Promise<any> {
    const reqController = new AbortController();
    const onExternalAbort = () => reqController.abort();
    init?.signal?.addEventListener('abort', onExternalAbort, { once: true });
    const timer = setTimeout(() => reqController.abort(), init?.timeoutMs ?? 60_000);
    try {
      const resp = await fetch(`${normalizedBaseUrl}/api${endpoint}`, {
        method: init?.method || 'GET',
        headers: { ...authHeaders(), 'Content-Type': 'application/json; charset=utf-8' },
        body: init?.body ? JSON.stringify(init.body) : undefined,
        signal: reqController.signal,
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        throw new Error(
          `opencode ${init?.method || 'GET'} ${endpoint} -> ${resp.status}: ${text.slice(0, 200)}`
        );
      }
      const json = await resp.json().catch(() => null);
      return json?.data !== undefined ? json.data : json;
    } finally {
      clearTimeout(timer);
      init?.signal?.removeEventListener('abort', onExternalAbort);
    }
  }

  function extractJson(messages: any[]): Record<string, any> | null {
    const texts: string[] = [];
    for (const msg of messages) {
      if (msg?.type !== 'assistant') continue;
      const t = (msg.content || [])
        .filter((c: any) => c.type === 'text')
        .map((c: any) => c.text)
        .join('\n');
      if (t.trim()) texts.push(t);
    }
    return extractBalancedJsonObject(texts.join('\n'), matchResultJson);
  }

  const startRun = async (request: AgentRunRequest): Promise<RunRecord> => {
    const existing = store.getRun(request.runId);
    if (existing && existing.status === 'running') return existing;

    const prevController = controllers.get(request.runId);
    if (prevController) {
      prevController.abort();
      controllers.delete(request.runId);
    }
    closeOpenToolSpans(request.runId, 'cancelled', '运行被同 runId 重启覆盖');
    rootSpanIds.delete(request.runId);

    const controller = new AbortController();
    controllers.set(request.runId, controller);

    const modelSpec = (request.model || defaultModel).trim();
    const run: RunRecord = {
      runId: request.runId,
      ...(request.threadId ? { threadId: request.threadId } : {}),
      runtimeId: id,
      externalSessionId: null,
      executionMode: 'live',
      status: 'running',
      title: request.title,
      model: modelSpec || 'opencode/default',
      skillNames: request.skillNames || [],
      toolAllowlist: request.toolAllowlist || [],
      input: request.input,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      lastEventAt: null,
      lastEventType: null,
      lastMessage: '正在连接 OpenCode 服务…',
      summary: null,
      error: null,
      artifacts: [],
      gates: [],
    };
    store.resetRun(run);
    traceStore?.resetTrace(run.runId);
    const rootSpan = traceStore?.startSpan({
      traceId: run.runId,
      threadId: request.threadId,
      parentSpanId: null,
      name: `run:${run.title}`,
      kind: 'agent_run',
      runtimeId: id,
      executionMode: 'live',
      input: { title: request.title, goal: request.goal, skillNames: run.skillNames },
      attributes: { model: run.model },
    });
    if (rootSpan) rootSpanIds.set(run.runId, rootSpan.spanId);

    void (async () => {
      try {
        const session = await api('/session', {
          method: 'POST',
          body: {
            title: `agent-${request.runId}`,
            location: { directory: projectDirectory.replace(/\\/g, '/') },
          },
          timeoutMs: 15_000,
          signal: controller.signal,
        });
        if (controller.signal.aborted) throw new Error('Run cancelled');

        store.updateRun(run.runId, { externalSessionId: session.id });
        emit(run.runId, 'run.started', 'OpenCode 会话已建立，开始执行', { phase: 'init' });

        // 真正加载技能并构建分层上下文，而不是裸发 request.goal
        const loadedSkills = [];
        if (skills) {
          for (const name of request.skillNames || []) {
            const manifest = skills.get(name);
            if (!manifest) continue;
            loadedSkills.push(manifest);
            traceStore?.recordInstantSpan({
              traceId: run.runId,
              threadId: request.threadId,
              parentSpanId: rootSpan?.spanId ?? null,
              name: `skill:${manifest.name}`,
              kind: 'skill_load',
              status: 'ok',
              runtimeId: id,
              executionMode: 'live',
              durationMs: 1,
              output: { description: manifest.description, contentHash: manifest.contentHash },
              attributes: {
                skillName: manifest.name,
                source: manifest.sourcePath,
                contentHash: manifest.contentHash,
              },
            });
            emit(run.runId, 'skill.loaded', `已加载技能：${manifest.name}`, {
              phase: 'skill_selection',
              skillName: manifest.name,
            });
          }
        }

        const ctxSpan = traceStore?.startSpan({
          traceId: run.runId,
          threadId: request.threadId,
          parentSpanId: rootSpan?.spanId ?? null,
          name: 'context:layered',
          kind: 'context_build',
          runtimeId: id,
          executionMode: 'live',
          input: {
            skillCount: loadedSkills.length,
            toolAllowlist: request.toolAllowlist || [],
          },
        });
        const built = buildLayeredContext({
          systemPolicy,
          toolAllowlist: request.toolAllowlist || [],
          availableSkills: skills?.listSummaries(),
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
            },
            attributes: {
              charCount: built.charCount,
              truncated: built.truncated,
            },
          });
        }
        emit(run.runId, 'run.phase', `已组装分层上下文（${built.charCount} 字符）`, {
          phase: 'context_ready',
          summary: {
            charCount: built.charCount,
            includedSkills: built.includedSkills,
            truncated: built.truncated,
          },
        });

        const promptBody: Record<string, unknown> = {
          parts: [{ type: 'text', text: built.prompt }],
          text: built.prompt,
        };
        if (modelSpec) {
          const { providerID, modelID } = splitModelIdentifier(modelSpec);
          promptBody.model = { providerID, modelID };
        }

        await api(`/session/${session.id}/prompt`, {
          method: 'POST',
          body: promptBody,
          timeoutMs: 30_000,
          signal: controller.signal,
        });

        const deadline = Date.now() + (request.timeoutMs ?? 10 * 60_000);
        const sawCalled = new Set<string>();
        const sawCompleted = new Set<string>();
        const toolSpanMap = new Map<string, string>();
        toolSpanMaps.set(run.runId, toolSpanMap);

        while (Date.now() < deadline) {
          if (controller.signal.aborted) {
            throw new Error('Run cancelled');
          }

          await new Promise<void>((resolve, reject) => {
            const t = setTimeout(resolve, 3500);
            const onAbort = () => {
              clearTimeout(t);
              reject(new Error('Run cancelled'));
            };
            controller.signal.addEventListener('abort', onAbort, { once: true });
          });

          const messages = await api(`/session/${session.id}/message`, {
            timeoutMs: 20_000,
            signal: controller.signal,
          });
          if (controller.signal.aborted) throw new Error('Run cancelled');
          if (!Array.isArray(messages)) continue;

          for (let msgIdx = 0; msgIdx < messages.length; msgIdx += 1) {
            const msg = messages[msgIdx];
            const toolCalls = msg?.metadata?.toolCalls || [];
            for (let tcIdx = 0; tcIdx < toolCalls.length; tcIdx += 1) {
              const tc = toolCalls[tcIdx];
              const fq = String(tc?.tool || '');
              const short = fq.split('.').pop() || fq;
              if (!short) continue;
              // 优先使用远端稳定 call id，缺失时退回消息+工具索引键，避免同名工具二次调用被静默吞掉
              const callKey = String(tc?.id || `${msg?.id || msgIdx}_${short}_${tcIdx}`);
              if (!sawCalled.has(callKey)) {
                sawCalled.add(callKey);
                const tSpan = traceStore?.startSpan({
                  traceId: run.runId,
                  threadId: request.threadId,
                  parentSpanId: rootSpan?.spanId ?? null,
                  name: `tool:${short}`,
                  kind: 'tool_call',
                  runtimeId: id,
                  executionMode: 'live',
                  attributes: {
                    toolName: short,
                    label: mapToolLabel(short),
                    ...(tc?.id ? { toolCallId: String(tc.id) } : {}),
                  },
                });
                if (tSpan) toolSpanMap.set(callKey, tSpan.spanId);
                emit(run.runId, 'tool.called', `正在调用 ${mapToolLabel(short)}`, {
                  phase: 'execution',
                  toolName: short,
                });
              }
              if (!sawCompleted.has(callKey) && tc?.state !== 'pending' && tc?.state !== 'running') {
                sawCompleted.add(callKey);
                const openSpanId = toolSpanMap.get(callKey);
                if (openSpanId) {
                  traceStore?.endSpan({
                    traceId: run.runId,
                    spanId: openSpanId,
                    status: tc?.state === 'error' ? 'error' : 'ok',
                    attributes:
                      tc?.state === 'error'
                        ? { error: String(tc?.error || 'tool execution error') }
                        : undefined,
                  });
                  toolSpanMap.delete(callKey);
                }
                emit(run.runId, 'tool.completed', `已完成 ${mapToolLabel(short)}`, {
                  phase: 'execution',
                  toolName: short,
                });
              }
            }
          }

          if (messages.some((m: any) => m?.type === 'idle')) {
            // 若在等待轮询期间已被取消，直接退出，绝不覆盖为 completed
            if (controller.signal.aborted) throw new Error('Run cancelled');

            // 关闭任何仍处于 running 态的工具 Span，避免瀑布图永久悬挂
            closeOpenToolSpans(run.runId, 'ok');

            const finalJson = extractJson(messages);
            if (collectArtifacts) {
              await collectArtifacts(run.runId).catch(() => {});
            }

            const summaryTitle =
              (finalJson && extractSummaryTitle?.(finalJson)) || request.title;
            const tr = store.transitionToTerminal({
              runId: run.runId,
              status: 'completed',
              eventType: 'run.completed',
              runtimeId: id,
              executionMode: 'live',
              message: 'OpenCode 执行完成',
              patch: {
                summary: {
                  recommendedTitle: summaryTitle,
                  reason: typeof finalJson?.reason === 'string' ? finalJson.reason : undefined,
                  data: finalJson || undefined,
                },
              },
              data: { phase: 'done', summary: finalJson || undefined },
            });
            if (tr.transitioned && rootSpan) {
              traceStore?.endSpan({
                traceId: run.runId,
                spanId: rootSpan.spanId,
                status: 'ok',
                output: finalJson || undefined,
              });
              rootSpanIds.delete(run.runId);
            }
            return;
          }
        }

        throw new Error('等待 OpenCode 会话 idle 超时');
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (controller.signal.aborted || message === 'Run cancelled') {
          closeOpenToolSpans(run.runId, 'cancelled', '任务已取消');
          const tr = store.transitionToTerminal({
            runId: run.runId,
            status: 'cancelled',
            eventType: 'run.cancelled',
            runtimeId: id,
            executionMode: 'live',
            message: '任务已取消',
            patch: { error: '任务已取消' },
            data: { phase: 'cancelled' },
          });
          if (tr.transitioned && rootSpan) {
            traceStore?.endSpan({
              traceId: run.runId,
              spanId: rootSpan.spanId,
              status: 'cancelled',
              attributes: { error: '任务已取消' },
            });
            rootSpanIds.delete(run.runId);
          }
        } else {
          closeOpenToolSpans(run.runId, 'error', message);
          const tr = store.transitionToTerminal({
            runId: run.runId,
            status: 'failed',
            eventType: 'run.failed',
            runtimeId: id,
            executionMode: 'live',
            message: `OpenCode 执行失败：${message.slice(0, 160)}`,
            patch: { error: message },
            data: { phase: 'failed', error: message },
          });
          if (tr.transitioned && rootSpan) {
            traceStore?.endSpan({
              traceId: run.runId,
              spanId: rootSpan.spanId,
              status: 'error',
              attributes: { error: message },
            });
            rootSpanIds.delete(run.runId);
          }
        }
      } finally {
        controllers.delete(run.runId);
        toolSpanMaps.delete(run.runId);
      }
    })();

    return run;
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

    closeOpenToolSpans(runId, 'cancelled', reason || '任务已取消');

    // 尽力通知远端 OpenCode 中止会话（失败不影响本地状态收口）
    if (existing.externalSessionId && isConfigured()) {
      void api(`/session/${existing.externalSessionId}/abort`, {
        method: 'POST',
        timeoutMs: 5_000,
      }).catch(() => {});
    }

    const result = store.transitionToTerminal({
      runId,
      status: 'cancelled',
      eventType: 'run.cancelled',
      runtimeId: id,
      executionMode: 'live',
      message: reason || '任务已取消',
      patch: { error: reason || '任务已取消' },
      data: { phase: 'cancelled' },
    });
    const rootSpanId = rootSpanIds.get(runId);
    if (result.transitioned && rootSpanId) {
      traceStore?.endSpan({
        traceId: runId,
        spanId: rootSpanId,
        status: 'cancelled',
        attributes: { error: reason || '任务已取消' },
      });
      rootSpanIds.delete(runId);
    }
    return result.run;
  };

  return {
    id,
    describe,
    startRun,
    cancelRun,
    getRun: (runId) => store.getRun(runId),
    listRuns: () => store.listRuns().filter((r) => r.runtimeId === id),
    getEvents: (runId, afterSeq) => store.getEvents(runId, afterSeq),
    subscribe: (runId, listener: AgentEventListener) => store.subscribe(runId, listener),
  };
}
