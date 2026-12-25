# 设计模式一级总索引（Pattern Domain Index）

> **两级索引检索原则（Index-First + Lazy Load）**：先扫本表选定命中的**单一领域目录**，再读取该目录下的 `INDEX.md` 定位编号，最后**只加载命中的 1–2 张 `Pxxx-*.md` 提示词卡正文**。严禁跨领域全量加载。
>
> 每张提示词卡的核心是一句可直接复制使用的自包含「复现提示词」，外加何时使用、效果细节、避坑与验收要点；只描述可见可感的界面与交互效果，不依赖任何站点、业务或技术实现。

## 一级领域目录（当前共 12 张提示词卡）

| 领域目录 | 覆盖范围与页面区域 | 现存模式 | 入口索引 |
|---|---|---|---|
| `01-shell-nav/` | 侧边栏、折叠导轨、单层顶栏、头像系统菜单、工具栏、目录树、多文档标签 | `P001–P006, P009`（7 个） | [01-shell-nav/INDEX.md](01-shell-nav/INDEX.md) |
| `02-workflow-inspector/` | 多阶段流程、执行步进器、质量门控、异常恢复、参数微调与重跑检查器 | `P010`（1 个） | [02-workflow-inspector/INDEX.md](02-workflow-inspector/INDEX.md) |
| `03-catalog-reader/` | 目录、知识库、图集、档案主从阅读页、样张选择器、暖纸与磨砂画布 | `P007, P008, P011, P012`（4 个） | [03-catalog-reader/INDEX.md](03-catalog-reader/INDEX.md) |

## 预留扩展桶位（有需要再按需建目录）

当新设计点不属于上述 3 类时，按以下标准化编号建目录（禁止随意发明零散目录名，避免空目录）：

- `04-forms-and-inputs/` — 复杂表单、多条件筛选器、智能输入框、规则编辑器
- `05-feedback-overlays/` — 模态框、侧边抽屉、轻提示、空态引导、破坏性确认
- `06-data-tables/` — 高密度表格、对比矩阵、长列表虚拟滚动、活动日志流

## 维护与沉淀规范

- 新增设计点必须遵循 [capture-loop.md](capture-loop.md) 与 [提示词卡标准模板](../../templates/pattern-card.template.md)。
- 全局编号采用 `P001`–`P999` 递增且全库唯一，目录校验由 [scripts/check-skill.mjs](../../scripts/check-skill.mjs) 自动守护。
