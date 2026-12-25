# Scripts

| 文件 | 用途 | 运行方式 |
|---|---|---|
| `check-skill.mjs` | Skill 维护自检：校验 `SKILL.md` 元数据与字数预算、Markdown 链接与代码块、`guides/` 与 `patterns/` 两级索引覆盖率、模式编号唯一性与五段提示词卡结构（含单句自包含复现提示词、无站点 URL）、`templates/`、`evals` 基本结构，以及业务/技术词泄漏 | 在本 Skill 目录运行 `node scripts/check-skill.mjs`（可加 `--json`） |
