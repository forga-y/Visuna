import crypto from 'crypto';
import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { PROJECT_ROOT } from './paths';
import {
  loadStore,
  saveStore,
  resetStore,
  deleteSession,
  upsertSession,
  PersistedRdStore,
} from './persistence/store';
import { sanitizeObjectBuzzwords } from './lib/sanitize';
import { resolveInlineImagePart } from './lib/image-resolver';
import { VISUAL_DNA_EXTRACT_SCHEMA, TRIAL_VERIFY_SCHEMA } from './schemas/visual-dna';
import { formatNowTimestamp } from './lib/time';
import { newTraceCode, newLogId, createLlmLogAppender } from './llm/record';
import { initGeminiRuntime } from './llm/gemini';
import { createRdToolRegistry } from './tools/registry';
import {
  buildStructuredExtractFallback,
  buildFallbackDerivedShots,
} from './tools/fallbacks';
import { VISUNA_ALLOWED_TOOLS, createVisunaRuntimeBundle } from './domains/visuna/runtime-wiring';
import {
  computeTraceMetrics,
  formatSseFrame,
  isTerminalEventType,
  toOtelGenAiAttributes,
} from './runtime';
import type { AgentEvent, RunRecord, TraceSummaryView } from './runtime';

dotenv.config({ quiet: true });

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '25mb' }));

const { ai, hasValidApiKey } = initGeminiRuntime('aistudio-build');

const rdStore: PersistedRdStore = loadStore();

const appendLlmLog = createLlmLogAppender({
  readLogs: () => rdStore.llmLogs,
  writeLogs: (logs) => {
    rdStore.llmLogs = logs;
    saveStore(rdStore);
  },
});

// ============================================================================
// Pluggable Agent Runtime (domain-agnostic kernel + Visuna domain assembly)
// Supports AGENT_RUNTIME=mock|opencode|pi; defaults safely to in-process `mock`.
// ============================================================================

/** runId/sessionId 合法字符：字母数字、连字符、下划线。 */
const AGENT_SESSION_ID_RE = /^[a-zA-Z0-9_-]{3,64}$/;

// RD-Lab 领域工具注册表：HTTP 端点、MCP 与 Agent Runtime 共用的唯一实现。
const rdTools = createRdToolRegistry({
  hasValidApiKey,
  appendLlmLog,
  generateContent: async (args) => {
    if (!ai) throw new Error('Gemini client not initialized');
    return await ai.models.generateContent(args as any);
  },
});

const visunaRuntime = createVisunaRuntimeBundle({
  rdTools,
  readLlmLogs: () => mergedRdStore().llmLogs,
});

/**
 * 管理端 API 可选令牌守卫：
 * - 配置环境变量 ADMIN_API_TOKEN 时严格校验 Bearer / X-Admin-Token（使用 timingSafeEqual 防时序攻击）；
 * - 未配置时（本地单机开发态）放行，并在启动日志明确提示。
 */
const ADMIN_API_TOKEN = (process.env.ADMIN_API_TOKEN || '').trim();
function requireAdminGuard(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (!ADMIN_API_TOKEN) {
    return next();
  }
  const authHeader = String(req.headers.authorization || '');
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const headerToken = String(req.headers['x-admin-token'] || '').trim();
  const provided = bearer || headerToken;
  const expectedBuf = Buffer.from(ADMIN_API_TOKEN, 'utf-8');
  const providedBuf = Buffer.from(provided, 'utf-8');
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return res.status(401).json({ error: 'Unauthorized: valid ADMIN_API_TOKEN required' });
  }
  return next();
}

function formatAgentRunForClient(run: RunRecord) {
  const legacyStatus =
    run.status === 'completed'
      ? 'done'
      : run.status === 'failed' || run.status === 'cancelled'
      ? 'error'
      : 'running';

  return {
    runId: run.runId,
    threadId: run.threadId,
    sessionId: run.runId,
    runtimeId: run.runtimeId,
    executionMode: run.executionMode,
    status: legacyStatus,
    lifecycleStatus: run.status,
    opencodeSessionId: run.externalSessionId,
    model: run.model,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    lastEventAt: run.lastEventAt,
    lastEventType: run.lastEventType,
    lastMessage: run.lastMessage,
    finalJson: run.summary?.data || null,
    finalText: run.summary?.finalText || null,
    summary: run.summary,
    error: run.error,
    skillNames: run.skillNames,
    toolAllowlist: run.toolAllowlist,
    gates: run.gates,
    artifactCount: run.artifacts.length,
    artifacts: run.artifacts.map((a) => ({
      id: a.id,
      kind: a.kind,
      title: a.title,
      producedBy: a.producedBy,
      executionMode: a.executionMode,
      createdAt: a.createdAt,
    })),
  };
}

// Runtime discovery & safe adapter switching
app.get('/api/runtime/info', (_req, res) => {
  return res.json({
    success: true,
    activeRuntimeId: visunaRuntime.manager.getActiveId(),
    catalogHash: visunaRuntime.catalogHash,
    traceCaptureContent: visunaRuntime.traceStore.isCapturingContent(),
    runtimes: visunaRuntime.manager.listDescriptors(),
    tools: visunaRuntime.tools.list(),
    skills: visunaRuntime.skills.listSummaries(),
  });
});

app.post('/api/runtime/select', requireAdminGuard, (req, res) => {
  const { runtimeId } = req.body || {};
  if (typeof runtimeId !== 'string' || !/^[a-z0-9_-]{2,32}$/.test(runtimeId)) {
    return res.status(400).json({ error: 'Valid runtimeId is required' });
  }
  try {
    const active = visunaRuntime.manager.setActive(runtimeId);
    return res.json({
      success: true,
      activeRuntimeId: active.id,
      activeRuntime: active,
      runtimes: visunaRuntime.manager.listDescriptors(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return res.status(400).json({ error: msg });
  }
});

app.post('/api/rd/agent/run', requireAdminGuard, async (req, res) => {
  const {
    sessionId,
    runId: explicitRunId,
    threadId,
    title,
    category,
    referenceImageUrl,
    directorNote,
    maxThemes,
    maxSteps,
    maxToolCalls,
    toolAllowlist: requestedAllowlist,
    model,
    runtimeId,
    skillNames,
    requireApproval,
  } = req.body || {};

  const targetRunId = explicitRunId || sessionId;
  if (!targetRunId || !title) {
    return res.status(400).json({ error: 'sessionId (or runId) and title are required' });
  }
  if (typeof targetRunId !== 'string' || !AGENT_SESSION_ID_RE.test(targetRunId)) {
    return res.status(400).json({ error: 'sessionId must match /^[a-zA-Z0-9_-]{3,64}$/' });
  }
  const safeThreadId =
    typeof threadId === 'string' && AGENT_SESSION_ID_RE.test(threadId) ? threadId : undefined;
  if (typeof title !== 'string' || title.trim().length === 0 || title.length > 120) {
    return res.status(400).json({ error: 'title must be a non-empty string (<=120 chars)' });
  }
  if (
    runtimeId !== undefined &&
    (typeof runtimeId !== 'string' || !/^[a-z0-9_-]{2,32}$/.test(runtimeId))
  ) {
    return res.status(400).json({ error: 'invalid runtimeId' });
  }

  const safeCategory =
    typeof category === 'string' && category.trim().length > 0
      ? category.trim().slice(0, 32)
      : '概念时尚';
  const safeDirectorNote =
    typeof directorNote === 'string' ? directorNote.trim().slice(0, 300) : undefined;
  // 入口协议白名单：仅接受 Data URL 图片或安全的站内 /assets/ 路径
  const safeRefUrl =
    typeof referenceImageUrl === 'string' &&
    referenceImageUrl.length < 15_000_000 &&
    (referenceImageUrl.startsWith('data:image/') ||
      (referenceImageUrl.startsWith('/assets/') && !referenceImageUrl.includes('..')))
      ? referenceImageUrl
      : undefined;

  const requestedSkills = Array.isArray(skillNames)
    ? skillNames.filter((s: unknown): s is string => typeof s === 'string').slice(0, 5)
    : ['theme-exploration'];

  // 工具白名单只允许在宿主硬上限 VISUNA_ALLOWED_TOOLS 内收窄，绝不允许越权放大
  const hostAllowedSet = new Set(VISUNA_ALLOWED_TOOLS);
  const effectiveAllowlist = Array.isArray(requestedAllowlist)
    ? requestedAllowlist.filter((t: unknown): t is string => typeof t === 'string' && hostAllowedSet.has(t))
    : [...VISUNA_ALLOWED_TOOLS];

  const safeMaxSteps =
    typeof maxSteps === 'number' && Number.isFinite(maxSteps)
      ? Math.max(1, Math.min(Math.floor(maxSteps), 12))
      : undefined;
  const safeMaxToolCalls =
    typeof maxToolCalls === 'number' && Number.isFinite(maxToolCalls)
      ? Math.max(1, Math.min(Math.floor(maxToolCalls), 12))
      : undefined;

  try {
    const run = await visunaRuntime.manager.startRun(
      {
        runId: targetRunId,
        threadId: safeThreadId,
        title: title.trim(),
        goal: safeDirectorNote || `完成课题「${title.trim()}」的视觉 DNA 解构、三机位推演与光学审校`,
        input: {
          category: safeCategory,
          referenceImageUrl: safeRefUrl,
          directorNote: safeDirectorNote,
          maxThemes: typeof maxThemes === 'number' ? Math.min(Math.max(1, maxThemes), 5) : 3,
        },
        skillNames: requestedSkills,
        toolAllowlist: effectiveAllowlist,
        budget:
          safeMaxSteps !== undefined || safeMaxToolCalls !== undefined
            ? { maxSteps: safeMaxSteps, maxToolCalls: safeMaxToolCalls }
            : undefined,
        model: typeof model === 'string' ? model : undefined,
        requireApproval: Boolean(requireApproval),
        operatorName: 'agent-runtime',
      },
      runtimeId
    );

    return res.json({
      success: true,
      runtimeId: run.runtimeId,
      agentRun: formatAgentRunForClient(run),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return res.status(400).json({ success: false, error: msg });
  }
});

// SSE 进度流：推送标准化 AgentEvent，支持 Last-Event-ID / afterSeq 断点续传与不存在时 404 快速失败
app.get('/api/rd/agent/events/:sessionId', requireAdminGuard, (req, res) => {
  const { sessionId } = req.params;
  if (!AGENT_SESSION_ID_RE.test(sessionId)) {
    return res.status(400).json({ error: 'invalid sessionId' });
  }

  const activeRun = visunaRuntime.manager.getRun(sessionId);
  if (!activeRun) {
    return res.status(404).json({ error: 'agent run not found' });
  }

  const afterSeqHeader = Number(req.headers['last-event-id']);
  const afterSeqQuery = Number(req.query.afterSeq);
  const afterSeq =
    Number.isFinite(afterSeqQuery) && afterSeqQuery > 0
      ? afterSeqQuery
      : Number.isFinite(afterSeqHeader) && afterSeqHeader > 0
      ? afterSeqHeader
      : undefined;

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });

  // 心跳事件携带真实的 runtimeId 与 executionMode，避免硬编码 simulated 误导前端
  const writeHeartbeat = () =>
    res.write(
      formatSseFrame({
        seq: 0,
        type: 'heartbeat',
        runId: sessionId,
        runtimeId: activeRun.runtimeId,
        executionMode: activeRun.executionMode,
        message: 'heartbeat',
        at: new Date().toISOString(),
      })
    );

  writeHeartbeat();

  // 回放历史事件（支持 afterSeq 断点续传，同时附带标准 id: 字段）
  const history = visunaRuntime.manager.getEvents(sessionId, afterSeq);
  let sawTerminal = false;
  for (const ev of history) {
    res.write(`id: ${ev.seq}\n${formatSseFrame(ev)}`);
    if (isTerminalEventType(ev.type)) sawTerminal = true;
  }

  if (
    sawTerminal ||
    (activeRun.status !== 'running' &&
      activeRun.status !== 'pending' &&
      activeRun.status !== 'awaiting_approval')
  ) {
    if (!sawTerminal) {
      const terminalEvent: AgentEvent = {
        seq: (history[history.length - 1]?.seq || 0) + 1,
        type:
          activeRun.status === 'completed'
            ? 'run.completed'
            : activeRun.status === 'cancelled'
            ? 'run.cancelled'
            : 'run.failed',
        runId: sessionId,
        runtimeId: activeRun.runtimeId,
        executionMode: activeRun.executionMode,
        message:
          activeRun.status === 'completed'
            ? '探索完成'
            : activeRun.error || '任务已结束',
        at: new Date().toISOString(),
      };
      res.write(`id: ${terminalEvent.seq}\n${formatSseFrame(terminalEvent)}`);
    }
    res.end();
    return undefined;
  }

  const cleanup = () => {
    clearInterval(heartbeat);
    unsubscribe();
  };

  const unsubscribe = visunaRuntime.manager.subscribe(sessionId, (event) => {
    try {
      res.write(`id: ${event.seq}\n${formatSseFrame(event)}`);
      if (isTerminalEventType(event.type)) {
        cleanup();
        res.end();
      }
    } catch {
      cleanup();
    }
  });

  // 统一心跳帧格式，确保前端与代理超时逻辑一致
  const heartbeat = setInterval(() => {
    try {
      writeHeartbeat();
    } catch {
      cleanup();
    }
  }, 15_000);

  req.on('close', cleanup);
  return undefined;
});

app.get('/api/rd/agent/status', requireAdminGuard, (_req, res) => {
  return res.json({
    success: true,
    activeRuntimeId: visunaRuntime.manager.getActiveId(),
    runs: visunaRuntime.manager.listRuns().map(formatAgentRunForClient),
  });
});

app.get('/api/rd/agent/status/:sessionId', requireAdminGuard, (req, res) => {
  const { sessionId } = req.params;
  if (!AGENT_SESSION_ID_RE.test(sessionId)) {
    return res.status(400).json({ error: 'invalid sessionId' });
  }
  const run = visunaRuntime.manager.getRun(sessionId);
  if (!run) {
    return res.status(404).json({ error: 'agent run not found' });
  }
  const includeEvents = req.query.includeEvents === '1';
  return res.json({
    success: true,
    agentRun: formatAgentRunForClient(run),
    ...(includeEvents ? { events: visunaRuntime.manager.getEvents(sessionId) } : {}),
  });
});

app.get('/api/rd/agent/artifacts/:sessionId', requireAdminGuard, (req, res) => {
  const { sessionId } = req.params;
  if (!AGENT_SESSION_ID_RE.test(sessionId)) {
    return res.status(400).json({ error: 'invalid sessionId' });
  }
  const run = visunaRuntime.manager.getRun(sessionId);
  if (!run) {
    return res.status(404).json({ error: 'agent run not found' });
  }
  return res.json({
    success: true,
    runId: run.runId,
    runtimeId: run.runtimeId,
    executionMode: run.executionMode,
    summary: run.summary,
    artifacts: run.artifacts,
  });
});

app.post('/api/rd/agent/cancel/:sessionId', requireAdminGuard, async (req, res) => {
  const { sessionId } = req.params;
  if (!AGENT_SESSION_ID_RE.test(sessionId)) {
    return res.status(400).json({ error: 'invalid sessionId' });
  }
  const run = await visunaRuntime.manager.cancelRun(sessionId, '用户手动中止任务');
  if (!run) {
    return res.status(404).json({ error: 'agent run not found' });
  }
  return res.json({ success: true, agentRun: formatAgentRunForClient(run) });
});

// 人工审批门裁决端点（Human-in-the-Loop）
app.post('/api/rd/agent/approval/:sessionId/:gateId', requireAdminGuard, async (req, res) => {
  const { sessionId, gateId } = req.params;
  if (!AGENT_SESSION_ID_RE.test(sessionId) || !AGENT_SESSION_ID_RE.test(gateId)) {
    return res.status(400).json({ error: 'invalid sessionId or gateId' });
  }
  const { decision, resolvedBy = 'admin', note } = req.body || {};
  if (decision !== 'approved' && decision !== 'rejected') {
    return res.status(400).json({ error: 'decision must be "approved" or "rejected"' });
  }
  const gate = await visunaRuntime.manager.resolveApproval(
    sessionId,
    gateId,
    decision,
    String(resolvedBy).slice(0, 64),
    typeof note === 'string' ? note.slice(0, 200) : undefined
  );
  if (!gate) {
    return res.status(404).json({ error: 'approval gate not found or already resolved' });
  }
  const run = visunaRuntime.manager.getRun(sessionId);
  return res.json({
    success: true,
    gate,
    agentRun: run ? formatAgentRunForClient(run) : null,
  });
});

// ============================================================================
// 可观测性追踪端点（Observability / Traces / Waterfall Spans）
// ============================================================================
function buildTraceSummary(traceId: string): TraceSummaryView | null {
  const spans = visunaRuntime.traceStore.getSpans(traceId);
  if (spans.length === 0) return null;
  const run = visunaRuntime.manager.getRun(traceId);
  const root = spans.find((s) => s.parentSpanId === null) || spans[0];
  const metrics = computeTraceMetrics(spans);
  const totalDurationMs =
    typeof root.durationMs === 'number'
      ? root.durationMs
      : spans.reduce((max, s) => {
          const end = s.endedAt ? Date.parse(s.endedAt) : Date.now();
          const start = Date.parse(root.startedAt);
          return Math.max(max, Number.isFinite(end - start) ? end - start : 0);
        }, 0);

  return {
    traceId,
    runId: traceId,
    threadId: run?.threadId || root.threadId,
    title: run?.title || root.name.replace(/^run:/, ''),
    runtimeId: root.runtimeId,
    executionMode: metrics.fallbackCount > 0 ? 'fallback' : root.executionMode,
    status: root.status,
    model: run?.model || (typeof root.attributes?.model === 'string' ? root.attributes.model : '—'),
    startedAt: root.startedAt,
    endedAt: root.endedAt,
    totalDurationMs: Math.max(0, Math.round(totalDurationMs)),
    metrics,
  };
}

app.get('/api/observability/summary', requireAdminGuard, (_req, res) => {
  return res.json({
    success: true,
    summary: visunaRuntime.traceStore.aggregate(),
  });
});

app.get('/api/observability/traces', requireAdminGuard, (req, res) => {
  const runtimeFilter = typeof req.query.runtimeId === 'string' ? req.query.runtimeId.trim() : '';
  const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const modeFilter = typeof req.query.mode === 'string' ? req.query.mode.trim() : '';
  const threadFilter = typeof req.query.threadId === 'string' ? req.query.threadId.trim() : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  const traces: TraceSummaryView[] = [];
  for (const id of visunaRuntime.traceStore.listTraceIds()) {
    const summary = buildTraceSummary(id);
    if (!summary) continue;
    if (runtimeFilter && runtimeFilter !== 'all' && summary.runtimeId !== runtimeFilter) continue;
    if (statusFilter && statusFilter !== 'all' && summary.status !== statusFilter) continue;
    if (modeFilter && modeFilter !== 'all' && summary.executionMode !== modeFilter) continue;
    if (threadFilter && summary.threadId !== threadFilter) continue;
    if (q) {
      const hay = `${summary.traceId} ${summary.threadId || ''} ${summary.title} ${summary.runtimeId} ${summary.model}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    traces.push(summary);
  }

  return res.json({
    success: true,
    traces,
    summary: visunaRuntime.traceStore.aggregate(),
  });
});

app.get('/api/observability/traces/:traceId', requireAdminGuard, (req, res) => {
  const { traceId } = req.params;
  if (!AGENT_SESSION_ID_RE.test(traceId)) {
    return res.status(400).json({ error: 'invalid traceId' });
  }
  const summary = buildTraceSummary(traceId);
  if (!summary) {
    return res.status(404).json({ error: 'trace not found' });
  }
  const spans = visunaRuntime.traceStore.getSpans(traceId);
  const run = visunaRuntime.manager.getRun(traceId);
  const events = visunaRuntime.manager.getEvents(traceId);
  return res.json({
    success: true,
    trace: {
      ...summary,
      spans: spans.map((s) => ({
        ...s,
        attributes: {
          ...(s.attributes || {}),
          otel: toOtelGenAiAttributes(s, summary.threadId),
        },
      })),
    },
    agentRun: run ? formatAgentRunForClient(run) : null,
    events,
  });
});

// ============================================================================
// Health & Persistence Sync Endpoints
// ============================================================================
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    hasApiKey: hasValidApiKey,
    persistedSessions: rdStore.sessions.length,
    persistedLlmLogs: rdStore.llmLogs.length,
    timestamp: new Date().toISOString(),
  });
});

// 读取时合并磁盘文件：MCP 进程持有独立内存 store，其写入只落文件不进主服务内存。
// 修复：严格按「磁盘优先」顺序遍历（disk 在前），并用 created_at_iso 做确定性倒序排序。
function mergedRdStore(): PersistedRdStore {
  const disk = loadStore();
  const byId = new Map<string, any>();
  for (const log of [...disk.llmLogs, ...rdStore.llmLogs]) {
    if (log?.id && !byId.has(log.id)) byId.set(log.id, log);
  }
  const llmLogs = Array.from(byId.values()).sort((a, b) =>
    String(b.created_at_iso || b.created_at || '').localeCompare(
      String(a.created_at_iso || a.created_at || '')
    )
  );
  const sMap = new Map<string, any>();
  for (const s of [...disk.sessions, ...rdStore.sessions]) {
    if (s?.id && !sMap.has(s.id)) sMap.set(s.id, s);
  }
  return { sessions: Array.from(sMap.values()), llmLogs };
}

app.get('/api/rd/state', requireAdminGuard, (_req, res) => {
  const merged = mergedRdStore();
  res.json({
    success: true,
    sessions: merged.sessions,
    llmLogs: merged.llmLogs,
  });
});

app.get('/api/rd/llm-logs', requireAdminGuard, (_req, res) => {
  const merged = mergedRdStore();
  res.json({
    success: true,
    llmLogs: merged.llmLogs,
  });
});

app.post('/api/rd/sessions', requireAdminGuard, (req, res) => {
  const { session } = req.body;
  if (!session || !session.id) {
    return res.status(400).json({ error: 'Valid session object with id is required' });
  }
  const saved = upsertSession(rdStore, session);
  return res.json({ success: true, session: saved });
});

app.delete('/api/rd/sessions/:id', requireAdminGuard, (req, res) => {
  deleteSession(rdStore, req.params.id);
  return res.json({ success: true, deletedId: req.params.id });
});

app.post('/api/rd/reset', requireAdminGuard, (_req, res) => {
  resetStore(rdStore);
  return res.json({ success: true });
});

// ============================================================================
// 1-3. Theme R&D tools（薄转发层，核心实现在 server/tools；注册表已于上方初始化）
// ============================================================================
app.post('/api/rd/extract-dna', requireAdminGuard, async (req, res) => {
  const result = await rdTools.extractDna(req.body);
  return res.json({
    success: true,
    source: result.source,
    warning: result.warning,
    data: result.data,
    purgedBuzzwords: result.purgedBuzzwords,
    llmRecord: result.llmRecord,
  });
});

app.post('/api/rd/derive-shots', requireAdminGuard, async (req, res) => {
  const result = await rdTools.deriveShots(req.body);
  return res.json({
    success: true,
    source: result.source,
    warning: result.warning,
    derivedShots: result.data,
    purgedBuzzwords: result.purgedBuzzwords,
    llmRecord: result.llmRecord,
  });
});

app.post('/api/rd/trial-shoot', requireAdminGuard, async (req, res) => {
  const result = await rdTools.trialShoot(req.body);
  return res.json({
    success: true,
    source: result.source,
    warning: result.warning,
    verification: result.data,
    llmRecord: result.llmRecord,
  });
});

// ============================================================================
// 4. Structured Prompt Template & Testbed Execution (persisted to LLM Audit Log)
// ============================================================================
app.post(['/api/ai/template-run', '/api/ai/skill-run'], requireAdminGuard, async (req, res) => {
  const startTime = Date.now();
  const {
    templateKey: rawTemplateKey,
    skillKey: legacySkillKey,
    systemInstruction,
    prompt,
    referenceImageUrl,
    referenceImageLabel,
    productionEndpoint,
    schemaFields,
    modelConfig,
    responseSchema,
    sessionId = null,
    operatorName = '系统工坊操作员',
  } = req.body;

  const templateKey: string = rawTemplateKey || legacySkillKey || 'custom';

  if (!prompt && !referenceImageUrl) {
    return res.status(400).json({ error: 'Prompt or reference image is required' });
  }

  const sysInst =
    systemInstruction || 'You are an expert commercial photography director and visual asset architect.';
  const activeTemp = typeof modelConfig?.temperature === 'number' ? modelConfig.temperature : 0.35;
  const activeTopP = typeof modelConfig?.topP === 'number' ? modelConfig.topP : 0.9;
  const activeModel = modelConfig?.model || 'gemini-3.8-flash';

  const { inlinePart, mimeType, byteSize } = resolveInlineImagePart(referenceImageUrl);
  const hasImage = Boolean(inlinePart || referenceImageUrl);
  const referenceMeta = hasImage
    ? {
        source_type: referenceImageUrl?.startsWith('data:') ? 'local_upload' : 'studio_library',
        platform_tag: '试验场调试样本',
        title: referenceImageLabel || '试验场输入参考图',
        mime_type: mimeType,
        byte_size: byteSize,
        preview_url: referenceImageUrl?.startsWith('data:')
          ? '[Base64 本地上传/剪贴板原图]'
          : referenceImageUrl,
      }
    : undefined;

  const matchedSdkSchema =
    templateKey === 'rd-visual-dna-extractor'
      ? VISUAL_DNA_EXTRACT_SCHEMA
      : templateKey === 'rd-trial-optical-verifier'
      ? TRIAL_VERIFY_SCHEMA
      : undefined;

  const traceCode = newTraceCode();
  const logId = newLogId();

  try {
    if (ai && hasValidApiKey) {
      const contents: any[] = [];
      if (inlinePart) {
        contents.push(inlinePart);
      }
      if (prompt) {
        contents.push({ text: prompt });
      }

      const sdkModelName = activeModel.startsWith('gemini-')
        ? activeModel
        : 'gemini-3.8-flash';

      const response = await ai.models.generateContent({
        model: sdkModelName,
        contents,
        config: {
          systemInstruction: sysInst,
          temperature: activeTemp,
          topP: activeTopP,
          responseMimeType: responseSchema ? 'application/json' : 'text/plain',
          ...(matchedSdkSchema ? { responseSchema: matchedSdkSchema } : {}),
        },
      });

      const rawText = response.text || '';
      const latencyMs = Date.now() - startTime;
      const usage = (response as any).usageMetadata;
      const pTokens =
        usage?.promptTokenCount ||
        Math.round((sysInst.length + (prompt || '').length) / 3) + (inlinePart ? 258 : 0);
      const cTokens = usage?.candidatesTokenCount || Math.round(rawText.length / 3);

      let parsedJson: any = null;
      let purged: string[] = [];
      try {
        const rawObj = JSON.parse(rawText);
        const sanitizedRes = sanitizeObjectBuzzwords(rawObj);
        parsedJson = sanitizedRes.sanitized;
        purged = sanitizedRes.purged;
      } catch {
        parsedJson = null;
      }

      const finalOutputText = parsedJson ? JSON.stringify(parsedJson, null, 2) : rawText;

      const llmRecord = appendLlmLog({
        id: logId,
        trace_code: traceCode,
        session_id: sessionId,
        module: templateKey === 'character-normalizer' ? 'orders_pipeline' : 'prompt_template',
        task_type: 'template_execution',
        task_label: `模板与试验场调用 · ${templateKey}`,
        provider: modelConfig?.provider || 'google-genai',
        model_name: activeModel,
        execution_mode: 'live_api',
        status: 'success',
        latency_ms: latencyMs,
        token_usage: {
          prompt_tokens: pTokens,
          completion_tokens: cTokens,
          total_tokens: pTokens + cTokens,
        },
        request_payload: {
          endpoint: 'POST /api/ai/template-run',
          production_endpoint: productionEndpoint || 'POST /api/ai/template-run',
          system_instruction: sysInst,
          user_prompt: prompt || '',
          has_reference_image: hasImage,
          reference_meta: referenceMeta,
          temperature: activeTemp,
          top_p: activeTopP,
          response_mime_type: responseSchema ? 'application/json' : 'text/plain',
          schema_fields: Array.isArray(schemaFields) ? schemaFields : undefined,
        },
        response_payload: {
          raw_text: finalOutputText,
          parsed_json: parsedJson,
          purged_buzzwords: purged,
        },
        operator_name: operatorName,
      });

      return res.json({
        success: true,
        source: 'gemini-api',
        text: finalOutputText,
        purgedBuzzwords: purged,
        llmRecord,
      });
    }

    const fallbackText = getFallbackOutput(templateKey, prompt || '', referenceImageUrl);
    let parsedJson: any = null;
    let purged: string[] = [];
    try {
      const rawObj = JSON.parse(fallbackText);
      const sanitizedRes = sanitizeObjectBuzzwords(rawObj);
      parsedJson = sanitizedRes.sanitized;
      purged = sanitizedRes.purged;
    } catch {
      parsedJson = null;
    }

    const finalFallbackText = parsedJson ? JSON.stringify(parsedJson, null, 2) : fallbackText;
    const estPromptTokens =
      Math.round((sysInst.length + (prompt || '').length) / 3) + (hasImage ? 258 : 0);
    const estCompTokens = Math.round(finalFallbackText.length / 3);

    const llmRecord = appendLlmLog({
      id: logId,
      trace_code: traceCode,
      session_id: sessionId,
      module: templateKey === 'character-normalizer' ? 'orders_pipeline' : 'prompt_template',
      task_type: 'template_execution',
      task_label: `模板与试验场调用 · ${templateKey}`,
      provider: modelConfig?.provider || 'google-genai',
      model_name: activeModel,
      execution_mode: 'structured_fallback',
      status: 'success',
      latency_ms: Math.max(220, Date.now() - startTime),
      token_usage: {
        prompt_tokens: estPromptTokens,
        completion_tokens: estCompTokens,
        total_tokens: estPromptTokens + estCompTokens,
        estimated: true,
      },
      request_payload: {
        endpoint: 'POST /api/ai/template-run',
        production_endpoint: productionEndpoint || 'POST /api/ai/template-run',
        system_instruction: sysInst,
        user_prompt: prompt || '',
        has_reference_image: hasImage,
        reference_meta: referenceMeta,
        temperature: activeTemp,
        top_p: activeTopP,
        response_mime_type: responseSchema ? 'application/json' : 'text/plain',
        schema_fields: Array.isArray(schemaFields) ? schemaFields : undefined,
      },
      response_payload: {
        raw_text: finalFallbackText,
        parsed_json: parsedJson,
        purged_buzzwords: purged,
      },
      operator_name: operatorName,
    });

    return res.json({
      success: true,
      source: 'simulated-engine',
      text: finalFallbackText,
      purgedBuzzwords: purged,
      llmRecord,
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error('Error in /api/ai/template-run:', errorMsg);
    const fallbackText = getFallbackOutput(templateKey, prompt || '', referenceImageUrl);
    const llmRecord = appendLlmLog({
      id: logId,
      trace_code: traceCode,
      session_id: sessionId,
      module: 'prompt_template',
      task_type: 'template_execution',
      task_label: `模板与试验场调用（降级） · ${templateKey}`,
      provider: modelConfig?.provider || 'google-genai',
      model_name: activeModel,
      execution_mode: 'structured_fallback',
      status: 'error',
      latency_ms: Date.now() - startTime,
      token_usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0, estimated: true },
      request_payload: {
        endpoint: 'POST /api/ai/template-run',
        production_endpoint: productionEndpoint || 'POST /api/ai/template-run',
        system_instruction: sysInst,
        user_prompt: prompt || '',
        has_reference_image: hasImage,
        reference_meta: referenceMeta,
        temperature: activeTemp,
        top_p: activeTopP,
        response_mime_type: responseSchema ? 'application/json' : 'text/plain',
      },
      response_payload: {
        raw_text: fallbackText,
        error_message: errorMsg,
      },
      operator_name: operatorName,
    });

    return res.json({
      success: true,
      source: 'simulated-fallback-after-error',
      text: fallbackText,
      warning: errorMsg,
      llmRecord,
    });
  }
});

// ============================================================================
// 5. Model Registry & Provider Server-Side Connectivity Probe
// ============================================================================
app.post('/api/ai/model-ping', requireAdminGuard, async (req, res) => {
  const startTime = Date.now();
  const {
    modelId = 'gemini-3.8-flash',
    providerId = 'prov_google_direct',
    providerName = 'Google AI Studio 官方直连',
    upstreamModelSlug = 'gemini-3.8-flash',
    vendor = 'google',
    modality = 'vision',
    serverEnvKey = 'GEMINI_API_KEY',
  } = req.body || {};

  const probeKey = `${modelId}::${providerId}`;

  try {
    if (
      (vendor === 'google' || vendor === 'vertex_cloud') &&
      (modality === 'vision' || modality === 'text') &&
      ai &&
      hasValidApiKey
    ) {
      const sdkModel = String(modelId).startsWith('gemini-')
        ? String(modelId)
        : 'gemini-3.8-flash';
      await ai.models.generateContent({
        model: sdkModel,
        contents: 'ping',
        config: {
          maxOutputTokens: 8,
          temperature: 0,
        },
      });
      return res.json({
        success: true,
        probe: {
          probe_key: probeKey,
          model_id: modelId,
          provider_id: providerId,
          provider_name: providerName,
          upstream_model_slug: upstreamModelSlug,
          reachable: true,
          execution_mode: 'live_api',
          latency_ms: Date.now() - startTime,
          checked_at: formatNowTimestamp(),
          server_env_key: serverEnvKey,
          message: `通道「${providerName}」握手成功 · 上游标识 ${upstreamModelSlug}（服务端环境变量 ${serverEnvKey}）`,
        },
      });
    }

    // 未做真实探测（无密钥或非 google 直连渠道）：如实标记未验证，
    // 不再编造 36-68ms 假延迟并谎报 reachable:true。
    return res.json({
      success: true,
      probe: {
        probe_key: probeKey,
        model_id: modelId,
        provider_id: providerId,
        provider_name: providerName,
        upstream_model_slug: upstreamModelSlug,
        reachable: false,
        execution_mode: 'gateway_simulated',
        latency_ms: 0,
        checked_at: formatNowTimestamp(),
        server_env_key: serverEnvKey,
        message: `通道「${providerName}」未实测（无 ${serverEnvKey} 密钥或非直连渠道，不构成连通性结论）`,
      },
    });
  } catch (err: unknown) {
    // 连通性探测的意义就是区分通/不通：上游握手失败必须如实上报 reachable:false，
    // 不再伪装成「回退至保底代理可达」（虚构能力，违反 AGENTS.md 边界）。
    const msg = err instanceof Error ? err.message : String(err);
    return res.json({
      success: true,
      probe: {
        probe_key: probeKey,
        model_id: modelId,
        provider_id: providerId,
        provider_name: providerName,
        upstream_model_slug: upstreamModelSlug,
        reachable: false,
        execution_mode: 'gateway_simulated',
        latency_ms: Date.now() - startTime,
        checked_at: formatNowTimestamp(),
        server_env_key: serverEnvKey,
        message: `通道「${providerName}」上游握手失败（${msg.slice(0, 72)}）`,
      },
    });
  }
});

// ============================================================================
// Template fallbacks（试验场演示数据；共享构造器在 server/tools/fallbacks）
// ============================================================================
function getFallbackOutput(templateKey: string, prompt: string, referenceImageUrl?: string): string {
  if (templateKey === 'rd-visual-dna-extractor') {
    const extracted = buildStructuredExtractFallback({
      directorNote: prompt,
      standInModelName: '林晓 (Lin Xiao)',
      standInModelProfile: '利落微折角东方清冷脸，内双微挑凤眼，及颌黑茶短发',
      referenceImageUrl,
    });
    return JSON.stringify(extracted, null, 2);
  }
  if (templateKey === 'rd-multi-shot-deriver') {
    const derived_shots = buildFallbackDerivedShots(
      undefined,
      '林晓 (Lin Xiao)',
      '利落微折角东方清冷脸，内双微挑凤眼，及颌黑茶短发'
    );
    return JSON.stringify({ derived_shots }, null, 2);
  }
  if (templateKey === 'rd-trial-optical-verifier') {
    return JSON.stringify(
      {
        hierarchy_check_passed: true,
        optical_review_note:
          '主次焦点明确锁定受光侧颧骨与清亮眼神光，85mm f/1.4 浅景深与 3.5:1 侧逆光比物理自洽，已剥离外部野生人脸干扰。',
        refined_camera_summary: '85mm f/1.4 · 1/160s · 光比 3.5:1 · 负空间 ≥55%',
      },
      null,
      2
    );
  }
  if (templateKey === 'photography-prompt-generator') {
    return JSON.stringify({
      title: '雨夜石库门冷暖倒影商业肖像',
      englishPrompt:
        'Editorial fashion photography, Hasselblad H6D-100c, 85mm f/1.4 lens, directional 4:1 rim lighting with wet stone reflections, East Asian model Lin Xiao with sculpted cheekbones and jawline bob hair, matte black satin trench coat, authentic skin micro-pores and natural fabric weave --ar 3:4 --style raw --v 6.1',
      negativePrompt:
        'low quality, plastic skin, oversaturated, deformed hands, cartoon, 3d render, blurry, watermark',
      targetModel: 'Midjourney v6.1',
      compositionNotes: '右三分之一黄金分割半身构图，左侧预留 55% 焦外暗调负空间，焦点锁死近端虹膜',
      lightingSetup: '右后 4 点钟洋红侧逆轮廓光 + 左前 10 点钟青蓝漫反射辅光，色温冷暖对冲',
      stylisticKeyphrases: ['85mm f/1.4 Prime', '4:1 Rim Ratio', 'Wet Stone Reflection', 'Matte Satin'],
    });
  }
  if (templateKey === 'character-designer') {
    return JSON.stringify({
      archetype: '东方极简主义超模 / 现代先锋艺术缪斯',
      faceShape: '利落微下颌角东方清冷脸，清澈内双微挑凤眼',
      hairStyle: '微凌乱及颌层次短发，黑茶发色',
      skinTone: '极净通透冷调哑光肌，眼下微小天然泪痣',
      signatureGaze: '沉静、专注、疏离却极具穿透力',
      stylingPalette: ['冷调玄黑', '生胚亚麻白', '深墨青灰', '极光冷银'],
      compatibilityTags: ['高定时装', '新中式美学', '纪实街拍', '商业肖像'],
      observedTraits: [
        '右眼下方 2mm 天然细小泪痣',
        '118° 清晰下颌折角与修长颈部线条',
        '内双微挑眼尾，无网红浓密假睫毛',
        '及颌齐整黑茶短发，发尾自然内扣',
      ],
    });
  }
  if (templateKey === 'character-normalizer') {
    return JSON.stringify({
      normalizedName: '标准化影棚人像骨相档案',
      confidenceScore: 0.94,
      verifiedTraits: [
        '面部骨相立体度清晰，剥离原图环境偏色后肤色中性通透',
        '眼型、鼻梁与下颌折角锚点稳定，支持远/中/近三机位切换不漂移',
        '保留原生皮肤纹理与眼下辨识度特征点',
      ],
      promptIdentityTokens:
        'east asian young model, sculpted jawline, subtle beauty mark under right eye, sleek chin-length dark tea bob hair, natural skin micro-pores, calm editorial gaze',
      recommendedLighting: '左前 10 点钟 45° 大柔光箱主光（光比 3:1），配合影棚中性灰底定妆',
    });
  }
  if (templateKey === 'photoshoot-explorer') {
    return JSON.stringify({
      conceptName: '雨夜江南石板街 · 新中式高定比稿方案',
      aestheticMood: '冷青湿润青石板与屋檐暖黄灯笼形成 4:1 冷暖反差，动静结合',
      locationIdea: '雨后老城青石板窄巷、木质飞檐走廊、积水镜面倒影收敛线',
      lightingDesign: '右后 4 点钟 3200K 屋檐暖光勾勒轮廓 + 环境 6500K 天光冷调漫射补光',
      recommendedWardrobe: '重磅哑光香云纱立领长衫、垂坠阔腿裤、油纸伞前景半透道具',
      shotVariations: [
        { angle: '35mm 低机位全身踱步', focus: '青石板积水倒影与长衫衣摆垂坠动势' },
        { angle: '85mm 眼平半身回眸', focus: '油纸伞檐下眼神光与冷暖明暗交界线' },
        { angle: '90mm 微距局部特写', focus: '香云纱经纬暗纹与伞面滑落雨滴折射' },
      ],
    });
  }
  if (templateKey === 'visual-reference-analyzer') {
    return JSON.stringify({
      colorGrading: '高调米灰中性基底，暗部保留柔润灰阶不死黑，肤色维持 5200K 干净微暖调',
      lightingType: '左侧 9 点钟大型北向落地窗漫射柔光，右侧白色反光板回补，明暗光比 2.5:1',
      cameraSetup: '全画幅 85mm f/2.0 定焦镜头，快门 1/250s，ISO 160，浅景深柔化窗格线条',
      materials: '重磅粗纺原麻西装的清晰纱线颗粒与天然哑光皮肤质感对比',
      transferableRule: '保持 60% 以上浅米灰建筑留白，利用单侧大面积漫射窗光以 2.5:1 低反差突出成衣廓形与织物肌理',
    });
  }
  if (templateKey === 'sandbox-vision-optics') {
    return JSON.stringify({
      scene_layers: '前景失焦水膜反光过渡，中景主体位于三分位视觉焦点，远景建筑线条向中心透视收敛并压暗 1.2EV',
      lighting_setup: '右后方 4 点钟方向暖色侧逆轮廓光，左前方 10 点钟漫反射冷调补光，明暗光比约 3.5:1',
      color_distribution: '60% 深墨蓝暗部基底 + 30% 冷青灰空间过渡 + 10% 暖洋红边缘高光点缀',
      camera_optics: '全画幅等效 50mm f/1.4 定焦视角，快门 1/160s，ISO 200，浅景深柔和虚化背景杂波',
    });
  }
  if (templateKey === 'sandbox-portrait-traits') {
    return JSON.stringify({
      facial_geometry: '下颌折角清晰（约 118°），鼻梁挺直，内双平直眼型，面部纵横比例均衡',
      light_contrast: '左前侧 45° 大面积柔光照明，受光面与阴影面过渡平缓，光比约 2.5:1',
      surface_texture: '保留真实皮肤微孔与自然唇纹细节，织物表面呈现清晰粗纺经纬颗粒，无涂抹塑料感',
      objective_tags: ['中长焦平视透视', '柔和侧顺光', '真实微观肌理', '中性肤色还原'],
    });
  }
  if (templateKey === 'sandbox-multi-angle') {
    return JSON.stringify({
      wide_view: '35mm f/2.8 眼平偏低机位全景：保留 60% 空间环境负空间，展现整体几何构图与光线投射方向',
      medium_view: '85mm f/1.8 眼平半身中景：压缩背景透视，聚焦人物上半身姿态支点与面部 2.5:1 柔光立体层次',
      close_up_view: '90mm f/2.8 微距局部特写：极浅景深剥离远景，重点呈现眼神高光点与面料经纬微观质感',
    });
  }
  return JSON.stringify({
    cameraSetup: '85mm f/1.4 · 1/200s · ISO 100',
    lightingRatio: '左前 10 点钟漫射主光，光比 3:1',
    promptEn: `Objective optical study based on input: ${prompt.slice(0, 80)}, 85mm f/1.4, clean negative space, authentic micro-texture`,
  });
}

// Development mode with Vite middleware or Production static files
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(PROJECT_ROOT, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(PROJECT_ROOT, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Visuna platform server running at http://0.0.0.0:${PORT} (runtime=${visunaRuntime.manager.getActiveId()}, adminGuard=${
        ADMIN_API_TOKEN ? 'enabled' : 'dev-open'
      })`
    );
  });
}

startServer();
