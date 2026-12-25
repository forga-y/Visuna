import { sanitizeObjectBuzzwords } from '../lib/sanitize';
import type { LlmInvocationRecordInput } from '../llm/record';
import type { RdToolDeps } from './types';

// ============================================================================
// RD-Lab 工具共用辅助：审计记录构造与 LLM JSON 调用。
// 此前每个工具的 live/fallback/error 三分支各自手写 30 行审计字段，
// 字段（temperature、token 估算）互相漂移；这里收敛为单一实现。
// ============================================================================

export interface ToolAuditBase {
  id: string;
  traceCode: string;
  sessionId?: string | null;
  taskType: string;
  taskLabel: string;
  operatorName: string;
  /** 工具内部标识，如 tools/extract-dna；不写具体 HTTP 端点。 */
  endpoint: string;
  /** 可选调用模型名，缺省回落默认模型。 */
  modelName?: string;
}

/**
 * 构造审计记录并落盘。tokenUsage 与 latency 必须来自真实测量；
 * fallback 场景没有真实用量时传 estimate 标记，禁止把编造值伪装成实测。
 */
export function appendToolAudit(
  deps: RdToolDeps,
  base: ToolAuditBase,
  fields: {
    executionMode: 'live_api' | 'structured_fallback';
    status: 'success' | 'error';
    latencyMs: number;
    /** 实测值或估算值；估算必须显式声明，审计不再出现无来源数字。 */
    tokenUsage: {
      promptTokens: number;
      completionTokens: number;
      estimated: boolean;
    };
    requestPayload: Record<string, any>;
    responsePayload: Record<string, any>;
    errorMessage?: string;
  }
) {
  const { tokenUsage } = fields;
  const record: LlmInvocationRecordInput = {
    id: base.id,
    trace_code: base.traceCode,
    session_id: base.sessionId || null,
    module: 'theme_rd_lab',
    task_type: base.taskType,
    task_label: base.taskLabel,
    provider: 'google-genai',
    model_name: base.modelName || 'gemini-3.8-flash',
    execution_mode: fields.executionMode,
    status: fields.status,
    latency_ms: fields.latencyMs,
    token_usage: {
      prompt_tokens: tokenUsage.promptTokens,
      completion_tokens: tokenUsage.completionTokens,
      total_tokens: tokenUsage.promptTokens + tokenUsage.completionTokens,
      ...(tokenUsage.estimated ? { estimated: true } : {}),
    },
    request_payload: {
      endpoint: base.endpoint,
      ...fields.requestPayload,
    },
    response_payload: {
      ...fields.responsePayload,
      ...(fields.errorMessage ? { error_message: fields.errorMessage } : {}),
    },
    operator_name: base.operatorName,
  };
  return deps.appendLlmLog(record);
}

/** 调用 Gemini 并解析 JSON；失败时抛出由工具的 catch 统一降级。返回原始响应供用量提取。 */
export async function callGeminiJson(
  deps: RdToolDeps,
  args: {
    systemInstruction: string;
    userPrompt: string;
    temperature: number;
    responseSchema: Record<string, any>;
    contents?: any[];
    model?: string;
    signal?: AbortSignal;
  }
): Promise<{
  response: any;
  rawText: string;
  sanitized: any;
  purged: string[];
}> {
  if (args.signal?.aborted) {
    throw new Error('Run cancelled');
  }
  const activeModel =
    typeof args.model === 'string' && args.model.startsWith('gemini-')
      ? args.model
      : 'gemini-3.8-flash';
  const contents = args.contents ? [...args.contents, { text: args.userPrompt }] : args.userPrompt;
  const response = await deps.generateContent({
    model: activeModel,
    contents,
    config: {
      systemInstruction: args.systemInstruction,
      temperature: args.temperature,
      responseMimeType: 'application/json',
      responseSchema: args.responseSchema,
    },
  });
  if (args.signal?.aborted) {
    throw new Error('Run cancelled');
  }
  const rawText = response?.text || '{}';
  const parsed = JSON.parse(rawText);
  const { sanitized, purged } = sanitizeObjectBuzzwords(parsed);
  return { response, rawText, sanitized, purged };
}

/** 从 Gemini 响应提取真实 token 用量；缺失时按字符数估算并显式标记 estimated。 */
export function extractTokenUsage(
  response: any,
  fallbackPromptChars: number,
  fallbackCompletionChars: number,
  hasImage: boolean
): { promptTokens: number; completionTokens: number; estimated: boolean } {
  const usage = response?.usageMetadata;
  if (usage?.promptTokenCount && usage?.candidatesTokenCount) {
    return {
      promptTokens: usage.promptTokenCount,
      completionTokens: usage.candidatesTokenCount,
      estimated: false,
    };
  }
  return {
    promptTokens: Math.round(fallbackPromptChars / 3) + (hasImage ? 258 : 0),
    completionTokens: Math.round(fallbackCompletionChars / 3),
    estimated: true,
  };
}
