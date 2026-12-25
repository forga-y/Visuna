import { Type } from '@google/genai';
import { VISUAL_DNA_EXTRACT_SCHEMA } from '../schemas/visual-dna';
import { sanitizeObjectBuzzwords } from '../lib/sanitize';
import { newTraceCode, newLogId } from '../llm/record';
import { buildFallbackDerivedShots } from './fallbacks';
import { appendToolAudit, callGeminiJson, extractTokenUsage } from './shared';
import { DEFAULT_STAND_IN } from './types';
import type { DeriveShotsInput, RdToolDeps, ToolResult } from './types';

/**
 * 工具：基于校准 Visual DNA 重新推演三机位分镜。
 * HTTP 端点与 Agent 层共用；默认模特档案与 extract-dna 保持一致（DEFAULT_STAND_IN），
 * 避免 DNA 绑定模特与分镜重推演绑定模特漂移。
 */
export async function toolDeriveShots(
  input: DeriveShotsInput,
  deps: RdToolDeps
): Promise<ToolResult<any>> {
  const startTime = Date.now();
  const {
    sessionId,
    visualDna,
    standInModelName = DEFAULT_STAND_IN.name,
    standInModelProfile = DEFAULT_STAND_IN.profile,
    slotGuardrails = '',
    operatorName = '工坊视觉总监',
    customSystemInstruction,
    temperature,
    model,
    signal,
  } = input;

  const activeTemp = typeof temperature === 'number' ? temperature : 0.35;

  const systemInstruction =
    typeof customSystemInstruction === 'string' && customSystemInstruction.trim().length > 0
      ? customSystemInstruction.trim()
      : [
          '你是商业摄影套系分镜导演。根据摄影总监校准后的「三层九维视觉DNA」与「出镜签约模特骨相」，推演套系化的三机位商业分镜（full全景全身 / half中景半身 / macro微距特写）。',
          '确保三张分镜共享完全一致的光线方向、光比、色彩主次配比与空间材质，同时在景别、焦段与肢体调度上拉开鲜明节奏层次。',
          '严禁使用“高级感、电影感、氛围感、大片感、cinematic、luxury、8k”等空泛形容词。',
        ].join('\n');

  const userPrompt = JSON.stringify(
    {
      stand_in_model: `${standInModelName} (${standInModelProfile})`,
      calibrated_visual_dna: visualDna,
      guardrails: slotGuardrails,
    },
    null,
    2
  );

  const DERIVE_ONLY_SCHEMA = {
    type: Type.OBJECT,
    properties: {
      derived_shots: VISUAL_DNA_EXTRACT_SCHEMA.properties.derived_shots,
    },
    required: ['derived_shots'],
  };

  const audit = {
    id: newLogId(),
    traceCode: newTraceCode(),
    sessionId,
    taskType: 'multi_shot_derive',
    taskLabel: '基于校准 DNA 重新推演三机位分镜',
    operatorName,
    endpoint: 'tools/derive-shots',
    modelName: model,
  };
  const requestPayload = {
    system_instruction: systemInstruction,
    user_prompt: userPrompt,
    has_reference_image: false,
    temperature: activeTemp,
    response_mime_type: 'application/json',
    schema_fields: ['derived_shots'],
  };

  try {
    if (deps.hasValidApiKey) {
      const { response, rawText, sanitized, purged } = await callGeminiJson(deps, {
        systemInstruction,
        userPrompt,
        temperature: activeTemp,
        responseSchema: DERIVE_ONLY_SCHEMA,
        model,
        signal,
      });
      const usage = extractTokenUsage(response, systemInstruction.length + userPrompt.length, rawText.length, false);

      // 上游 schema 约束了 derived_shots 必存，但畸形响应仍可能出现
      // （模型未按 schema 返回）。缺失时走 fallback 而非返回 undefined
      // ——静默空结果会让前端渲染空白、Agent 编造数据。
      const liveShots = Array.isArray(sanitized.derived_shots) ? sanitized.derived_shots : null;
      if (!liveShots) {
        const fallbackShots = buildFallbackDerivedShots(visualDna, standInModelName, standInModelProfile);
        const llmRecord = appendToolAudit(deps, audit, {
          executionMode: 'structured_fallback',
          status: 'error',
          latencyMs: Date.now() - startTime,
          tokenUsage: usage,
          requestPayload,
          responsePayload: { raw_text: rawText, parsed_json: sanitized, purged_buzzwords: purged },
          errorMessage: 'LLM 响应缺失 derived_shots 键，已降级为结构化 fallback',
        });
        return { source: 'fallback-after-error', warning: 'LLM 响应缺失 derived_shots，已降级', data: fallbackShots, purgedBuzzwords: purged, llmRecord };
      }

      const llmRecord = appendToolAudit(deps, audit, {
        executionMode: 'live_api',
        status: 'success',
        latencyMs: Date.now() - startTime,
        tokenUsage: usage,
        requestPayload,
        responsePayload: { raw_text: rawText, parsed_json: sanitized, purged_buzzwords: purged },
      });

      return { source: 'gemini-api', data: liveShots, purgedBuzzwords: purged, llmRecord };
    }

    const fallbackShots = buildFallbackDerivedShots(visualDna, standInModelName, standInModelProfile);
    const { sanitized, purged } = sanitizeObjectBuzzwords({ derived_shots: fallbackShots });
    const rawText = JSON.stringify(sanitized, null, 2);

    const llmRecord = appendToolAudit(deps, audit, {
      executionMode: 'structured_fallback',
      status: 'success',
      latencyMs: Math.max(260, Date.now() - startTime),
      tokenUsage: { promptTokens: 0, completionTokens: Math.round(rawText.length / 3), estimated: true },
      requestPayload,
      responsePayload: { raw_text: rawText, parsed_json: sanitized, purged_buzzwords: purged },
    });

    return { source: 'structured-fallback', data: sanitized.derived_shots, purgedBuzzwords: purged, llmRecord };
  } catch (err: unknown) {
    if (signal?.aborted) throw err;
    const errorMsg = err instanceof Error ? err.message : String(err);
    const fallbackShots = buildFallbackDerivedShots(visualDna, standInModelName, standInModelProfile);
    const rawText = JSON.stringify({ derived_shots: fallbackShots }, null, 2);

    const llmRecord = appendToolAudit(deps, audit, {
      executionMode: 'structured_fallback',
      status: 'error',
      latencyMs: Date.now() - startTime,
      tokenUsage: { promptTokens: 0, completionTokens: Math.round(rawText.length / 3), estimated: true },
      requestPayload,
      responsePayload: { raw_text: rawText, parsed_json: { derived_shots: fallbackShots } },
      errorMessage: errorMsg,
    });

    return { source: 'fallback-after-error', warning: errorMsg, data: fallbackShots, purgedBuzzwords: [], llmRecord };
  }
}
