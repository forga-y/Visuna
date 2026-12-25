# 部署与运维（Deployment & Operations）

> 域：工程 · 代码入口：`server.ts`、`.env.example`、`package.json`、`vite.config.ts` · 状态：演示态 · 最后更新：2026-12-24

## 1. 环境变量

| 变量 | 用途 | 必填 |
|---|---|---|
| `PORT` | 服务监听端口 | 否（默认 `3005`） |
| `VITE_HMR_PORT` | 开发模式 Vite HMR WebSocket 端口（避免与其他本地 Vite 应用冲突） | 否（默认 `24679`） |
| `DISABLE_HMR` | 设为 `true` 关闭热更新与文件监听 | 否 |
| `GEMINI_API_KEY` | Gemini 视觉/文本调用 | 是（否则走 fallback） |
| `APP_URL` | 托管地址/回调 | 视部署 |
| `VERTEX_CLOUD_SERVICE_AUTH` | Vertex AI 托管 | 可选 |
| `OPENROUTER_SERVER_KEY` | OpenRouter 聚合 | 可选 |
| `FAL_CLOUD_SERVER_KEY` | FAL 算力云 | 可选 |
| `BFL_OFFICIAL_SERVER_KEY` | BFL 官方 | 可选 |
| `MJ_RELAY_SERVER_PROXY` | Midjourney relay | 可选 |
| `PRIVATE_VPC_SERVER_TOKEN` | 私有集群 | 可选 |

## 2. 构建与启动

```bash
npm install
npm run dev      # tsx server.ts，端口 3005（可用 PORT 覆盖）
npm run build    # vite build
npm start        # tsx server.ts，托管 dist/
```

- `server.ts` 同时提供 API 与生产静态服务。
- 开发模式 Vite 以 middleware 方式挂在 3005；HMR WebSocket 独立监听 24679（`VITE_HMR_PORT` 可覆盖，避开 Vite 默认 24678 与其他本地 Vite 应用冲突）。
- 生产构建产物在 `dist/`；静态影像在 `public/assets/images/`，构建时复制到 `dist/assets/images/`。
- AI Studio 环境会注入 `GEMINI_API_KEY` 与 `APP_URL`。

## 3. 持久化

- R&D 会话与 LLM 日志：`.runtime/rd-persistence.json`。
- 业务数据：浏览器 `localStorage`（角色、样册、订单、模板、模型等）。
- 无数据库、无对象存储、无 CDN；多实例部署会丢失一致性。

## 4. 运行检查

- `GET /api/health` 返回 `hasApiKey`；确认 `true`。
- 检查 `/api/rd/state`、`/api/rd/llm-logs` 可读。
- 确认 `.runtime` 目录可写、有备份。
- 检查静态资源 200、图片 fallback、控制台无报错。

## 5. 运维缺口

- 无 CI/CD、无容器化、无 IaC、无灰度/回滚脚本。
- 无监控/告警/日志聚合；异常只能靠用户反馈。
- 无备份/恢复演练；`.runtime` 单文件是单点。
- 无速率限制/预算上限；密钥泄露或被刷会直接产生费用。
- 无多租户隔离；生产需数据库、对象存储、队列与 CDN。

## 6. 上线建议

1. 先补数据库与对象存储，迁移 `localStorage` 数据。
2. 加 Redis/队列处理长任务、重试与幂等。
3. 加网关层：鉴权、限流、预算、审计、WAF。
4. 加可观测性：结构化日志、指标、追踪、告警。
5. 加备份与灾备：`.runtime`/数据库/对象存储定期快照。

## 7. 相关文档

- [总体架构](./architecture-overview.md)
- [后端 API](./backend-api.md)
- [安全与隐私](./security-and-privacy.md)
