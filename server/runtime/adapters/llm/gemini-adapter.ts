/**
 * GeminiLlmAdapter — LlmProviderAdapter 的真实 Gemini 厂商适配器实现。
 *
 * 设计目的：把 @google/genai 调用细节封装在 adapter 内，
 * 内核与其它 Agent 产品只依赖抽象 LlmProviderAdapter 契约，不硬编码模型名或 SDK。
 */

import type {
  LlmGenerateRequest,
  LlmGenerateResponse,
  LlmProviderAdapter,
  LlmUsage,
} from '../../contracts/llm';

export interface GeminiLlmAdapterOptions {
  /** 是否持有可用密钥。 */
  hasValidApiKey: boolean;
  /** 可选默认模型（未指定 request.model 时使用）。 */
  defaultModel?: string;
  /** 注入底层 generateContent 调用，便于单元测试与密钥隔离。 */
  generateContent: (args: {
    model: string;
    contents: any;
    config: Record<string, any>;
  }) => Promise<any>;
}

export function createGeminiLlmAdapter(options: GeminiLlmAdapterOptions): LlmProviderAdapter {
  const { hasValidApiKey, defaultModel = 'gemini-3.8-flash', generateContent } = options;

  return {
    id: 'gemini',
    label: 'Google Gemini Provider',
    isConfigured: () => hasValidApiKey,

    async generate(request: LlmGenerateRequest): Promise<LlmGenerateResponse> {
      if (!hasValidApiKey) {
        throw new Error('Gemini API key is not configured on server');
      }
      if (request.signal?.aborted) {
        throw new Error('LLM request aborted before dispatch');
      }

      const startTime = Date.now();
      const systemMessages = request.messages.filter((m) => m.role === 'system');
      const nonSystemMessages = request.messages.filter((m) => m.role !== 'system');
      const systemInstruction = systemMessages.map((m) => m.content).join('\n\n') || undefined;
      const contents = nonSystemMessages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

      const activeModel = request.model || defaultModel;
      const config: Record<string, any> = {
        ...(systemInstruction ? { systemInstruction } : {}),
        ...(typeof request.temperature === 'number' ? { temperature: request.temperature } : {}),
        ...(typeof request.topP === 'number' ? { topP: request.topP } : {}),
        ...(typeof request.maxTokens === 'number' ? { maxOutputTokens: request.maxTokens } : {}),
        ...(request.responseFormat === 'json' ? { responseMimeType: 'application/json' } : {}),
        ...(request.responseSchema ? { responseSchema: request.responseSchema } : {}),
      };

      const response = await generateContent({
        model: activeModel,
        contents: contents.length === 1 ? contents[0].parts[0].text : contents,
        config,
      });

      if (request.signal?.aborted) {
        throw new Error('LLM request aborted after response');
      }

      const text = typeof response?.text === 'string' ? response.text : '';
      const rawUsage = response?.usageMetadata;
      const usage: LlmUsage =
        rawUsage?.promptTokenCount && rawUsage?.candidatesTokenCount
          ? {
              promptTokens: rawUsage.promptTokenCount,
              completionTokens: rawUsage.candidatesTokenCount,
              totalTokens: rawUsage.promptTokenCount + rawUsage.candidatesTokenCount,
              estimated: false,
            }
          : {
              promptTokens: Math.round(
                request.messages.reduce((sum, m) => sum + m.content.length, 0) / 3
              ),
              completionTokens: Math.round(text.length / 3),
              totalTokens: 0,
              estimated: true,
            };
      if (usage.estimated) {
        usage.totalTokens = usage.promptTokens + usage.completionTokens;
      }

      return {
        text,
        toolCalls: [],
        usage,
        providerId: 'gemini',
        model: activeModel,
        latencyMs: Date.now() - startTime,
      };
    },
  };
}
