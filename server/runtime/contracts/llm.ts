/**
 * Domain-agnostic LLM Provider Adapter contract.
 *
 * Keeps vendor SDK details (Gemini, OpenAI-compatible, Anthropic, Vertex,
 * OpenRouter, Mock) completely outside runtime orchestration and business code.
 */

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  name?: string;
}

export interface LlmToolSpec {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface LlmGenerateRequest {
  model: string;
  messages: LlmMessage[];
  temperature?: number;
  topP?: number;
  maxTokens?: number;
  responseFormat?: 'text' | 'json';
  responseSchema?: Record<string, unknown>;
  tools?: LlmToolSpec[];
  signal?: AbortSignal;
}

export interface LlmToolCallRequest {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface LlmUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimated?: boolean;
}

export interface LlmGenerateResponse {
  text: string;
  toolCalls: LlmToolCallRequest[];
  usage: LlmUsage;
  providerId: string;
  model: string;
  latencyMs: number;
}

export interface LlmProviderAdapter {
  readonly id: string;
  readonly label: string;
  isConfigured(): boolean;
  generate(request: LlmGenerateRequest): Promise<LlmGenerateResponse>;
}
