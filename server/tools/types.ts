// ============================================================================
// RD-Lab 工具层：HTTP 端点与外部 Agent（MCP / 内嵌 loop）共用的领域工具
// 每个工具 = 纯输入输出函数；HTTP 端点只是薄薄的参数转发层。
// ============================================================================

import type { LlmInvocationRecordInput } from '../llm/record';

// ---------------------------------------------------------------------------
// 跨工具共享常量（此前散落各工具内联，导致默认档案漂移；见 derive-shots 注）
// ---------------------------------------------------------------------------

/** 工坊默认签约试拍模特：名字与骨相档案必须成对使用，避免链路间漂移。 */
export const DEFAULT_STAND_IN = {
  name: '林晓 (Lin Xiao)',
  profile: '利落微折角东方清冷脸，内双微挑凤眼，及颌黑茶短发',
} as const;

export interface ExtractDnaInput {
  sessionId?: string;
  title?: string;
  category?: string;
  referenceImageUrl?: string;
  sourceType?: string;
  platformTag?: string;
  directorNote?: string;
  stripOriginalIdentity?: boolean;
  standInModelName?: string;
  standInModelProfile?: string;
  operatorName?: string;
  customSystemInstruction?: string;
  temperature?: number;
  model?: string;
  signal?: AbortSignal;
}

export interface DeriveShotsInput {
  sessionId?: string;
  visualDna: any;
  standInModelName?: string;
  standInModelProfile?: string;
  slotGuardrails?: string;
  operatorName?: string;
  customSystemInstruction?: string;
  temperature?: number;
  model?: string;
  signal?: AbortSignal;
}

export interface TrialShootInput {
  sessionId?: string;
  shotType?: 'full' | 'half' | 'macro';
  shotTitle?: string;
  standInModelName?: string;
  compiledPromptEn?: string;
  negativePrompt?: string;
  visualDna?: any;
  operatorName?: string;
  customSystemInstruction?: string;
  temperature?: number;
  model?: string;
  signal?: AbortSignal;
}

export interface ToolResult<T> {
  source: 'gemini-api' | 'structured-fallback' | 'fallback-after-error';
  warning?: string;
  data: T;
  purgedBuzzwords: string[];
  llmRecord: any;
}

// 依赖注入：持久化与 LLM 调用由入口传入，工具层不直接依赖具体实现。
export interface RdToolDeps {
  /** 追加一条审计记录并返回（实现方负责补 created_at 与截断）。 */
  appendLlmLog: (record: LlmInvocationRecordInput) => any;
  hasValidApiKey: boolean;
  generateContent: (args: {
    model: string;
    contents: any;
    config: Record<string, any>;
  }) => Promise<any>;
}
