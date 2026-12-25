# 工程技术文档索引

> 面向研发、AI 工程、运维与安全。文档按「主题」组织，不按页面组织；文件名统一 `kebab-case`。
> 业务模块文档见 [`../domains/README.md`](../domains/README.md)。

## 核心文档

| 文档 | 主题 | 代码入口 | 状态 |
|---|---|---|---|
| [architecture-overview.md](./architecture-overview.md) | 总体架构与数据流 | `server.ts`、`src/App.tsx` | 已实现 |
| [frontend-architecture.md](./frontend-architecture.md) | 前端路由、状态与组件分层 | `src/` | 已实现 |
| [backend-api.md](./backend-api.md) | Express API 与代理契约 | `server/index.ts` | 已实现 |
| [server-architecture.md](./server-architecture.md) | 服务端分层、RD 工具注册表、MCP 与域装配 | `server/`、`server/mcp/server.ts`、`server/domains/visuna/` | 已实现 |
| [agent-runtime-architecture.md](./agent-runtime-architecture.md) | 业务无关 Agent Runtime 内核、SPI 与多适配器 | `server/runtime/`、`skills/domain/` | 已实现 |
| [ai-pipeline.md](./ai-pipeline.md) | 视觉解析、分镜、试拍与归档 | `server.ts`、`src/data/rdLab.ts` | 已实现 |
| [data-model.md](./data-model.md) | 领域实体、关系与存储 | `src/types/*`、`src/data/*` | 已实现 |
| [model-routing.md](./model-routing.md) | 逻辑模型 × 提供商 × 通道 | `src/data/modelRegistry.ts` | 已实现 |
| [prompt-template-architecture.md](./prompt-template-architecture.md) | 模板引擎、四槽位与反空泛 | `src/data/rdLab.ts` | 已实现 |
| [security-and-privacy.md](./security-and-privacy.md) | 密钥、人脸、隐私与合规 | 全局 | 部分实现 |
| [deployment-and-operations.md](./deployment-and-operations.md) | 环境变量、构建、运行与持久化 | `server.ts`、`.env.example` | 演示态 |
| [quality-and-testing.md](./quality-and-testing.md) | 类型检查、构建、AI 评测与手测 | 全局 | 待完善 |
| [agent-instruction-conventions.md](./agent-instruction-conventions.md) | AGENTS.md 与多工具加载约定 | `AGENTS.md`、`CLAUDE.md` | 已实现 |

## 文档约定

- 新增文档请复制 [`_template.md`](./_template.md)。
- 文件名：`kebab-case`，英文，主题明确，不使用中文文件名。
- 每篇开头写：域、代码入口、状态、最后更新。
- 状态统一为：`已实现` / `演示态` / `部分实现` / `规划中` / `待完善`。
- 变更必须同步 `docs/change-timeline.md`，单条 ≤300 字。
- 深度架构细节可单独成文，由本索引链接，不要重复贴代码。
