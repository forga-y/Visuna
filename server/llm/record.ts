import crypto from 'crypto';
import { formatNowTimestamp } from '../lib/time';

// ============================================================================
// LLM 调用审计记录：高熵唯一 ID、ISO 排序时间戳与 appender 工厂。
// 同时写入 created_at（可读展示）与 created_at_iso（严格 ISO-8601 排序键），
// 消除跨时区/格式差异引起的 localeCompare 排序错乱。
// ============================================================================

export interface LlmInvocationRecord {
  id: string;
  trace_code: string;
  session_id: string | null;
  module: string;
  task_type: string;
  task_label: string;
  provider: string;
  model_name: string;
  execution_mode: 'live_api' | 'structured_fallback' | 'gateway_simulated';
  status: 'success' | 'error';
  latency_ms: number;
  token_usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
    /** true 表示按字符数估算而非上游实测；审计数据不得无来源。 */
    estimated?: boolean;
  };
  request_payload: Record<string, any>;
  response_payload: Record<string, any>;
  operator_name: string;
  created_at: string;
  created_at_iso: string;
}

/** 工具层构造审计记录时不需要手填时间字段，统一由 appender 打戳。 */
export type LlmInvocationRecordInput = Omit<LlmInvocationRecord, 'created_at' | 'created_at_iso'>;

/** 使用加密随机十六进制生成高熵追踪码（同日 16^6 ≈ 1677 万种空间，避免 3 位数字碰撞）。 */
export function newTraceCode(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `LLM-${datePart}-${randPart}`;
}

/** 使用 UUID 生成日志唯一 ID，避免同毫秒并发碰撞。 */
export function newLogId(): string {
  return `llm_req_${crypto.randomUUID()}`;
}

/**
 * 生成 LLM 审计 appender：统一补齐 created_at / created_at_iso 并截断保留条数。
 */
export function createLlmLogAppender(options: {
  readLogs: () => any[];
  writeLogs: (logs: any[]) => void;
  maxEntries?: number;
}): (record: LlmInvocationRecordInput) => LlmInvocationRecord {
  const maxEntries = options.maxEntries ?? 200;
  return (record) => {
    const withTimestamp: LlmInvocationRecord = {
      ...record,
      created_at: formatNowTimestamp(),
      created_at_iso: new Date().toISOString(),
    };
    options.writeLogs([withTimestamp, ...options.readLogs()].slice(0, maxEntries));
    return withTimestamp;
  };
}
