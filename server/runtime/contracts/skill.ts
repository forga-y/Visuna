/**
 * Domain-agnostic Skill contract (compatible with open SKILL.md format).
 *
 * Unlike a single Prompt Template, a Skill is a reusable methodology playbook
 * loaded progressively into Context:
 *  - Summary (name + description) stays indexed in lightweight context.
 *  - Full markdown instructions load ONLY when explicitly matched/activated.
 */

export interface SkillSummary {
  name: string;
  description: string;
  tags: string[];
  recommendedTools: string[];
  sourcePath: string;
  /** SHA-256 前 16 位指纹，用于追踪本次运行加载的 SKILL.md 精确版本。 */
  contentHash?: string;
}

export interface SkillManifest extends SkillSummary {
  /** Full markdown playbook body (excluding YAML frontmatter). */
  body: string;
  /** Raw frontmatter key-value pairs for extensibility. */
  meta: Record<string, string | string[]>;
}

export interface SkillRegistry {
  register(skill: SkillManifest): void;
  loadFromDirectory(rootDir: string): SkillManifest[];
  get(name: string): SkillManifest | undefined;
  listSummaries(): SkillSummary[];
  match(query: string, limit?: number): SkillSummary[];
}
