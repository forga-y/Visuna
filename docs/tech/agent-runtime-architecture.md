# 业务无关 Agent Runtime 内核架构

> 域：工程 · 代码入口：`server/runtime/`、`server/domains/visuna/`、`skills/domain/` · 状态：已实现（Phase 1：内核 + Mock/OpenCode/Pi 适配器；Phase 2：In-Process LLM 循环与服务端模板真相源待推进） · 最后更新：2026-12-25

## 1. 目标与核心原则

将 **「通用 Agent 底层机制」** 与 **「Visuna 摄影业务」** 彻底隔离，使得：

1. `server/runtime/` 内 **零 Visuna / 摄影 / Visual DNA 导入**，任何其他 Agent 产品都可以直接复制或抽包复用（`packages/agent-core`）。
2. 切换底层 Agent 运行时（`mock` / `opencode` / `pi` / 未来的 `in-process`）时，上层 HTTP 路由、MCP 与前端弹层 **零业务代码改动**。
3. 在无外部 daemon 环境下，由 `MockRuntimeAdapter` 驱动真实工具与标准化事件流形成**诚实标注 `simulated` 的可验证闭环**，绝不伪造真实模型能力。

## 2. 九层正交概念模型

```text
┌──────────────────────────────────────────────────────────┐
│                 Business Domain Layer                     │
│  server/domains/visuna/  ·  skills/domain/  ·  UI 视图    │
├──────────────────────────────────────────────────────────┤
│  Workflow Engine (确定性状态机)  │  Agent Runtime SPI     │
│  server/runtime/workflow/       │  mock | opencode | pi   │
├──────────────────────────────────────────────────────────┤
│  Context Engine (分层拼装/隔离)  │  Run & Artifact Store  │
│  server/runtime/context/        │  server/runtime/store/  │
├──────────────────────────────────────────────────────────┤
│  Tool Registry (纯原子能力)      │  Skill Registry        │
│  server/runtime/tools/          │  SKILL.md 渐进式披露    │
├──────────────────────────────────────────────────────────┤
│  MCP Bridge (薄协议传输壳)       │  LLM Provider Adapter  │
│  server/mcp/server.ts           │  contracts/llm.ts       │
└──────────────────────────────────────────────────────────┘
```

| 概念 | 职责定位 | 严禁混入 |
|---|---|---|
| **Prompt Template** | 纯变量化文本 + 可选 `outputSchema` + 版本 | 不绑具体模型路由，不管流程控制 |
| **Tool** | 强类型原子能力函数，带输入校验、权限标签、超时 | 不写多步编排逻辑，不直接碰 UI 状态 |
| **Skill** | 开放标准 `SKILL.md` 方法论包，按需渐进式加载进 Context | 不等同于单个 API Prompt，不硬编码凭证 |
| **Context Engine** | 组装系统护栏、已激活 Skill、工作内存、非信任输入隔离区 | 不混杂具体业务文案拼接 |
| **Workflow** | 确定性步骤流（支持检查点、人工审批、跳过与重试） | 不用于需要自主反复试错的开放探索 |
| **Agent Loop** | 受预算（`maxSteps`/`timeoutMs`/`toolAllowlist`）约束的自主循环 | 不绕过人工门禁直接执行高风险上线 |
| **Runtime Adapter** | 实现统一 `AgentRuntime` SPI 的可插拔驱动引擎 | 不向上层暴露私有事件名或私有会话字段 |
| **MCP Bridge** | 将 `ToolRegistry` 暴露为 `stdio` / HTTP 协议服务 | 不在 MCP 壳内复制业务实现 |
| **LLM Adapter** | 屏蔽不同厂商 API 与主备路由 | 不在业务层直接硬编码模型名 |

## 3. 目录结构

```text
server/runtime/
├── contracts/
│   ├── events.ts        # 标准化 AgentEvent 联合类型与 SSE 编解码辅助
│   ├── runtime.ts       # AgentRuntime SPI、RuntimeDescriptor、RunRequest
│   ├── tool.ts          # ToolDefinition、ToolContext、ToolRegistry 接口
│   ├── skill.ts         # SkillManifest、SkillSummary、SkillRegistry 接口
│   ├── artifact.ts      # RunRecord、ArtifactRecord、ApprovalGate
│   └── llm.ts           # LlmProviderAdapter 统一抽象接口
├── context/
│   └── builder.ts       # 分层上下文构造器（含非信任输入隔离与字符预算截断）
├── tools/
│   └── registry.ts      # 通用内存 ToolRegistry 实现（含白名单校验）
├── skills/
│   └── loader.ts        # SKILL.md 解析器与渐进式披露注册表
├── workflow/
│   └── engine.ts        # 轻量确定性 Workflow 执行器（支持人工审批暂停）
├── store/
│   └── run-store.ts     # Run / Event / Artifact 持久化存储（原子写盘 + TTL）
├── adapters/
│   ├── mock/            # 进程内模拟闭环运行时（真实调用注册 Tool + 产出 Artifact）
│   ├── opencode/        # 封装本机 OpenCode HTTP API + SSE 事件翻译
│   └── pi/              # Pi Runtime SPI 预留适配器
├── factory.ts           # RuntimeManager：管理多适配器注册、默认选择与热切换
└── index.ts             # 对外统一导出入口
```

## 4. 标准化事件协议（Canonical `AgentEvent`）

所有适配器必须将自身事件翻译为统一联合类型，前端与 SSE 通道永不耦合特定运行时：

- `run.started`：运行已创建并启动（含 `runtimeId`、`executionMode`）
- `run.phase`：进入某逻辑阶段（如 `intake` / `skill_selection` / `execution` / `review`）
- `skill.loaded`：按需加载了某个 `SKILL.md` 方法论包
- `tool.called`：开始调用已登记的工具（含 `toolName`）
- `tool.completed`：工具执行成功（含 `summary`、`artifactId`、`executionMode`）
- `tool.failed`：工具执行异常
- `message.delta`：输出摘要文本
- `artifact.created`：产生结构化一等产物（可直接被上层消费，无需反查日志）
- `approval.required`：到达人工确认门禁
- `run.completed` / `run.failed` / `run.cancelled`：终态事件

## 5. 如何无缝切换或新增运行时

### 通过环境变量切换

```bash
AGENT_RUNTIME=mock       # 默认：零外部依赖，进程内真实工具 + 模拟编排闭环
AGENT_RUNTIME=opencode   # 连接本机 OpenCode HTTP 服务（需 OPENCODE_BASE_URL）
AGENT_RUNTIME=pi         # 预留 Pi 运行时（需后续完成 SDK/RPC 绑定）
```

### 通过管理端 API 查看与切换

- `GET /api/runtime/info`：查看当前激活的 Runtime、所有已注册适配器能力、已登记的 Tool 与 Skill 索引。
- `POST /api/runtime/select`：在服务端允许的适配器间切换当前运行时（如 `mock` / `opencode` / `pi`）。
- `POST /api/rd/agent/run`：启动一次 Agent 运行（返回 `runId` 与 `runtimeId`）。
- `GET /api/rd/agent/events/:runId`：订阅标准化 SSE `AgentEvent` 流（支持断线重连与历史回放）。
- `GET /api/rd/agent/status/:runId`：查询 Run 状态与 `artifacts` 摘要。
- `GET /api/rd/agent/artifacts/:runId`：读取结构化一等产物，供前端会话水合。
- `POST /api/rd/agent/cancel/:runId`：中止运行中的任务。

### 接入新的外部运行时（以 Pi 为例）

只需在 `server/runtime/adapters/pi/` 中实现 `AgentRuntime` 接口：
1. 声明 `id`、`label`、`capabilities` 与 `isConfigured()`。
2. 在 `startRun()` 中将任务交给目标引擎，并用 `emit()` 发射标准 `AgentEvent`。
3. 在 `factory.ts` 注册即可被 HTTP、SSE 与前端立即识别。

## 6. 在其他产品中复用的步骤

1. 复制 `server/runtime/` 到新项目（如 `packages/agent-core/`）。
2. 在新项目 `domains/<your-domain>/tools.ts` 中向 `createToolRegistry()` 注册业务工具。
3. 在 `skills/domain/<skill-name>/SKILL.md` 编写领域方法论。
4. 用 `createRuntimeManager()` 装配 `mock` / `opencode` / `pi` 适配器并挂载 Express/Fastify/Hono 路由即可。

## 7. 安全与诚实边界

- 非信任用户字段（课题名、批注、URL）一律经过 `ContextBuilder` 隔离区封装与长度截断，并强制限制 `toolAllowlist`。
- `MockRuntimeAdapter` 明确标记 `executionMode: 'simulated'`，不得将未经过真实模型审校的产物标记为「真实通过」。
- `runId` / `sessionId` 严格按白名单正则校验；站内图片路径经 `resolveInlineImagePart` 归一化并约束在 `PROJECT_ROOT` 内，绝不发起未知远程请求。
- `RunStore` 使用临时文件 + rename 原子落盘，避免半写入损坏。
