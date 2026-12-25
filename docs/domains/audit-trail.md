# 审计流水（Audit Trail）

> 域：管理端 · 代码入口：`src/components/admin/AdminAuditView.tsx`、`src/components/admin/rd-lab/LlmInvocationLogTable.tsx` · 状态：演示态 · 最后更新：2026-12-24

## 1. 模块定位

记录「谁在什么时候对什么做了什么」以及「每次 AI 调用用了什么模型、多少 Token、耗时多少」。它是质量追溯、成本核算、合规与事故复盘的底座。

## 2. 目标用户与场景

- 工坊总监：追溯样册、角色、工单的关键操作。
- AI 工程师：排查模型调用失败、JSON 不命中、延迟异常。
- 合规/财务：核对商用交付、模型成本与操作责任。

## 3. 核心流程

1. 进入审计流水，按动作/对象/操作人筛选。
2. 查看操作详情、目标对象、时间与 admin 身份。
3. 切换到 LLM 调用日志，查看模型、通道、Token、耗时、请求/响应。
4. 定位问题 → 回到对应模块修复 → 新增审计记录。

## 4. 关键对象

| 对象 | 关键字段 | 说明 |
|---|---|---|
| `AuditLogItem` | `admin_name`、`action`、`target_type`、`target_id`、`details`、`created_at` | 业务操作日志 |
| `LlmInvocationRecord` | `model_name`、`provider`、`tokens`、`latency_ms`、`request/response` | 模型调用日志 |

## 5. 当前实现

- 业务审计覆盖创建/更新/发布/精修/交付等关键动作。
- LLM 日志记录模型、通道、Token、耗时、状态与请求/响应。
- 审计日志写入 `localStorage`；LLM 日志可通过 `/api/rd/state` 从服务端同步。
- R&D 会话与 LLM 日志持久化到 `.runtime/rd-persistence.json`。
- 2026-12-24：业务流水移动端改堆叠列表；大模型调用表默认收起载荷、每页 10 条分页，移动端表格容器内横向滚动。

## 6. 业务规则与边界

- 关键动作必须留痕：发布、下架、精修、交付、授权、模型/模板变更。
- 日志不得包含明文密钥、完整人脸原图或敏感个人信息。
- 日志应不可篡改；生产环境需服务端持久化与保留策略。
- 对外商用交付需能导出「操作 + 模型 + 授权」的完整证据链。

## 7. 已知问题与机会

- 客户端 `localStorage` 可被清空/篡改，不能作为合规审计。
- 缺筛选、搜索、导出、保留期限与归档策略。
- 缺告警：异常调用、Token 飙升、交付失败没有主动通知。
- 缺成本归集：无法按项目/客户/模型分摊。
- 可产品化为「交付证据包」：审计 + 授权 + 光学证书 + C2PA。

## 8. 相关文档

- [工单中心](./order-fulfillment.md)
- [模型管理](./model-registry.md)
- [安全与隐私](../tech/security-and-privacy.md)
