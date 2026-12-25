# 试验场（Sandbox Testbed）

> 域：管理端 · 代码入口：`src/components/admin/AdminSandboxTestbed.tsx` · 状态：已实现 · 最后更新：2026-12-24

## 1. 模块定位

独立于业务单据的通用多模态调试环境：验证系统指令、输入/输出 Schema、模型与供应商通道，透视完整请求入参、耗时、Token 与 JSON 命中情况。

## 2. 目标用户与场景

- AI 工程师：调试新模板、新模型、新通道。
- 摄影总监：验证导演指令是否产出可执行的光学方案。
- QA：复现线上问题，对比不同模型/通道的输出差异。

## 3. 核心流程

1. 从模板/模型管理带入草稿，或新建空白试验。
2. 选择输入模态：图片上传/拖拽/`Ctrl+V`/外链，或纯文本。
3. 选择逻辑模型 + 供应通道（或按全局策略自动路由）。
4. 执行，查看原始请求、响应、耗时、Token、JSON 校验结果。
5. 满意后回写模板或另存为测试用例。

## 4. 关键对象

| 对象 | 关键字段 | 说明 |
|---|---|---|
| `SandboxHandoffPayload` | `templateKey`、`systemInstructions`、`outputSchema`、`model` | 模板带入 |
| `ModelConnectivityProbeResult` | `reachable`、`latency_ms`、`execution_mode` | 连通性探测 |
| `LlmInvocationRecord` | `model_name`、`tokens`、`latency_ms`、`request/response` | 调用留痕 |

## 5. 当前实现

- 图片精选、拖拽上传、剪贴板粘贴、外链载入、纯文本切换。
- 两级选择：逻辑模型 + 供应通道；显示上游 `upstream_model_slug`。
- 展示完整请求入参、响应、耗时、Token 明细与 JSON 字段命中。
- 与模板管理、模型管理双向 handoff。
- 2026-12-24：移动端新增「输入样本与指令 / 运行结果与入参」面板切换，执行成功后自动切至结果；样本预览缩至 112px。

## 6. 业务规则与边界

- 试验场不耦合任何业务单据/工序，不直接写生产数据。
- 所有调用走服务端代理，客户端零密钥。
- 生产模板变更前必须先在试验场验证。
- 试验结果如需沉淀，必须显式保存为测试用例或回写模板。

## 7. 已知问题与机会

- 缺评测集：只能单次手测，无法批量回归。
- 缺并排对比：不同模型/通道的 diff 不够直观。
- 缺成本护栏：没有单次预算上限、并发限制与滥用保护。
- 缺结果版本：同一试验的多次运行没有历史对比。
- 可产品化为「Prompt/模型评测平台」，对外开放给创作者/品牌。

## 8. 相关文档

- [模板管理](./prompt-template-management.md)
- [模型管理](./model-registry.md)
- [AI 流水线](../tech/ai-pipeline.md)
