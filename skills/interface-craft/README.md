# Interface Craft

**通用、业务无关、技术无关的界面设计点与提示词库。**

把经过验证的视觉与交互设计点沉淀为「一个设计点 = 一张提示词卡 = 一句可直接复制、可独立复现效果的自包含提示词」，再按需组合、诊断与验收界面。适用于任何 Web 应用、桌面工作台、浏览器扩展或品牌门户，不依赖任何站点、具体业务、框架或实现技术。

## 核心能力

- **Discover**：盘点目标界面的模式、核心任务、既有视觉语言、语义角色与共享控件。
- **Design**：从两级模式库中只加载命中的 1–2 张提示词卡，组合成可直接复现的设计提示词，不套用千篇一律的模板。
- **Audit（只读）**：在动手前定位“廉价感 / 后台表单感”的结构根因，用页面、截图与可见状态作证据，区分结构缺陷与皮肤问题。
- **Improve（提示词改造）**：把诊断结论转成可直接使用的改造提示词与同源清扫范围；只描述效果与交互，不产出实现代码或技术方案。
- **Verify**：对照 30 项体验与视觉清单、跨视口、明暗/多主题、键盘、拖拽手感与动效降级给出诚实结论。

## 目录结构

```text
interface-craft/
├── SKILL.md
├── README.md
├── references/
│   ├── README.md
│   ├── guides/                       # 稳定底层设计方法论层
│   │   ├── README.md
│   │   ├── discovery-and-modes.md
│   │   ├── design-language.md
│   │   ├── ux-and-states.md
│   │   ├── motion-accessibility-responsive.md
│   │   ├── audit-and-verification.md
│   │   └── spatial-shell-and-gestures.md
│   └── patterns/                     # 两级索引 + 提示词卡（可扩至数百个）
│       ├── INDEX.md                  # 一级总索引（UI 领域分桶）
│       ├── capture-loop.md           # 新模式沉淀 SOP
│       ├── 01-shell-nav/             # 二级 INDEX.md + P001–P006, P009
│       ├── 02-workflow-inspector/    # 二级 INDEX.md + P010
│       └── 03-catalog-reader/        # 二级 INDEX.md + P007, P008, P011, P012
├── templates/
│   ├── README.md
│   ├── audit-report.template.md
│   ├── design-prompt.template.md
│   ├── verification-checklist.template.md
│   └── pattern-card.template.md
├── evals/
│   └── trigger_queries.json
└── scripts/
    ├── README.md
    └── check-skill.mjs
```

## 自检

```bash
node scripts/check-skill.mjs
# 或从仓库根目录：
node .agents/skills/interface-craft/scripts/check-skill.mjs
```
