# 模型管理（Model Registry）

> 域：管理端 · 代码入口：`src/components/admin/AdminModelManagement.tsx`、`src/data/modelRegistry.ts` · 状态：已实现 · 最后更新：2026-12-25

## 1. 模块定位

把「模型本体」与「算力提供商」解耦：逻辑模型定义能力边界，提供商定义谁提供服务，供应通道绑定定义同一个模型在不同平台的上游 slug、优先级、配额与启停。

## 2. 目标用户与场景

- AI 平台工程师：接入新模型、新供应商、新通道。
- 运维：设置主备优先级、RPM 配额与故障转移。
- 成本/采购：对比官方直连、云托管、第三方聚合与私有集群。

## 3. 核心流程

1. 注册逻辑模型（厂商、模态、上下文、输入/输出格式、能力）。
2. 注册提供商（协议、代理端点、环境变量凭证、区域、健康状态）。
3. 创建绑定（模型 × 提供商 × 上游 slug × 优先级 × RPM）。
4. 配置默认路由（视觉/文本/生图/兜底）与调度策略。
5. 连通性探测，确认通道可用。

## 4. 关键对象

| 对象 | 关键字段 | 说明 |
|---|---|---|
| `RegisteredModelSpec` | `model_id`、`vendor_family`、`modality`、`capabilities` | 逻辑模型 |
| `ModelProviderSpec` | `vendor`、`category`、`protocol`、`env_credential_key` | 提供商 |
| `ModelEndpointBinding` | `model_id`、`provider_id`、`upstream_model_slug`、`priority`、`rpm_limit` | 供应通道 |
| `DefaultModelRoutingConfig` | `default_*_model_id`、`dispatch_strategy` | 默认路由 |

## 5. 当前实现

- 三类实体完整建模，支持 N:M 绑定、P1/P2/P3 优先级、RPM、计费备注与启停。
- 支持官方直连、云托管、第三方聚合、第三方算力云、私有 VPC。
- 提供模型连通性探测与通道解析 `resolveActiveChannelForModel`。
- 服务端代理统一走 `/api/ai/*`，客户端不持有密钥。
- 2026-12-24：页头动作区允许换行，模型/提供商目录移动端限高 300px，重置入口在移动端收起。
- 2026-12-25：页面按 Aperture 工作台重构：页头三 Tab 改用共享 `SegmentedControl`；模型库/提供商在 `xl` 以上改 `320px` 目录 + 工作台双栏，以下堆叠且目录限高 `300px`；目录采用朱砂选中条；供应通道压缩为两行（优先级/提供商/动作 + 上游 Slug/配额备注），动作改图标按钮并保留完整 `aria-label`；高级参数、端点与备注改原生 `<details>`；默认路由与容灾链路统一分组；补齐搜索与表单字段 `aria-label`。

## 6. 业务规则与边界

- 密钥只存服务端环境变量；客户端只展示 `env_credential_key` 标识。
- 同一模型可有多条通道；优先级数字越小越优先。
- 生产调用必须选择 `enabled` 的绑定与 `online` 的提供商。
- 路由策略需明确：优先级故障转移、官方优先、最低延迟。

## 7. 已知问题与机会

- 缺真实成本模型：token/张数单价、预算告警、部门分摊。
- 缺健康检查历史与自动熔断：探测是一次性的，没有持续监控。
- 缺灰度/AB 测试：无法按流量比例切换通道。
- 缺权限：谁能改生产路由、谁能看密钥标识，未做 RBAC。
- 缺供应商合规信息：数据驻留、训练使用、DPA 等未结构化。

## 8. 相关文档

- [试验场](./sandbox-testbed.md)
- [模板管理](./prompt-template-management.md)
- [模型路由](../tech/model-routing.md)
