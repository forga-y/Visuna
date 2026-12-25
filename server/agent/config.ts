// OpenCode 连接配置：不再硬编码 localhost 兜底，避免未配置时对外谎报 configured: true。

import fs from 'fs';
import path from 'path';
import os from 'os';

/** 仅当环境变量显式配置时才视为已指向外部 OpenCode 服务。 */
export const OPENCODE_BASE_URL = (process.env.OPENCODE_BASE_URL || '').trim().replace(/\/+$/, '');

/**
 * OpenCode 后台服务密码解析顺序：
 * 1. 环境变量 OPENCODE_SERVER_PASSWORD（显式覆盖）
 * 2. ~/.config/opencode/service.json 的 password 字段（本机 `opencode service start` 自动生成）
 */
function resolveOpencodePassword(): string {
  const fromEnv = process.env.OPENCODE_SERVER_PASSWORD || '';
  if (fromEnv) return fromEnv;
  try {
    const serviceFile = path.join(os.homedir(), '.config', 'opencode', 'service.json');
    const parsed = JSON.parse(fs.readFileSync(serviceFile, 'utf-8'));
    return typeof parsed?.password === 'string' ? parsed.password : '';
  } catch {
    return '';
  }
}

const OPENCODE_SERVER_PASSWORD = resolveOpencodePassword();

/** OpenCode serve 系列使用 HTTP Basic 认证（用户名固定 opencode）。 */
export function basicAuthHeader(): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (OPENCODE_SERVER_PASSWORD) {
    headers.Authorization =
      'Basic ' + Buffer.from(`opencode:${OPENCODE_SERVER_PASSWORD}`).toString('base64');
  }
  return headers;
}
