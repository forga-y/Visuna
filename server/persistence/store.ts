import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { PROJECT_ROOT } from '../paths';

// ============================================================================
// Persistent Runtime Store (.runtime/rd-persistence.json)
// 改进：
// 1. 使用 UUID 唯一临时文件 + 原子 rename 写盘，避免并发或崩溃产生半截 JSON。
// 2. 提供 mtimeMs 缓存读取辅助，减少无变更时的重复同步读盘与 JSON 解析。
// ============================================================================

const RUNTIME_DIR = path.join(PROJECT_ROOT, '.runtime');
export const STORE_FILE = path.join(RUNTIME_DIR, 'rd-persistence.json');

export interface PersistedRdStore {
  sessions: any[];
  llmLogs: any[];
}

export function emptyStore(): PersistedRdStore {
  return { sessions: [], llmLogs: [] };
}

let cachedMtimeMs = -1;
let cachedDiskStore: PersistedRdStore | null = null;

export function loadStore(): PersistedRdStore {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const stat = fs.statSync(STORE_FILE);
      if (cachedDiskStore && stat.mtimeMs === cachedMtimeMs) {
        return {
          sessions: [...cachedDiskStore.sessions],
          llmLogs: [...cachedDiskStore.llmLogs],
        };
      }
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      const loaded: PersistedRdStore = {
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        llmLogs: Array.isArray(parsed.llmLogs) ? parsed.llmLogs : [],
      };
      cachedMtimeMs = stat.mtimeMs;
      cachedDiskStore = loaded;
      return {
        sessions: [...loaded.sessions],
        llmLogs: [...loaded.llmLogs],
      };
    }
  } catch (err) {
    console.warn('Failed to load .runtime/rd-persistence.json, starting fresh:', err);
  }
  return emptyStore();
}

export function saveStore(store: PersistedRdStore): void {
  const tmpFile = path.join(
    RUNTIME_DIR,
    `.rd-persistence.${process.pid}.${crypto.randomUUID().slice(0, 8)}.tmp`
  );
  try {
    if (!fs.existsSync(RUNTIME_DIR)) {
      fs.mkdirSync(RUNTIME_DIR, { recursive: true });
    }
    fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tmpFile, STORE_FILE);
    // 写入后立刻刷新缓存 mtime，避免下次读取重复反序列化
    try {
      cachedMtimeMs = fs.statSync(STORE_FILE).mtimeMs;
      cachedDiskStore = {
        sessions: [...store.sessions],
        llmLogs: [...store.llmLogs],
      };
    } catch {
      cachedMtimeMs = -1;
      cachedDiskStore = null;
    }
  } catch (err) {
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // 忽略临时文件清理异常
    }
    console.warn('Failed to persist .runtime/rd-persistence.json:', err);
  }
}

/** 原地清空 store 并落盘；保证所有持有引用的调用方看到同一次清空。 */
export function resetStore(store: PersistedRdStore): void {
  store.sessions = [];
  store.llmLogs = [];
  saveStore(store);
}

/** 原地删除指定会话并落盘。 */
export function deleteSession(store: PersistedRdStore, id: string): void {
  store.sessions = store.sessions.filter((s) => s.id !== id);
  saveStore(store);
}

/** 按 id 合并更新（或新增）一个 R&D 会话并落盘；返回合并后的会话。 */
export function upsertSession(store: PersistedRdStore, session: any): any {
  if (!session || !session.id) return session;
  const idx = store.sessions.findIndex((s) => s.id === session.id);
  if (idx >= 0) {
    store.sessions[idx] = { ...store.sessions[idx], ...session };
  } else {
    store.sessions = [session, ...store.sessions];
  }
  saveStore(store);
  return store.sessions[idx >= 0 ? idx : 0];
}
