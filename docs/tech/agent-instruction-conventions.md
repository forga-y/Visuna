# AI 代理指令加载约定

> 域：工程 · 代码入口：`AGENTS.md`、`CLAUDE.md` · 状态：已实现 · 最后更新：2026-11-12

## 心智模型

平台 System Prompt 控制安全与行为，项目不可改；根目录 `AGENTS.md` 是项目 Instructions，主流工具自动加载；当前对话是任务 Prompt，优先级最高；`SKILL.md` 是按需加载的技能，不是项目规则。

## 标准

- 根目录大写 `AGENTS.md`，纯 Markdown，无 YAML frontmatter。
- 自动加载，无需每次 `@`；嵌套时离被改文件最近者优先。
- 根文件保持短小（约 20–30 行），长规则放 `docs/` 并链接。
- `agent.md` 小写不合规；Windows 不敏感，Git/Linux/CI 区分大小写。

## 工具支持

- Codex、Cursor、Copilot、Jules、Aider、Zed、Windsurf、opencode 直接读 `AGENTS.md`。
- Claude Code 读 `CLAUDE.md`，用首行 `@AGENTS.md` 桥接。
- Gemini CLI 默认读 `GEMINI.md`，在 `.gemini/settings.json` 设 `context.fileName: "AGENTS.md"`。
- Cursor 的 `.cursorrules` 已遗留，路径级规则用 `.cursor/rules/*.mdc`。
- Copilot 也可用 `.github/copilot-instructions.md`。

## `@` 的用途

根上下文自动加载后不必每次 `@AGENTS.md`。`@` 仅用于显式引入额外文件、长文档、子任务/子代理，或工具不支持自动加载时。`CLAUDE.md` 中的 `@AGENTS.md` 是文件导入，不是聊天手动 @。

## 本仓库

`AGENTS.md` 短入口、`CLAUDE.md` 桥接、`docs/agent-handbook.md` 详细规范、`docs/change-timeline.md` 变更留痕。排查加载失败：文件名/大小写、根目录、工具版本、嵌套覆盖、工具设置。
