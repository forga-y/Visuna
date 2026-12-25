# Agent 链路速查卡

> 目的：30 秒回忆 Agent 探索链路的关键点与术语。细节见 `tech/server-architecture.md`。

## 角色

- **遥控器**：`scripts/agent_run.py`，发 HTTP 即退出，非 Agent。
- **编排者**：Visuna 服务端（`server/agent/runner.ts`），建会话、发提示词、轮询结果。
- **Agent 运行时**：OpenCode 进程（常驻）；每次探索 = 其中一个会话（`ses_xxx`）。
- **工具底座**：`server/tools/`，HTTP 与 MCP 共用；MCP = 对外工具菜单（stdio 协议）。

## 进度获取

- 现状：4 秒 HTTP 轮询 `GET /session/{id}/message`，见到 `idle` + JSON 即完成。
- 已验证可升级：OpenCode SSE `GET /api/event`，粒度至字符级（`session.tool.called` 等）。
- Web 实时：前端轮询（现状可做）→ SSE 端点转发（升级）→ WebSocket（仅双向才用）。

## 三条铁律（踩坑沉淀）

1. 会话创建必须带 `location.directory` 锚定项目，否则加载不到项目 MCP。
2. 提示词/请求体必须显式 UTF-8，中文否则变 `?`。
3. spawn CLI 会挂起（上游 #17516），一律走 OpenCode HTTP API。

## 状态语义

- `status`：running / done / error（内存态，重启即失）。
- `review_source: structured_fallback` = 未真实审校，须人工核对，禁止当已验证。
