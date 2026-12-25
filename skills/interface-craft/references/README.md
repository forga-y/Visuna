# References 架构与两级索引说明

本目录将 **「设计方法论指南（`guides/`）」** 与 **「可复用设计点提示词库（`patterns/`）」** 彻底解耦，确保模式数量扩充至上百条时 `SKILL.md` 依然保持轻量：

| 子目录 | 定位与扩展方式 | 入口索引 |
|---|---|---|
| `guides/` | 稳定、低频变更的底层设计规范（盘点、壳层规律、视觉语言、状态机、动效、审计方法论），不随模式数量膨胀 | [guides/README.md](guides/README.md) |
| `patterns/` | **两级索引 + 原子提示词卡（`P001+`）**：每张卡的核心是一句可直接复制、可独立复现效果的自包含提示词；按 UI 领域分目录存放，先读一级总索引定位领域，再读二级索引只打开命中的 1–2 张卡片 | [patterns/INDEX.md](patterns/INDEX.md) |

## 维护规则

- 严禁把新的模式文件直接平铺放在 `references/` 根目录下。
- 新增设计点请放入 `patterns/<domain>/Pxxx-<slug>.md`，详见 [patterns/capture-loop.md](patterns/capture-loop.md)。
- 所有内容保持**业务无关、技术无关**：只写可见可感的界面效果、交互手感与验收方式，不写框架、代码、样式属性或具体业务词。
- 每次改动后运行 `node scripts/check-skill.mjs`（在本 Skill 目录内）验证树形索引覆盖率、全局编号唯一性、提示词卡结构与泄漏词检查。
