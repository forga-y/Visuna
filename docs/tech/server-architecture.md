# 服务端架构与 Agent 工具层（Server Architecture & Agent Tooling）

> 域：工程 · 代码入口：`server/runtime/`、`server/domains/visuna/`、`server/mcp/server.ts` · 状态：Phase 1 已落地（`MockRuntimeAdapter` 闭环可运行，`OpenCode` 适配器待连接外部服务，`Pi` 为 SPI 脚手架） · 最后更新：2026-12-25

## 1. 目标与范围

覆盖服务端目录分层、RD-Lab 工具注册表与 MCP 对外暴露；不覆盖 HTTP 端点契约细节（见 `backend-api.md`）与 AI 提示词体系（见 `ai-pipeline.md`）。

## 2. 架构/流程

```text
src/（React 前端）
   │ HTTP /api/rd/*
   ▼
server/index.ts（Express + Vite 托管，端点瘦身为转发）
   │
   ├── server/tools/（领域工具注册表，唯一实现）
   │     ├─ extract-dna.ts   参考图 → Visual DNA + 三机位
   │     ├─ derive-shots.ts  校准 DNA → 三机位重推演
   │     ├─ trial-shoot.ts   试拍光学审校
   │     └─ fallbacks.ts     结构化降级构造器
   │
   ├── server/mcp/server.ts（stdio MCP Server：暴露给 Pi/OpenCode 等外部 Agent）
   │
   ├── server/agent/runner.ts（编排：经 OpenCode HTTP API 建会话+发 prompt，轮询 idle 后提取推荐 JSON）
   │
   └── server/lib|schemas|persistence|llm（清洗器 / 图像解析 / Schema / 持久化 / 日志）
```

同一份工具实现被 HTTP 层与 MCP 层共用；新增能力先写工具，再接端点与 MCP。

## 3. 关键接口/数据结构

| 接口/对象 | 关键字段 | 说明 |
|---|---|---|
| `createRdToolRegistry(deps)` | `extract_dna` / `derive_shots` / `trial_shoot` | 工具注册表；`deps` 注入密钥可用性、日志落盘与 Gemini 调用 |
| `ToolResult<T>` | `source` / `data` / `purgedBuzzwords` / `llmRecord` | 统一工具返回：来源、数据、清洗词、审计记录 |
| MCP 工具 | `rd_extract_dna` / `rd_derive_shots` / `rd_trial_shoot` | snake_case 入参，内部映射 camelCase |
| `PersistedRdStore` | `sessions` / `llmLogs` | `.runtime/rd-persistence.json`，MCP 进程独立实例 |
| `startAgentRun(input)` | `AgentRunState`（`status`/`opencode_session_id`/`final_json`/`error`） | 异步启动一次自主探索；状态存内存，工具产物由 MCP 落盘 |
| `POST /api/rd/agent/run` | `sessionId`/`title`/`model` | Web 发起探索；`GET /api/rd/agent/status/:id` 查进度与结果 |

## 4. 约束与失败模式

- 密钥只在服务进程环境变量；MCP 客户端仅能调用登记工具，不能读取配置。
- 图像输入只接受 Data URL 与站内路径，远程 URL 不发起网络请求（防 SSRF）。
- MCP 与主服务同时写 `.runtime` 文件，最后写者胜出；并发写入未加锁，生产前需迁移 SQLite/队列。
- `operatorName='mcp-agent'` 标记 Agent 发起的调用，审计可区分人与 Agent。
- **OpenCode 编排三条铁律**（实测踩坑沉淀）：① 不用 spawn CLI（上游 #17516 工具调用后可能无限挂起），走官方 HTTP API（Basic 认证，密码在 `~/.config/opencode/service.json`）；② 建会话必须传 `location.directory` 锚定 Visuna 项目，否则落在 home 目录、加载不到项目 `opencode.json` 里的 MCP；③ 调 OpenCode 的请求体必须显式 UTF-8，否则中文降级为 `?`。
- Agent 运行状态存内存，服务重启即丢（会话与审计在 OpenCode 侧与 `.runtime` 仍可查）。
- 角色/风格新增仍受 AGENTS.md 边界约束：Agent 只做探索提案，上架必须人工确认。

## 5. 验证方式

- `npm run lint`、`npm run build`。
- HTTP 冒烟：`/api/health`、`/api/rd/state`、三个 RD 端点 fallback 模式。
- MCP 冒烟：stdio 写入 `initialize` + `tools/list` + `tools/call` JSON-RPC，应返回 3 个工具与结构化结果；日志 `operator=mcp-agent`。
- Agent 闭环：`POST /api/rd/agent/run`（UTF-8 body）→ 轮询 `GET /api/rd/agent/status/:sessionId` 至 `done`，应见 `.runtime` 新增 `session_id` 同名的 LLM 日志与 `final_json.recommended_title`。

## 6. 相关文档

- [Agent 运行时内核架构](./agent-runtime-architecture.md)
- [ADR 0002：业务无关 Agent 运行时内核](../decisions/0002-agent-runtime-kernel.md)
- [后端 API](./backend-api.md)
- [AI 流水线](./ai-pipeline.md)
- [安全与隐私](./security-and-privacy.md)
