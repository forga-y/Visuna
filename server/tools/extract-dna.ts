import { VISUAL_DNA_EXTRACT_SCHEMA } from '../schemas/visual-dna';
import { sanitizeObjectBuzzwords } from '../lib/sanitize';
import { isSafeStudioImagePath, resolveInlineImagePart } from '../lib/image-resolver';
import { newTraceCode, newLogId } from '../llm/record';
import { buildStructuredExtractFallback } from './fallbacks';
import { appendToolAudit, callGeminiJson, extractTokenUsage } from './shared';
import { DEFAULT_STAND_IN } from './types';
import type { ExtractDnaInput, RdToolDeps, ToolResult } from './types';

/**
 * 工具：参考图 → 三层九维 Visual DNA + 三机位分镜。
 * HTTP 端点与 Agent 层共用；Gemini 失败或无密钥时走结构化 fallback。
 */
export async function toolExtractDna(
  input: ExtractDnaInput,
  deps: RdToolDeps
): Promise<ToolResult<any>> {
  const startTime = Date.now();
  const {
    sessionId,
    title,
    category,
    referenceImageUrl,
    sourceType,
    platformTag,
    directorNote,
    stripOriginalIdentity = true,
    standInModelName = DEFAULT_STAND_IN.name,
    standInModelProfile = DEFAULT_STAND_IN.profile,
    operatorName = '工坊视觉总监',
    customSystemInstruction,
    temperature,
    model,
    signal,
  } = input;

  const activeTemp = typeof temperature === 'number' ? temperature : 0.35;

  const baseSystemInstruction =
    typeof customSystemInstruction === 'string' && customSystemInstruction.trim().length > 0
      ? customSystemInstruction.trim()
      : [
          '你是拥有15年商业时装大刊掌镜经验的摄影总监与光学视觉架构师。',
          '你的核心职责是将外部参考图解构为可复用的「三层九维视觉DNA」与「三机位商业分镜提示词」。',
          '严格遵循摄影分析先后次序：',
          '1. 先明确画面主次与叙事瞬间（具体物理动作停顿、第一视觉锚点、第二几何引导线、第三环境退让）；',
          '2. 再落实拍摄场景（前中后景物理介质）、人物动作（躯干角度、重心、手部支点、视线）与背景控制减法（虚化量、负空间占比、剔除杂物）；',
          '3. 最后精确量化机位高度与景别、镜头焦段透视与光圈快门、光线时钟位方向与光比（如3.5:1）、60/30/10主辅点缀Hex色彩关系及表面物理肌理。',
          '【铁律】：严禁出现“高级感、电影感、氛围感、大片感、绝美、cinematic、luxury、masterpiece、8k”等空泛无效形容词！所有描述必须是摄影师在影棚或外景可直接执行的物理与光学语言。',
        ].join('\n');

  const systemInstruction = [
    baseSystemInstruction,
    stripOriginalIdentity
      ? `【当次绑定模特】：必须剥离参考原图中人物的具体五官骨相与网红摆拍手势，在生成的三机位分镜提示词中统一绑定工坊签约试拍模特「${standInModelName}（${standInModelProfile}）」。`
      : `参考并保留主体造型神韵，适配试拍模特「${standInModelName}」。`,
  ].join('\n');

  const userPrompt = [
    `预研课题初拟：${title || '外部采编视觉预研'}（分类：${category || '概念时尚'}，来源渠道：${platformTag || '自媒体采集'}）`,
    `摄影总监采编批注：${directorNote || '提取核心光影比、空间纵深与主次构图关系，转化为可复用的三机位商业套系规格。'}`,
    `目标出镜试拍模特：${standInModelName}（骨相档案：${standInModelProfile}）`,
    '请输出完整的三层九维 visual_dna，以及对应的 full（全景全身 28-35mm）、half（中景半身 50-85mm）、macro（微距特写 90-100mm Macro）三机位探索规格。',
  ].join('\n');

  const { inlinePart, mimeType, byteSize } = resolveInlineImagePart(referenceImageUrl);
  const audit = {
    id: newLogId(),
    traceCode: newTraceCode(),
    sessionId,
    taskType: 'visual_dna_extract',
    taskLabel: '视觉 DNA 三层九维解构与三机位反推',
    operatorName,
    endpoint: 'tools/extract-dna',
    modelName: model,
  };
  const requestPayload = {
    system_instruction: systemInstruction,
    user_prompt: userPrompt,
    has_reference_image: Boolean(inlinePart || referenceImageUrl),
    reference_meta: {
      source_type: sourceType || 'local_upload',
      platform_tag: platformTag || '小红书采集',
      title: title || '外部参考图',
      mime_type: mimeType,
      byte_size: byteSize,
      // 审计只留来源线索，不落原图内容（Base64 太大）
      preview_url: referenceImageUrl?.startsWith('data:')
        ? '[Base64 本地上传/粘贴原图]'
        : referenceImageUrl?.startsWith('/')
        ? `[站内资源 ${mimeType}]`
        : '[外部 URL 未抓取]',
      // 经严格白名单校验的站内图片相对路径，供 Run Artifact 与前端水合真实缩略图（绝不存 Base64 或非图片路径）
      asset_url: isSafeStudioImagePath(referenceImageUrl),
    },
    temperature: activeTemp,
    response_mime_type: 'application/json',
    schema_fields: ['suggested_title', 'visual_dna', 'slot_guardrails', 'negative_prompt', 'derived_shots'],
  };

  try {
    if (deps.hasValidApiKey) {
      const contents = inlinePart ? [inlinePart] : undefined;
      const { response, rawText, sanitized, purged } = await callGeminiJson(deps, {
        systemInstruction,
        userPrompt,
        temperature: activeTemp,
        responseSchema: VISUAL_DNA_EXTRACT_SCHEMA,
        contents,
        model,
        signal,
      });
      const usage = extractTokenUsage(
        response,
        systemInstruction.length + userPrompt.length,
        rawText.length,
        Boolean(inlinePart)
      );

      // 上游 schema 约束 visual_dna 必存，但畸形响应仍可能出现。
      // 缺失时降级 fallback：undefined 蓝图一旦存进会话，后续
      // derive/trial 全链路都会拿空 DNA（沿流程静默污染）。
      if (!sanitized?.visual_dna) {
        const fallbackPayload = buildStructuredExtractFallback({
          title,
          category,
          directorNote,
          standInModelName,
          standInModelProfile,
          referenceImageUrl,
        });
        const fbSanitized = sanitizeObjectBuzzwords(fallbackPayload).sanitized;
        const fbRawText = JSON.stringify(fbSanitized, null, 2);
        const llmRecord = appendToolAudit(deps, audit, {
          executionMode: 'structured_fallback',
          status: 'error',
          latencyMs: Date.now() - startTime,
          tokenUsage: usage,
          requestPayload,
          responsePayload: { raw_text: fbRawText, parsed_json: fbSanitized, purged_buzzwords: purged },
          errorMessage: 'LLM 响应缺失 visual_dna 键，已降级为结构化 fallback',
        });
        return {
          source: 'fallback-after-error',
          warning: 'LLM 响应缺失 visual_dna，已降级',
          data: fbSanitized,
          purgedBuzzwords: purged,
          llmRecord,
        };
      }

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

    // Structured Domain Fallback when GEMINI_API_KEY is not configured
    const fallbackPayload = buildStructuredExtractFallback({
      title,
      category,
      directorNote,
      standInModelName,
      standInModelProfile,
      referenceImageUrl,
    });
    const { sanitized, purged } = sanitizeObjectBuzzwords(fallbackPayload);
    const rawText = JSON.stringify(sanitized, null, 2);

    const llmRecord = appendToolAudit(deps, audit, {
      executionMode: 'structured_fallback',
      status: 'success',
      latencyMs: Math.max(320, Date.now() - startTime),
      tokenUsage: { promptTokens: 0, completionTokens: Math.round(rawText.length / 3), estimated: true },
      requestPayload,
      responsePayload: { raw_text: rawText, parsed_json: sanitized, purged_buzzwords: purged },
    });

    return { source: 'structured-fallback', data: sanitized, purgedBuzzwords: purged, llmRecord };
  } catch (err: unknown) {
    if (signal?.aborted) throw err;
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error('Error in toolExtractDna:', errorMsg);

    const fallbackPayload = buildStructuredExtractFallback({
      title,
      category,
      directorNote,
      standInModelName,
      standInModelProfile,
      referenceImageUrl,
    });
    const { sanitized, purged } = sanitizeObjectBuzzwords(fallbackPayload);
    const rawText = JSON.stringify(sanitized, null, 2);

    const llmRecord = appendToolAudit(deps, audit, {
      executionMode: 'structured_fallback',
      status: 'error',
      latencyMs: Date.now() - startTime,
      tokenUsage: { promptTokens: 0, completionTokens: Math.round(rawText.length / 3), estimated: true },
      requestPayload,
      responsePayload: { raw_text: rawText, parsed_json: sanitized, purged_buzzwords: purged },
      errorMessage: errorMsg,
    });

    return { source: 'fallback-after-error', warning: errorMsg, data: sanitized, purgedBuzzwords: purged, llmRecord };
  }
}
