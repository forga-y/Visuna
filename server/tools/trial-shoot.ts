import { TRIAL_VERIFY_SCHEMA } from '../schemas/visual-dna';
import { newTraceCode, newLogId } from '../llm/record';
import { appendToolAudit, callGeminiJson, extractTokenUsage } from './shared';
import { DEFAULT_STAND_IN } from './types';
import type { RdToolDeps, ToolResult, TrialShootInput } from './types';

/**
 * 工具：试拍光学一致性审校。
 * HTTP 端点与 Agent 层共用；Gemini 失败或无密钥时走结构化 fallback。
 */
export async function toolTrialShoot(
  input: TrialShootInput,
  deps: RdToolDeps
): Promise<ToolResult<any>> {
  const startTime = Date.now();
  const {
    sessionId,
    shotType = 'half',
    shotTitle = '中景半身试拍',
    standInModelName = DEFAULT_STAND_IN.name,
    compiledPromptEn = '',
    negativePrompt = '',
    visualDna,
    operatorName = '工坊视觉总监',
    customSystemInstruction,
    temperature,
    model,
    signal,
  } = input;

  const activeTemp = typeof temperature === 'number' ? temperature : 0.3;

  const systemInstruction =
    typeof customSystemInstruction === 'string' && customSystemInstruction.trim().length > 0
      ? customSystemInstruction.trim()
      : [
          '你是商业摄影工坊审片总监。对当前提交的试拍分镜提示词进行光学与构图审校：',
          '1. 核验是否明确区分了主次锚点，未出现喧宾夺主的背景干扰；',
          '2. 核验机位景别、镜头焦段透视与光线方向光比是否物理自洽（例如微距特写不应出现全身广角透视词）；',
          '3. 确认已彻底剥离外部野生博主特征，准确锚定工坊签约模特骨相。',
          '返回精炼专业的中文审片批注与曝光参数摘要，严禁空泛赞美词。',
        ].join('\n');

  const userPrompt = [
    `试拍机位：${shotTitle} (${shotType})`,
    `出镜签约模特：${standInModelName}`,
    `执行正向提示词：${compiledPromptEn}`,
    `执行负向抑制词：${negativePrompt}`,
    `目标光线基准：${visualDna?.optics_light_color?.lighting_direction || '定向侧逆光 3.5:1'}`,
  ].join('\n');

  const audit = {
    id: newLogId(),
    traceCode: newTraceCode(),
    sessionId,
    taskType: 'trial_shot_verify',
    taskLabel: `试拍光学一致性审校 · ${shotTitle}`,
    operatorName,
    endpoint: 'tools/trial-shoot',
    modelName: model,
  };
  const requestPayload = {
    system_instruction: systemInstruction,
    user_prompt: userPrompt,
    has_reference_image: false,
    temperature: activeTemp,
    response_mime_type: 'application/json',
    schema_fields: ['hierarchy_check_passed', 'optical_review_note', 'refined_camera_summary'],
  };

  try {
    if (deps.hasValidApiKey) {
      const { response, rawText, sanitized, purged } = await callGeminiJson(deps, {
        systemInstruction,
        userPrompt,
        temperature: activeTemp,
        responseSchema: TRIAL_VERIFY_SCHEMA,
        model,
        signal,
      });
      const usage = extractTokenUsage(response, systemInstruction.length + userPrompt.length, rawText.length, false);

      const llmRecord = appendToolAudit(deps, audit, {
        executionMode: 'live_api',
        status: 'success',
        latencyMs: Date.now() - startTime,
        tokenUsage: usage,
        requestPayload,
        responsePayload: { raw_text: rawText, parsed_json: sanitized, purged_buzzwords: purged },
      });

      return { source: 'gemini-api', data: sanitized, purgedBuzzwords: purged, llmRecord };
    }

    const defaultCamera =
      shotType === 'full'
        ? '35mm f/2.0 · 1/200s · ISO 160 · 低机位纵深'
        : shotType === 'half'
        ? '85mm f/1.4 · 1/160s · ISO 200 · 光比 3.5:1'
        : '90mm Macro f/2.8 · 1/250s · ISO 100 · 微距合焦';

    const fallbackVerify = {
      // fallback 没有经过任何真实审校，不得伪造"通过"——前端会据此推进
      // 会话状态并放行上架候选池（AGENTS.md：不虚构能力/商用信任边界）。
      hierarchy_check_passed: false,
      optical_review_note: `未执行真实审校（服务端未配置 GEMINI_API_KEY，本条为结构化占位）：请人工核对 ${standInModelName} 的主次锚点、${
        shotType === 'full'
          ? '35mm 空间透视与背景减法'
          : shotType === 'half'
          ? '85mm 浅景深与光比一致性'
          : '90mm 微距景深与肌理呈现'
      }后手动确认。`,
      refined_camera_summary: defaultCamera,
      /** fallback 产物标记，前端与 Agent 可据此区分"真实审校"与"占位"。 */
      review_source: 'structured_fallback',
    };

    const llmRecord = appendToolAudit(deps, audit, {
      executionMode: 'structured_fallback',
      status: 'success',
      latencyMs: Math.max(240, Date.now() - startTime),
      tokenUsage: { promptTokens: 0, completionTokens: 70, estimated: true },
      requestPayload,
      responsePayload: { raw_text: JSON.stringify(fallbackVerify, null, 2), parsed_json: fallbackVerify, purged_buzzwords: [] },
    });

    return { source: 'structured-fallback', data: fallbackVerify, purgedBuzzwords: [], llmRecord };
  } catch (err: unknown) {
    if (signal?.aborted) throw err;
    const errorMsg = err instanceof Error ? err.message : String(err);
    const fallbackVerify = {
      // 同上：异常降级也不伪造"通过"。
      hierarchy_check_passed: false,
      optical_review_note: `审校服务异常降级（${errorMsg.slice(0, 80)}）：本条未经过真实审校，请人工核对后确认。`,
      refined_camera_summary: '50mm f/1.4 · 1/160s · ISO 200',
      review_source: 'fallback_after_error',
    };

    const llmRecord = appendToolAudit(deps, audit, {
      executionMode: 'structured_fallback',
      status: 'error',
      latencyMs: Date.now() - startTime,
      tokenUsage: { promptTokens: 0, completionTokens: 40, estimated: true },
      requestPayload,
      responsePayload: { raw_text: JSON.stringify(fallbackVerify, null, 2), parsed_json: fallbackVerify },
      errorMessage: errorMsg,
    });

    return { source: 'fallback-after-error', warning: errorMsg, data: fallbackVerify, purgedBuzzwords: [], llmRecord };
  }
}
