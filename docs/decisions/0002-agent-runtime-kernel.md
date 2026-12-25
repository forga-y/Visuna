# 0002 · 抽离业务无关的 Agent Runtime 内核与可插拔适配器

- 状态：已接受（2026-12-25）
- 决策人：产品与架构负责人（用户）；记录：AI 协作
- 关联：[`../tech/agent-runtime-architecture.md`](../tech/agent-runtime-architecture.md)、[`../tech/server-architecture.md`](../tech/server-architecture.md)

## 背景

在管理端与后端链路审查中，发现当前 AI 能力存在四项结构性问题：

1. **运行时强耦合**：`server/agent/runner.ts` 直接依赖本机 OpenCode HTTP 服务（`127.0.0.1:28894`）并泄漏其私有事件结构（`session.tool.success`、`metadata.toolCalls[].tool`）。无 OpenCode 环境时闭环中断，且无法切换至 Pi 或进程内循环。
2. **概念混用**：`PromptTemplate`、`Skill`、`Tool`、`Workflow` 与 `Agent` 边界模糊——`templates` 同时承担提示词、Schema、模型参数与工序绑定，而 `skills/` 目录缺少业务 Skill 资产。
3. **产物非一等公民**：Agent 执行态仅存内存 `Map`，前端靠反查 `llmLogs` 拼接产物；且审计摘要字段 `preview_url` 占位符曾被误当作真实图片路径消费。
4. **模板双源漂移**：管理端修改模板仅存浏览器状态，MCP / Agent 仍读取服务端工具硬编码指令，未能形成单一真相源。

项目需要一套**与 Visuna 摄影业务完全解耦**、其他 Agent 产品可直接复用的底层内核，并在当前无外部 daemon 的环境下也能诚实跑通完整闭环。

## 决定

采用 **「业务无关内核 `server/runtime/` + 可插拔 `AgentRuntime` SPI + 业务域薄装配层 `server/domains/visuna/`」** 三层架构：

1. **严格零业务依赖**：`server/runtime/` 禁止 `import` 任何摄影、样册、Visual DNA 或 Visuna 类型，可整体迁移为独立包 `packages/agent-core`。
2. **正交拆解 9 个概念**：LLM Adapter、Tool、MCP Bridge、Prompt Template、Skill（兼容 `SKILL.md` 渐进式披露）、Context Engine、Workflow Engine、Agent Loop 与 Runtime Adapter。
3. **统一 `AgentRuntime` SPI 与标准化 `AgentEvent`**：上层路由与前端只依赖统一事件协议（`run.started`、`skill.loaded`、`tool.called`、`tool.completed`、`artifact.created`、`approval.required`、`run.completed`、`run.failed`、`run.cancelled`），彻底隔离 OpenCode / Pi 私有事件。
4. **一等 `RunStore` 与 `ArtifactRecord`**：持久化每次运行的元信息、标准化事件流与结构化产物（原子写盘），前端不再反查 `llmLogs`。
5. **首批实现三个适配器**：
   - `MockRuntimeAdapter`（默认安全兜底）：进程内真实执行已注册工具、加载 Skill、产出 Artifact 与标准事件流，明确标注 `executionMode: 'simulated'`，确保无外部依赖时也能验证完整闭环。
   - `OpencodeRuntimeAdapter`：原封封装现有 OpenCode HTTP/SSE 逻辑 behind 同一 SPI。
   - `PiRuntimeAdapter`：预留标准 SPI 脚手架，未配置时如实报告不可用，不伪造能力。
6. **确定性与开放式分离**：四步「主题预研」定位为确定性 Workflow；按需唤起的「AI 探索」定位为受控 Agent Run，产物经人工核验后才进入会话校准。

## 后果

正面：

- 无 OpenCode / 无外网环境下也能跑通「启动 → 加载 Skill → 调 Tool → 产 Artifact → SSE 实时流 → 前端回水 → 取消/重跑」完整闭环。
- 切换 `AGENT_RUNTIME=mock | opencode | pi`（或后续 `in-process`）时，业务路由、MCP 工具与前端零改动。
- `server/runtime/` 可直接复用到其他垂直 Agent 产品。
- 彻底区分 `simulated` 与 `live` 执行模式，守住 `AGENTS.md`「不虚构能力」边界。

负面与待办：

- 新增一层抽象与 Run/Artifact 存储文件（`.runtime/agent-runs.json`），后续生产化需与 `.runtime/rd-persistence.json` 一并迁入 SQLite。
- `PromptTemplate` 与模型路由仍需在阶段 2 彻底下沉到服务端单一真相源，当前阶段先通过域装配层打通 Run/Skill/Tool 闭环。
- 真实生图适配器与 Pi SDK 协议绑定尚未落地，需按实际环境分阶段接入。

## 备选方案

| 方案 | 结论 | 原因 |
|---|---|---|
| 继续直接扩写 `server/agent/runner.ts` | 拒绝 | OpenCode 协议深度泄漏，切换 Pi 或本地调试成本高 |
| 引入重型外部 Agent 框架（如 LangGraph / CrewAI） | 拒绝 | 依赖重、侵入业务类型，且无法在轻量 Node/Vite 运行时零依赖复用 |
| 仅在前端 mock 假进度条与假 JSON | 拒绝 | 无法验证 Tool/Skill/Artifact/SSE 真实契约，且违背「不虚构能力」边界 |
| 一次性大爆炸重写全站与模型路由 | 拒绝 | 风险高；分阶段先跑通内核 + Bug 修复 + Mock/OpenCode 双适配器更稳妥 |
