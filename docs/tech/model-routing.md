# 模型路由（Model Routing）

> 域：工程 · 代码入口：`src/data/modelRegistry.ts`、`src/types/modelRegistry.ts`、`server.ts` · 状态：已实现 · 最后更新：2026-11-12

## 1. 三层模型

| 层 | 实体 | 回答的问题 |
|---|---|---|
| 逻辑模型 | `RegisteredModelSpec` | 这是什么模型？能力边界是什么？ |
| 提供商 | `ModelProviderSpec` | 谁提供推理/渲染？协议与凭证是什么？ |
| 供应通道 | `ModelEndpointBinding` | 同一模型在某平台的上游 slug、优先级、配额、启停 |

## 2. 解析流程

```text
业务请求（模板/试验场/工单）
  → 选择逻辑模型 model_id
  → 读取 DefaultModelRoutingConfig / 手动指定 provider
  → 找到 enabled 的 ModelEndpointBinding
  → 按 priority（P1→P2→P3）过滤可用通道
  → 解析 provider.status === 'online'
  → 得到 upstream_model_slug + protocol + proxy_endpoint
  → 服务端代理调用
```

## 3. 调度策略

- `priority_failover`：P1 失败 → P2 → P3。
- `official_first`：官方直连优先，第三方兜底。
- `lowest_latency`：按实测延迟选通道。

## 4. 连通性探测

- `POST /api/ai/model-ping` 返回 `ModelConnectivityProbeResult`。
- 字段：`reachable`、`execution_mode`（`live_api` / `gateway_simulated`）、`latency_ms`、`server_env_key`、`message`。
- 无有效密钥时返回 `gateway_simulated`，不等于真实可用。

## 5. 约束与失败模式

- 密钥只在服务端；客户端只展示 `env_credential_key`。
- 同一模型可有多条通道；优先级数字越小越优先。
- 生产调用必须过滤 `enabled` 绑定与 `online` 提供商。
- 常见失败：无绑定、绑定禁用、provider 离线、上游 slug 错误、RPM 超限、密钥缺失。
- 当前缺持续健康检查、自动熔断、灰度与成本预算。

## 6. 验证方式

- 为每个逻辑模型至少配置一条官方/备份通道，跑 `model-ping`。
- 检查解析结果是否命中预期 `upstream_model_slug` 与优先级。
- 模拟 P1 失败，验证是否切到 P2。
- 检查 LLM 日志是否记录实际模型、通道与耗时。

## 7. 相关文档

- [模型管理](../domains/model-registry.md)
- [后端 API](./backend-api.md)
- [安全与隐私](./security-and-privacy.md)
