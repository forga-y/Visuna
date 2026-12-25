/**
 * Visuna 领域装配层（唯一事实源）。
 *
 * 职责：
 * 1. 导出 createVisunaToolRegistry()，同时供 Agent Runtime 与 stdio MCP Server 复用，消除重复注册；
 * 2. 注入 Visuna 文案、SKILL.md 目录、结果匹配谓词与幂等产物回采钩子到零业务耦合的 server/runtime/ 内核；
 * 3. 使用 isSafeStudioImagePath 严格白名单校验参考图路径，并保留 fallback 执行保真度标记。
 */

import crypto from 'crypto';
import path from 'path';
import { PROJECT_ROOT } from '../../paths';
import { OPENCODE_BASE_URL, basicAuthHeader } from '../../agent/config';
import { isSafeStudioImagePath } from '../../lib/image-resolver';
import type { RdToolRegistry } from '../../tools/registry';
import {
  RunStore,
  TraceStore,
  createMockRuntime,
  createOpencodeRuntime,
  createPiRuntime,
  createRuntimeManager,
  createSkillRegistry,
  createToolRegistry,
} from '../../runtime';
import type {
  ArtifactRecord,
  ExecutionMode,
  MockPlannedToolStep,
  RuntimeManager,
  SkillRegistry,
  ToolRegistry,
  TraceTokenUsage,
} from '../../runtime';

export const VISUNA_TOOL_LABELS: Record<string, string> = {
  rd_extract_dna: '解构参考图视觉 DNA',
  rd_derive_shots: '推演三机位分镜',
  rd_trial_shoot: '试拍光学审校',
};

/** 宿主允许开放给任意外部/内置 Agent 的工具上限集合（不可被请求参数越权放大）。 */
export const VISUNA_ALLOWED_TOOLS = Object.keys(VISUNA_TOOL_LABELS);

const VISUNA_SYSTEM_POLICY =
  '你是 Visuna 摄影工坊预研编排器。严格遵循已加载的 SKILL.md 方法论：只提取光影、构图、材质与色彩关系，剥离参考图人物五官，禁用“高级感/电影感/8K”等空泛词，仅调用白名单工具。';

function mapToolExecutionMode(source: string): ExecutionMode {
  if (source === 'gemini-api') return 'live';
  if (source === 'fallback-after-error' || source === 'structured-fallback') return 'fallback';
  return 'simulated';
}

function mapAuditExecutionMode(mode: unknown): ExecutionMode {
  if (mode === 'live_api') return 'live';
  if (mode === 'structured_fallback') return 'fallback';
  return 'simulated';
}

/** 从工具审计记录提取统一的 Trace LLM 元数据（保留 estimated 标记，不伪造实测用量）。 */
function extractLlmTraceMetadata(llmRecord: any): Record<string, unknown> {
  if (!llmRecord) return {};
  const usage = llmRecord.token_usage;
  const tokenUsage: TraceTokenUsage | undefined = usage
    ? {
        promptTokens: Number(usage.prompt_tokens) || 0,
        completionTokens: Number(usage.completion_tokens) || 0,
        totalTokens: Number(usage.total_tokens) || 0,
        estimated: Boolean(usage.estimated),
      }
    : undefined;
  return {
    llmLogId: llmRecord.id,
    traceCode: llmRecord.trace_code,
    modelName: llmRecord.model_name,
    provider: llmRecord.provider,
    llmStatus: llmRecord.status,
    llmLatencyMs: llmRecord.latency_ms,
    tokenUsage,
  };
}

/**
 * 构建 Visuna 唯一工具注册表：HTTP / Agent Runtime / MCP Server 共享同一份 Schema 与执行实现。
 */
export function createVisunaToolRegistry(rdTools: RdToolRegistry): ToolRegistry {
  const tools = createToolRegistry();

  tools.register({
    name: 'rd_extract_dna',
    title: '视觉 DNA 解构',
    description:
      '输入参考图（Data URL 或站内 /assets/ 路径）与导演批注，解构为三层九维 Visual DNA + 三机位分镜规格。无密钥时诚实走结构化 fallback。',
    permissions: ['compute', 'read'],
    idempotent: false,
    timeoutMs: 45_000,
    maxRetries: 0,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: { type: 'string', description: 'R&D 会话 ID，用于日志追踪' },
        title: { type: 'string', description: '预研课题名称' },
        category: { type: 'string', description: '分类，如「概念时尚」' },
        referenceImageUrl: { type: 'string', description: '参考图 Data URL 或站内 /assets/ 路径' },
        sourceType: { type: 'string', description: '来源渠道类型' },
        platformTag: { type: 'string', description: '平台标签' },
        directorNote: { type: 'string', description: '摄影总监采编批注' },
        stripOriginalIdentity: { type: 'boolean', description: '是否剥离原图五官（默认 true）' },
        standInModelName: { type: 'string', description: '替代试拍模特名' },
        standInModelProfile: { type: 'string', description: '替代试拍模特骨相档案' },
        model: { type: 'string', description: '可选模型名覆盖' },
        temperature: { type: 'number', description: '采样温度 0~2' },
      },
    },
    async execute(input: Record<string, any>, ctx) {
      const result = await rdTools.extractDna({
        sessionId: input.sessionId || input.session_id || ctx.runId,
        title: input.title,
        category: input.category,
        referenceImageUrl: input.referenceImageUrl || input.reference_image_url,
        sourceType: input.sourceType || input.source_type || 'agent_explore',
        platformTag: input.platformTag || input.platform_tag || 'AI 自主探索',
        directorNote: input.directorNote || input.director_note,
        stripOriginalIdentity:
          input.stripOriginalIdentity ?? input.strip_original_identity ?? true,
        standInModelName: input.standInModelName || input.stand_in_model_name,
        standInModelProfile: input.standInModelProfile || input.stand_in_model_profile,
        temperature: input.temperature,
        model: input.model,
        signal: ctx.signal,
        operatorName: ctx.operatorName,
      });
      return {
        output: result.data,
        executionMode: mapToolExecutionMode(result.source),
        summary: `source=${result.source}`,
        warnings: result.warning ? [result.warning] : undefined,
        metadata: {
          source: result.source,
          purgedBuzzwords: result.purgedBuzzwords,
          ...extractLlmTraceMetadata(result.llmRecord),
          assetUrl: isSafeStudioImagePath(input.referenceImageUrl || input.reference_image_url),
          category: typeof input.category === 'string' ? input.category : undefined,
        },
      };
    },
  });

  tools.register({
    name: 'rd_derive_shots',
    title: '三机位重推演',
    description: '基于校准后的 Visual DNA 推演全身/半身/微距三机位商业分镜。',
    permissions: ['compute'],
    idempotent: false,
    timeoutMs: 45_000,
    maxRetries: 0,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: { type: 'string', description: 'R&D 会话 ID' },
        visualDna: { type: 'object', description: '三层九维 Visual DNA 对象' },
        standInModelName: { type: 'string' },
        standInModelProfile: { type: 'string' },
        slotGuardrails: { type: 'string' },
        model: { type: 'string' },
        temperature: { type: 'number' },
      },
      required: ['visualDna'],
    },
    async execute(input: Record<string, any>, ctx) {
      const result = await rdTools.deriveShots({
        sessionId: input.sessionId || input.session_id || ctx.runId,
        visualDna: input.visualDna || input.visual_dna,
        standInModelName: input.standInModelName || input.stand_in_model_name,
        standInModelProfile: input.standInModelProfile || input.stand_in_model_profile,
        slotGuardrails: input.slotGuardrails || input.slot_guardrails,
        temperature: input.temperature,
        model: input.model,
        signal: ctx.signal,
        operatorName: ctx.operatorName,
      });
      return {
        output: { derived_shots: result.data },
        executionMode: mapToolExecutionMode(result.source),
        summary: `shots=${Array.isArray(result.data) ? result.data.length : 0}`,
        warnings: result.warning ? [result.warning] : undefined,
        metadata: {
          source: result.source,
          purgedBuzzwords: result.purgedBuzzwords,
          ...extractLlmTraceMetadata(result.llmRecord),
        },
      };
    },
  });

  tools.register({
    name: 'rd_trial_shoot',
    title: '试拍光学审校',
    description: '核验当前机位分镜提示词的主次焦点、景别焦段与光比一致性。',
    permissions: ['compute'],
    idempotent: true,
    timeoutMs: 30_000,
    maxRetries: 1,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: { type: 'string' },
        shotType: { type: 'string', enum: ['full', 'half', 'macro'] },
        shotTitle: { type: 'string' },
        standInModelName: { type: 'string' },
        compiledPromptEn: { type: 'string' },
        negativePrompt: { type: 'string' },
        visualDna: { type: 'object' },
        model: { type: 'string' },
        temperature: { type: 'number' },
      },
    },
    async execute(input: Record<string, any>, ctx) {
      const result = await rdTools.trialShoot({
        sessionId: input.sessionId || input.session_id || ctx.runId,
        shotType: input.shotType || input.shot_type || 'half',
        shotTitle: input.shotTitle || input.shot_title,
        standInModelName: input.standInModelName || input.stand_in_model_name,
        compiledPromptEn: input.compiledPromptEn || input.compiled_prompt_en,
        negativePrompt: input.negativePrompt || input.negative_prompt,
        visualDna: input.visualDna || input.visual_dna,
        temperature: input.temperature,
        model: input.model,
        signal: ctx.signal,
        operatorName: ctx.operatorName,
      });
      return {
        output: result.data,
        executionMode: mapToolExecutionMode(result.source),
        summary: `review_source=${result.data?.review_source || result.source}`,
        warnings: result.warning ? [result.warning] : undefined,
        metadata: {
          source: result.source,
          ...extractLlmTraceMetadata(result.llmRecord),
        },
      };
    },
  });

  return tools;
}

export interface VisunaRuntimeBundle {
  tools: ToolRegistry;
  skills: SkillRegistry;
  store: RunStore;
  traceStore: TraceStore;
  manager: RuntimeManager;
  toolLabels: Record<string, string>;
  catalogHash: string;
}

export function createVisunaRuntimeBundle(params: {
  rdTools: RdToolRegistry;
  readLlmLogs: () => any[];
}): VisunaRuntimeBundle {
  const { rdTools, readLlmLogs } = params;

  const tools = createVisunaToolRegistry(rdTools);
  const skills = createSkillRegistry();
  skills.loadFromDirectory(path.join(PROJECT_ROOT, 'skills', 'domain'));

  const store = new RunStore(path.join(PROJECT_ROOT, '.runtime', 'agent-runs.json'));
  const traceStore = new TraceStore(path.join(PROJECT_ROOT, '.runtime', 'agent-traces.json'));
  const catalogHash = tools.computeCatalogHash(VISUNA_ALLOWED_TOOLS);

  const planVisunaMockSteps = (): MockPlannedToolStep[] => [
    {
      toolName: 'rd_extract_dna',
      label: VISUNA_TOOL_LABELS.rd_extract_dna,
      artifactKind: 'visual_dna',
      artifactTitle: '三层九维 Visual DNA 解构产物',
      buildInput: ({ request }) => ({
        sessionId: request.runId,
        title: request.title,
        category: request.input.category,
        referenceImageUrl: request.input.referenceImageUrl,
        directorNote: request.input.directorNote,
        model: request.model,
      }),
      extractSummary: (output: any) => ({
        suggestedTitle: output?.suggested_title,
        hasVisualDna: Boolean(output?.visual_dna),
      }),
    },
    {
      toolName: 'rd_derive_shots',
      label: VISUNA_TOOL_LABELS.rd_derive_shots,
      artifactKind: 'derived_shots',
      artifactTitle: '三机位分镜推演方案',
      buildInput: ({ request, previousOutputs }) => {
        const extracted = previousOutputs.rd_extract_dna as any;
        return {
          sessionId: request.runId,
          visualDna: extracted?.visual_dna,
          model: request.model,
        };
      },
      extractSummary: (output: any) => ({
        shotCount: Array.isArray(output?.derived_shots) ? output.derived_shots.length : 0,
      }),
    },
    {
      toolName: 'rd_trial_shoot',
      label: VISUNA_TOOL_LABELS.rd_trial_shoot,
      artifactKind: 'trial_review',
      artifactTitle: '中景半身光学一致性审校',
      buildInput: ({ request, previousOutputs }) => {
        const extracted = previousOutputs.rd_extract_dna as any;
        const derived = previousOutputs.rd_derive_shots as any;
        const halfShot = Array.isArray(derived?.derived_shots)
          ? derived.derived_shots.find((s: any) => s.shot_type === 'half') || derived.derived_shots[0]
          : null;
        return {
          sessionId: request.runId,
          shotType: 'half',
          shotTitle: halfShot?.title || `${request.title} · 中景半身`,
          compiledPromptEn: halfShot?.compiled_prompt_en || '',
          visualDna: extracted?.visual_dna,
          model: request.model,
        };
      },
      extractSummary: (output: any) => ({
        passed: Boolean(output?.hierarchy_check_passed),
        reviewSource: output?.review_source || 'llm',
      }),
    },
  ];

  // 从共享审计日志回采外部 OpenCode/MCP 产生的产物（按 llmLogId 幂等去重并保留 fallback 保真度）
  const collectOpencodeArtifacts = async (runId: string) => {
    const logs = readLlmLogs()
      .filter((l: any) => l?.session_id === runId)
      .sort((a: any, b: any) =>
        String(b.created_at_iso || b.created_at || '').localeCompare(
          String(a.created_at_iso || a.created_at || '')
        )
      );

    const mappings: Array<{ taskType: string; kind: string; title: string }> = [
      { taskType: 'visual_dna_extract', kind: 'visual_dna', title: '三层九维 Visual DNA 解构产物' },
      { taskType: 'multi_shot_derive', kind: 'derived_shots', title: '三机位分镜推演方案' },
      { taskType: 'trial_shot_verify', kind: 'trial_review', title: '光学一致性审校结果' },
    ];

    for (const m of mappings) {
      const hit = logs.find((l: any) => l.task_type === m.taskType && l.response_payload?.parsed_json);
      if (!hit) continue;
      const artifact: ArtifactRecord = {
        id: `art_${crypto.randomUUID().slice(0, 10)}`,
        runId,
        kind: m.kind,
        title: m.title,
        producedBy: hit.task_type,
        executionMode: mapAuditExecutionMode(hit.execution_mode),
        createdAt: hit.created_at_iso || new Date().toISOString(),
        dedupeKey: `llm:${hit.id || `${m.taskType}:${runId}`}`,
        payload: hit.response_payload.parsed_json,
        metadata: {
          llmLogId: hit.id,
          traceCode: hit.trace_code,
          assetUrl: isSafeStudioImagePath(hit.request_payload?.reference_meta?.asset_url),
        },
      };
      // allowOnTerminal: true 允许在 OpenCode 结束归档阶段补录同 runId 的 MCP 产物（受 dedupeKey 保护）
      store.addArtifact(runId, artifact, { allowOnTerminal: true });
    }
  };

  const mockRuntime = createMockRuntime({
    store,
    tools,
    skills,
    traceStore,
    systemPolicy: VISUNA_SYSTEM_POLICY,
    labels: {
      label: '模拟运行时（Mock）',
      description: '进程内零外部依赖运行：加载 Skill、调用真实注册工具、写入一等 Artifact 并推送标准 SSE 事件。',
      statusNote: '就绪（模拟编排 · 标注 simulated）',
      started: '模拟运行时已启动（真实工具 + 标准化事件流）',
      completed: '探索完成（产物已入库，等待人工校准）',
      cancelled: '任务已被用户取消',
      approvalTitle: '人工校准确认',
      approvalReason: '本次运行由模拟运行时产生，须人工复核产物后再入库或发布。',
    },
    planSteps: planVisunaMockSteps,
    permissionPolicy: {
      allow: VISUNA_ALLOWED_TOOLS,
    },
    defaultBudget: {
      maxSteps: 6,
      maxToolCalls: 6,
    },
    hooks: {
      postToolUse: ({ toolName, result }) => {
        const purged = (result.metadata as Record<string, unknown> | undefined)?.purgedBuzzwords;
        if (Array.isArray(purged) && purged.length > 0) {
          return {
            warnings: [`工具 ${toolName} 命中并清洗了空泛禁词：${purged.join('、')}`],
          };
        }
      },
      onStop: ({ artifactCount }) => {
        if (artifactCount === 0) {
          return {
            allowComplete: false,
            reason: '未沉淀任何结构化产物，Stop Hook 已拒绝将本次探索标记为完成。',
          };
        }
        return { allowComplete: true };
      },
    },
    stepDelayMs: 320,
    buildSummary: ({ request, outputs, artifacts }) => {
      const extracted = outputs.rd_extract_dna as any;
      const derived = outputs.rd_derive_shots as any;
      const review = outputs.rd_trial_shoot as any;
      const shotCount = Array.isArray(derived?.derived_shots)
        ? derived.derived_shots.length
        : Array.isArray(extracted?.derived_shots)
        ? extracted.derived_shots.length
        : 0;
      const reviewSource = review?.review_source || 'live';
      const anyFallback = artifacts.some((a) => a.executionMode === 'fallback');
      const note =
        anyFallback || reviewSource === 'structured_fallback' || reviewSource === 'fallback_after_error'
          ? '已完成解构、推演与审校流程（模拟编排 · 存在结构化降级 fallback 产物，须人工复核）。'
          : `已完成解构、三机位推演与光学审校，沉淀 ${artifacts.length} 份结构化产物（模拟运行时调度）。`;

      return {
        recommendedTitle: extracted?.suggested_title || request.title,
        reason: note,
        data: {
          recommended_title: extracted?.suggested_title || request.title,
          category: request.input.category,
          shot_count: shotCount,
          reason: note,
          review_source: reviewSource,
          execution_mode: anyFallback ? 'fallback' : 'simulated',
          asset_url: isSafeStudioImagePath(request.input.referenceImageUrl),
        },
        finalText: note,
      };
    },
  });

  const opencodeRuntime = createOpencodeRuntime({
    store,
    traceStore,
    baseUrl: OPENCODE_BASE_URL,
    authHeaders: basicAuthHeader,
    projectDirectory: PROJECT_ROOT,
    defaultModel: (process.env.OPENCODE_DEFAULT_MODEL || '').trim(),
    skills,
    systemPolicy: VISUNA_SYSTEM_POLICY,
    mapToolLabel: (name) => VISUNA_TOOL_LABELS[name] || name,
    matchResultJson: (parsed) => typeof parsed.recommended_title === 'string',
    extractSummaryTitle: (parsed) =>
      typeof parsed.recommended_title === 'string' ? parsed.recommended_title : undefined,
    collectArtifacts: collectOpencodeArtifacts,
  });

  const piRuntime = createPiRuntime({
    store,
    endpoint: process.env.PI_RUNTIME_ENDPOINT,
  });

  const envDefault = (process.env.AGENT_RUNTIME || 'mock').trim().toLowerCase();
  const manager = createRuntimeManager({
    store,
    runtimes: [mockRuntime, opencodeRuntime, piRuntime],
    defaultRuntimeId: envDefault,
  });

  return {
    tools,
    skills,
    store,
    traceStore,
    manager,
    toolLabels: VISUNA_TOOL_LABELS,
    catalogHash,
  };
}
