# Visuna 文档中心

> 文档分六层：项目级 AI 协作入口（根目录 `AGENTS.md`）、业务模块（`docs/domains/`）、工程技术（`docs/tech/`）、设计系统（`docs/design/`）、外部设计研究（`docs/research/`）、评审档案（`docs/reviews/`）。
> 变更记录见 [`change-timeline.md`](./change-timeline.md)；详细协作规范见 [`agent-handbook.md`](./agent-handbook.md)；Agent 链路速查卡见 [`agent-quick-reference.md`](./agent-quick-reference.md)。

## 目录结构

```text
docs/
├─ README.md                      # 总索引（本文件）
├─ agent-handbook.md              # AI 协作详细规范
├─ change-timeline.md             # 业务/技术变更时间线
├─ agent-quick-reference.md       # Agent 链路速查卡（30 秒回忆）
├─ decisions/                      # 决策记录：为什么这么定（四段式）
│  ├─ README.md
│  ├─ 0001-ops-workbench-hybrid.md
│  └─ 0002-agent-runtime-kernel.md
├─ domains/                      # 业务模块：一个模块一篇
│  ├─ README.md
│  ├─ _template.md
│  ├─ lookbook-storefront.md
│  ├─ character-library.md
│  ├─ booking-and-orders.md
│  ├─ delivery-and-licensing.md
│  ├─ order-fulfillment.md
│  ├─ lookbook-management.md
│  ├─ theme-research-lab.md
│  ├─ prompt-template-management.md
│  ├─ model-registry.md
│  ├─ sandbox-testbed.md
│  ├─ asset-repository.md
│  ├─ audit-trail.md
│  ├─ identity-and-access.md
│  ├─ trust-and-licensing.md
│  ├─ pricing-and-packaging.md
│  ├─ prompt-asset-library.md
│  ├─ image-asset-library.md
│  ├─ personal-workspace.md
│  └─ photography-domain-and-multi-camera-guide.md
├─ tech/                   # 工程技术：按主题组织
│  ├─ README.md
│  ├─ _template.md
│  ├─ architecture-overview.md
│  ├─ frontend-architecture.md
│  ├─ backend-api.md
│  ├─ server-architecture.md
│  ├─ agent-runtime-architecture.md
│  ├─ ai-pipeline.md
│  ├─ data-model.md
│  ├─ model-routing.md
│  ├─ prompt-template-architecture.md
│  ├─ security-and-privacy.md
│  ├─ deployment-and-operations.md
│  ├─ quality-and-testing.md
│  └─ agent-instruction-conventions.md
├─ design/                        # 设计系统：方向、tokens、参考灵感
│  ├─ README.md
│  ├─ visual-tokens.md
│  ├─ inspiration/
│  │  └─ omp-portrait-patterns.md
│  └─ tokens/
│     └─ visuna.tokens.json
├─ research/                      # 外部设计研究：UIReverse 模式拆解与适配矩阵
│  ├─ README.md
│  ├─ uireverse-editorial-gallery-patterns.md
│  ├─ uireverse-studio-workbench-patterns.md
│  └─ uireverse-tokens-and-motion-craft.md
└─ reviews/                       # 产品/设计/体验/架构/治理评审档案
   ├─ README.md
   ├─ _template.md
   ├─ 2026-11-13-web-ux-global-review.md
   ├─ 2026-11-13-web-ux-followup.md
   ├─ 2026-11-13-visual-direction-review.md
   ├─ 2026-11-13-omp-portrait-visual-review.md
   ├─ 2026-12-24-web-ux-ui-audit.md
   ├─ 2026-12-24-web-ux-ui-followup.md
   └─ 2026-12-24-web-ux-ui-luminous-followup.md
```

## 业务文档

- 总索引：[`domains/README.md`](./domains/README.md)
- 核心模块：样册展厅、角色资产库、预约下单、成片交付、工单中心、样册管理、主题预研、模板管理、模型管理、试验场、核心资产、审计、身份权限、信任授权、定价套餐。
- 领域规范：[摄影专业术语、三机位分镜体系与全网分类规范](./domains/photography-domain-and-multi-camera-guide.md)。

## 工程技术文档

- 总索引：[`tech/README.md`](./tech/README.md)
- 核心主题：总体架构、前端架构、后端 API、服务端分层与 Agent 工具层、AI 流水线、数据模型、模型路由、提示词模板架构、安全隐私、部署运维、质量测试。

## 设计系统

- 索引与使用规则：[`design/README.md`](./design/README.md)
- 视觉 Tokens：[`design/visual-tokens.md`](./design/visual-tokens.md)
- 机器可读 Tokens：[`design/tokens/visuna.tokens.json`](./design/tokens/visuna.tokens.json)
- 参考灵感：[`design/inspiration/omp-portrait-patterns.md`](./design/inspiration/omp-portrait-patterns.md)

## 外部设计研究（UIReverse）

- 研究总索引与适配矩阵：[`research/README.md`](./research/README.md)
- 摄影暗房与画廊展陈模式：[`research/uireverse-editorial-gallery-patterns.md`](./research/uireverse-editorial-gallery-patterns.md)
- AI 工作台与审校闭环模式：[`research/uireverse-studio-workbench-patterns.md`](./research/uireverse-studio-workbench-patterns.md)
- 高明度令牌与光学动效配方：[`research/uireverse-tokens-and-motion-craft.md`](./research/uireverse-tokens-and-motion-craft.md)

## 评审档案

- 索引与规则：[`reviews/README.md`](./reviews/README.md)
- 评审模板：[`reviews/_template.md`](./reviews/_template.md)
- 最近评审：
  - [`REV-2026-11-13-01` Web 体验与产品结构全局评审](./reviews/2026-11-13-web-ux-global-review.md)
  - [`REV-2026-11-13-02` 证据核实与行动补强 followup](./reviews/2026-11-13-web-ux-followup.md)
  - [`REV-2026-11-13-03` 视觉方向与设计 Tokens 评审](./reviews/2026-11-13-visual-direction-review.md)
  - [`REV-2026-11-13-04` OMP 人像写真视觉体验评估](./reviews/2026-11-13-omp-portrait-visual-review.md)
  - [`REV-2026-11-13-05` 当前项目 Web 端数据/IA/交互审查](./reviews/2026-11-13-web-data-ia-interaction-review.md)
  - [`REV-2026-12-24-01` Web 双端 UX/UI 只读审查](./reviews/2026-12-24-web-ux-ui-audit.md)
  - [`REV-2026-12-24-02` Web 双端 UX/UI 优化复核 followup](./reviews/2026-12-24-web-ux-ui-followup.md)
  - [`REV-2026-12-24-03` Luminous Atelier 演进与 Aperture 单色展厅视觉复核](./reviews/2026-12-24-web-ux-ui-luminous-followup.md)

## 决策记录

- 索引：[`decisions/README.md`](./decisions/README.md)
- [`0001` 运营生产工作台采用 A+B 混合](./decisions/0001-ops-workbench-hybrid.md)：七阶段门禁轨 + Look Dev 画布。
- [`0002` 抽离业务无关的 Agent Runtime 内核与可插拔适配器](./decisions/0002-agent-runtime-kernel.md)：九层正交解耦，支持 `mock` / `opencode` / `pi` 无缝切换。

## 治理与规范

- 根目录 [`AGENTS.md`](../AGENTS.md)：项目级 AI 协作短入口，主流编码代理自动加载。
- [`agent-handbook.md`](./agent-handbook.md)：设计/代码/验证/风险/工具加载约定。
- [`change-timeline.md`](./change-timeline.md)：所有关键业务与技术调整的时间线，单条 ≤300 字。
- 产品蓝图：位于本地工作区 `.blueprint/`（已 gitignore，不入库）；关键决策入 [`decisions/`](./decisions/)。
- 根目录 [`CLAUDE.md`](../CLAUDE.md)：`@AGENTS.md` 导入桥接，兼容 Claude Code。

## 界面内悬浮帮助（Tooltip）映射说明

上述文档中的关键摄影概念已同步抽取至前端领域术语词典（`src/data/glossary.ts`），并通过全局防裁切悬浮提示组件（`src/components/common/HelpTooltip.tsx`）挂载在**主题预研室（Step 1–3）**与**样册管理工作台**的关键专业词汇旁，鼠标悬浮或键盘聚焦即可随时查阅。
