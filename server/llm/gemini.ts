import { GoogleGenAI } from '@google/genai';

// ============================================================================
// Gemini 客户端统一初始化：主服务（server/index.ts）与 MCP 进程
// （server/mcp/server.ts）共用同一套密钥判定与客户端构造。
// 注意：调用前各入口必须已执行 dotenv.config()。
// ============================================================================
export interface GeminiRuntime {
  ai: GoogleGenAI | null;
  /** 仅表示「配置了非占位密钥」，不代表密钥已被上游验证。 */
  hasValidApiKey: boolean;
}

export function initGeminiRuntime(userAgent: string): GeminiRuntime {
  const apiKey = process.env.GEMINI_API_KEY || '';
  const hasValidApiKey = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
  const ai = hasValidApiKey
    ? new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': userAgent } },
      })
    : null;
  return { ai, hasValidApiKey };
}
