# 后端 API（Backend API）

> 域：工程 · 代码入口：`server/index.ts` · 状态：已实现 · 最后更新：2026-11-13

## 1. 运行方式

- Express 4，默认端口 `3005`（可用 `PORT` 覆盖），JSON body 限制 `25mb`（支持 Base64 参考图）。
- 开发：`npm run dev`（`tsx server/index.ts`）；生产：`npm run build` 后由 `server/index.ts` 托管 `dist/`。
- 环境变量：`GEMINI_API_KEY`；可选 `VERTEX_CLOUD_SERVICE_AUTH`、`OPENROUTER_SERVER_KEY`、`FAL_CLOUD_SERVER_KEY`、`BFL_OFFICIAL_SERVER_KEY`、`MJ_RELAY_SERVER_PROXY`、`PRIVATE_VPC_SERVER_TOKEN`。

## 2. 接口清单

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/api/health` | 健康检查，返回 `hasApiKey` |
| GET | `/api/rd/state` | 读取 R&D 会话与 LLM 日志 |
| GET | `/api/rd/llm-logs` | 读取 LLM 调用日志 |
| POST | `/api/rd/sessions` | 保存/更新 R&D 会话 |
| POST | `/api/rd/reset` | 重置 R&D 持久化 |
| POST | `/api/rd/extract-dna` | 参考图 → Visual DNA + 三机位 |
| POST | `/api/rd/derive-shots` | 基于 Visual DNA 重新推演三机位 |
| POST | `/api/rd/trial-shoot` | 试拍光学验证 |
| POST | `/api/ai/template-run` | 结构化模板执行（兼容 `/api/ai/skill-run`） |
| POST | `/api/ai/model-ping` | 模型/通道连通性探测 |

> RD 三端点自 2026-11-13 起为薄转发层，核心实现在 `server/tools/`（见 [server-architecture.md](./server-architecture.md)）；同一实现经 stdio MCP（`server/mcp/server.ts`）暴露给外部 Agent。

## 3. 请求与响应约定

- 统一返回 `{ success, source, ... }`；错误返回 `{ error }` 与 4xx/5xx。
- AI 结果走 `sanitizeObjectBuzzwords`，返回 `purgedBuzzwords`。
- 每次调用生成 `LlmInvocationRecord`（模型、通道、Token、耗时、请求/响应），落 `.runtime`。
- 无有效 `GEMINI_API_KEY` 或调用失败时，走结构化 fallback（`structured_fallback` / `simulated-engine`），保证演示可用。

## 4. 关键约束

- 密钥只在服务端；客户端只拿模型/提供商标识。
- 图像输入支持 Data URL、站内资源与远程 URL；远程 URL 需防 SSRF。
- 模板执行必须校验 `templateKey`、输出 Schema 与模型白名单。
- 生产需补：鉴权、限流、预算上限、超时、重试、幂等、审计不可篡改。

## 5. 失败模式

- 无 API Key：返回 fallback，不报错；UI 需明确标注「模拟」。
- 上游超时/限流：当前直接 fallback 或报错，缺自动重试与熔断。
- JSON 不合法：尝试解析失败后返回原始文本，调用方需容错。
- 大图 Base64：25mb 限制可能触发 413；需前端压缩与分片策略。

## 6. 相关文档

- [AI 流水线](./ai-pipeline.md)
- [模型路由](./model-routing.md)
- [安全与隐私](./security-and-privacy.md)
