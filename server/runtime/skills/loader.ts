/**
 * SkillRegistry — 兼容开放 SKILL.md 标准的渐进式技能加载器。
 *
 * 安全与健壮性保障：
 * 1. 使用 fs.realpathSync 做真实路径约束，防止通过符号链接逃逸读取目录外文件。
 * 2. Frontmatter 解析器支持单行/引号含冒号/内联数组 `[a, b]`/多行 YAML 列表 `- item` 及 `|`/`>` 折行文本。
 * 3. 对技能名称执行合法字符校验，重复注册时给出告警而非静默吞掉。
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { SkillManifest, SkillRegistry, SkillSummary } from '../contracts/skill';

const SKILL_NAME_RE = /^[a-zA-Z0-9._-]{2,64}$/;

/** 剥离成对的首尾引号（不误伤字符串内部含有的冒号或空格）。 */
function unquote(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseFrontmatter(raw: string): {
  meta: Record<string, string | string[]>;
  body: string;
} {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { meta: {}, body: raw.trim() };
  }
  const lines = match[1].split(/\r?\n/);
  const body = match[2].trim();
  const meta: Record<string, string | string[]> = {};

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      i += 1;
      continue;
    }

    const colonIdx = trimmed.indexOf(':');
    if (colonIdx <= 0) {
      i += 1;
      continue;
    }

    const key = trimmed.slice(0, colonIdx).trim();
    const rawVal = trimmed.slice(colonIdx + 1).trim();

    // 情况 1：YAML 块标量（| 保留换行，> 折叠为空格）
    if (rawVal === '|' || rawVal === '>') {
      const blockLines: string[] = [];
      i += 1;
      while (i < lines.length && (/^\s+/.test(lines[i]) || lines[i].trim() === '')) {
        blockLines.push(lines[i].trim());
        i += 1;
      }
      meta[key] = blockLines.filter(Boolean).join(rawVal === '|' ? '\n' : ' ').trim();
      continue;
    }

    // 情况 2：空值后面紧跟多行 `- item` 列表
    if (rawVal === '') {
      const items: string[] = [];
      let j = i + 1;
      while (j < lines.length) {
        const nextTrimmed = lines[j].trim();
        if (!nextTrimmed) {
          j += 1;
          continue;
        }
        if (nextTrimmed.startsWith('- ')) {
          items.push(unquote(nextTrimmed.slice(2)));
          j += 1;
        } else {
          break;
        }
      }
      meta[key] = items.length > 0 ? items : '';
      i = j;
      continue;
    }

    // 情况 3：单行内联数组 `[a, b]`
    if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
      meta[key] = rawVal
        .slice(1, -1)
        .split(',')
        .map((s) => unquote(s))
        .filter(Boolean);
    } else {
      // 情况 4：普通字符串或带冒号的引号字符串
      meta[key] = unquote(rawVal);
    }
    i += 1;
  }

  return { meta, body };
}

function asArray(val: string | string[] | undefined): string[] {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  return val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function asString(val: string | string[] | undefined): string {
  if (!val) return '';
  return Array.isArray(val) ? val.join(' ') : val;
}

export function createSkillRegistry(): SkillRegistry {
  const skills = new Map<string, SkillManifest>();

  const registerInternal = (skill: SkillManifest) => {
    if (!skill.name || !SKILL_NAME_RE.test(skill.name)) {
      throw new Error(`非法技能名称: "${skill.name}"`);
    }
    if (skills.has(skill.name)) {
      console.warn(`[runtime/skills] 技能 "${skill.name}" 重复加载，已使用 ${skill.sourcePath} 覆盖`);
    }
    skills.set(skill.name, skill);
  };

  return {
    register: registerInternal,

    loadFromDirectory(rootDir) {
      const resolvedRoot = path.resolve(rootDir);
      if (!fs.existsSync(resolvedRoot) || !fs.statSync(resolvedRoot).isDirectory()) {
        return [];
      }
      // 使用真实路径基准，防御符号链接越界读取目录外敏感文件
      const realRoot = fs.realpathSync(resolvedRoot);

      const loaded: SkillManifest[] = [];
      const entries = fs.readdirSync(realRoot, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;

        let realSkillDir: string;
        try {
          realSkillDir = fs.realpathSync(path.join(realRoot, entry.name));
        } catch {
          continue;
        }
        if (!realSkillDir.startsWith(realRoot + path.sep)) continue;

        const skillFileCandidate = path.join(realSkillDir, 'SKILL.md');
        if (!fs.existsSync(skillFileCandidate)) continue;

        let realSkillFile: string;
        try {
          realSkillFile = fs.realpathSync(skillFileCandidate);
        } catch {
          continue;
        }
        if (!realSkillFile.startsWith(realRoot + path.sep)) continue;
        if (!fs.statSync(realSkillFile).isFile()) continue;

        const raw = fs.readFileSync(realSkillFile, 'utf-8');
        const contentHash = crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);
        const { meta, body } = parseFrontmatter(raw);
        const name = asString(meta.name) || entry.name;
        if (!SKILL_NAME_RE.test(name)) {
          console.warn(`[runtime/skills] 跳过非法技能名 "${name}" (${realSkillFile})`);
          continue;
        }

        const manifest: SkillManifest = {
          name,
          description: asString(meta.description) || `${name} skill playbook`,
          tags: asArray(meta.tags),
          recommendedTools: asArray(meta.tools),
          sourcePath: path.relative(realRoot, realSkillFile).replace(/\\/g, '/'),
          contentHash,
          body,
          meta,
        };
        registerInternal(manifest);
        loaded.push(manifest);
      }

      return loaded;
    },

    get(name) {
      return skills.get(name);
    },

    listSummaries() {
      const out: SkillSummary[] = [];
      for (const s of skills.values()) {
        out.push({
          name: s.name,
          description: s.description,
          tags: [...s.tags],
          recommendedTools: [...s.recommendedTools],
          sourcePath: s.sourcePath,
          ...(s.contentHash ? { contentHash: s.contentHash } : {}),
        });
      }
      return out;
    },

    match(query, limit = 3) {
      const q = query.trim().toLowerCase();
      if (!q) return this.listSummaries().slice(0, limit);

      const scored = this.listSummaries().map((summary) => {
        const hay = `${summary.name} ${summary.description} ${summary.tags.join(' ')}`.toLowerCase();
        let score = 0;
        for (const token of q.split(/[\s,，。·/]+/).filter(Boolean)) {
          if (hay.includes(token)) score += 1;
        }
        return { summary, score };
      });

      return scored
        .filter((s) => s.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((s) => s.summary);
    },
  };
}
