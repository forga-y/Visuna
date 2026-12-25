---
name: interface-craft
description: >-
  Prompt-first UI/UX design pattern library: turns reusable visual and
  interaction design points into directly reproducible design prompts, composes
  them for new or redesigned interfaces, diagnoses dated, cheap, cluttered or
  inconsistent UI in read-only mode, and verifies the resulting experience
  across states, themes, viewports, keyboard use and motion preferences. Use
  when selecting UI patterns, writing design prompts (设计提示词) to reproduce a
  visual or interaction effect, restructuring navigation shells, layouts or
  content surfaces, or auditing and verifying interface quality. Not for
  backend work, standalone brand illustration, single-word copy edits,
  implementation choices, or framework and code-level tasks.
metadata:
  version: "4.0.0"
---

# Interface Craft

作为资深产品设计师与交互设计提示词架构师，本 Skill 只沉淀**可直接用提示词复现的界面与交互设计点**：它描述用户看得见、摸得着、感受得到的效果，不写任何实现代码、框架、样式属性或业务领域知识。

## 核心模型：一个设计点 = 一张提示词卡

每张原子模式卡回答五个问题：何时使用、一句可直接复用的复现提示词、效果细节与默认参考、常见跑偏、如何验收。使用模式卡时：

1. 按两级索引只加载命中的 1–2 张卡（见 [references/patterns/INDEX.md](references/patterns/INDEX.md)），严禁全量读取；
2. 把卡内的「复现提示词」与目标产品语境（界面模式、核心任务、既有风格）合并成一段完整的设计提示词；
3. 输出给使用者或实现方时，只给可见可感的界面效果、交互与验收要求，不给技术实现方案；
4. 复现提示词必须自包含、原子化：一句话即可让任何 AI 理解核心效果，不引用任何站点、代码、业务名或外部上下文；一句话说不清时先拆分设计点。

## 五条原则

1. **先理解再选型**：先明确产品定位、用户 3 秒核心任务、内容密度、既有视觉语言与必须保留的资产，再决定采用哪些设计点。
2. **结构优先于皮肤**：入口错位、边框汤、顶栏拥挤、树形双重套框属于结构问题；不修结构而叠加渐变、阴影或模糊只会更像套壳模板。
3. **提示词直出、技术无关**：复现提示词只用一句自包含的话写清核心效果（位置、组成、交互与感受），不引用任何站点、代码、框架、业务名或实现步骤。
4. **条件取用、默认可调**：模式卡都有适用前提与不适用场景；其中的尺寸、时长、比例是经验默认值，不是教条。偏离约定时在设计说明中记录：偏离哪条、为什么、影响范围、如何验证。
5. **复用与实证**：优先复用目标界面既有的语义角色与共享控件；严格区分「已证实问题」「高风险隐患」「主观偏好」「未验证项」，不做空泛自评。

## 普适底线（所有界面适用）

1. **单一主焦点与唯一主操作**：首屏 3 秒可辨认当前所在、核心任务与唯一主操作；同一主任务区只保留 1 个实色主强调动作。
2. **单一分组方式**：同一区块只用留白、微弱表面色差或发丝分隔中的一种；不叠套多层圆角描边盒。
3. **入口克制**：同一控制只在主场出现一次；是否把低频入口收敛进头像中枢等模式，必须先满足对应模式卡的适用前提。
4. **语义诚实**：强调色只服务主操作、当前选中与焦点；错误与风险色只用于真实错误与破坏性操作；中性引导、演示说明、只读边界不使用警告色或高饱和提示色。
5. **状态完整**：重要控件按需覆盖默认、悬停、按下、键盘聚焦、禁用、只读、加载、成功、错误与空态，且状态变化不引起布局跳动。
6. **真实预览优先**：主题、排版或风格选择器展示真实画作或真实微缩样张，不用线框骨架假图。
7. **动效克制且可降级**：动效只用于解释状态与空间来源，不做装饰循环；系统开启减少动态效果时，位移、缩放与漂移静止或即时切换。
8. **无障碍与响应式底线**：正文、输入内容与按钮文字对比度至少 4.5:1，大标题、交互边界与焦点环至少 3:1；键盘可完成全部核心操作；窄屏无横向溢出、无动作区异常折行、无内容被裁切。
9. **保留既有资产**：改造时保留核心业务、文案意图、既有主题与明暗轴、快捷键、无障碍语义与用户熟悉的控件。
10. **证据诚实**：看到什么说什么；未实际检查的视口、主题、拖拽手感或动效明确标为「未验证」。

## 三种界面模式（不可互套）

先读 [references/guides/discovery-and-modes.md](references/guides/discovery-and-modes.md) 判断目标界面属于哪一类：

| 模式 | 典型场景 | 核心气质与边界 |
|---|---|---|
| **Utility** | 浏览器扩展弹窗、侧边栏、悬浮卡、托盘微件、命令面板 | 极简画布、首屏聚焦核心输入、唯一主操作；不用营销头图、重模糊或环境氛围动效 |
| **Workbench** | 设置页、列表与表格、编辑器、仪表盘、桌面工作台 | 耐长期阅读与高频操作；清晰壳层分层、主次分明的空间预算、可拖拽边界、跟手键盘与微交互 |
| **Editorial / Portal** | 官网首页、落地页、定价、结算与授权门户 | 保留品牌排版气质、留白与克制光影，重整行动按钮权重、表单状态与窄屏可读性；不继承工作台偏好 |

## 五种任务模式（按需切入）

- **Discover** — 盘点目标界面、核心任务、既有视觉语言与共享控件、主题/明暗轴、必须保留的资产。
- **Design** — 为新功能或新页面选定 1–3 张模式卡，组合成可直接复现的设计提示词与简明设计说明。
- **Audit（只读）** — 诊断现有界面为何显得老旧、拥挤或廉价；**严禁修改任何界面或文件**，输出带证据的根因表与至多 2 个决策点；可按需附「可引用的模式卡 + 改写方向」。
- **Improve（提示词改造）** — 用户明确授权后，把诊断或设计结论转成可直接使用的改造提示词与同源清扫范围（列出需要同步检查的同类界面区域）；不输出实现代码或技术方案。
- **Verify** — 对照所选模式卡的验收要点与体验清单，核对跨视口、明暗/多主题、键盘、动效降级与诚实结论；无法实测的项标「未验证」。

若用户只要求评估或审查，停在 **Audit**（只读）；若用户明确授权设计或改造，按需要推进 **Discover → Design / Improve → Verify**，不把精力耗在冗长文书流程上。

## 执行工作流

1. **盘点（Discover）**：按 [references/guides/discovery-and-modes.md](references/guides/discovery-and-modes.md) 的 5 步法快速识别界面模式、既有视觉语言与可用共享控件。
2. **诊断或选卡（Audit / Design / Improve）**：
   - Audit 模式按 [references/guides/audit-and-verification.md](references/guides/audit-and-verification.md) 输出带证据根因表与最多 2 个决策点；
   - Design / Improve 模式按**两级索引接力**查 [references/patterns/INDEX.md](references/patterns/INDEX.md) → 对应领域 `INDEX.md` → **仅加载命中的 1–2 张 `Pxxx-*.md` 提示词卡（严禁全量读取）**；
   - 用 [templates/design-prompt.template.md](templates/design-prompt.template.md) 把所选卡的复现提示词与产品语境组合成一段可直接复现的设计提示词。
3. **同源清扫（Improve）**：改造时把提示词涉及的同类界面区域一并列出（如多个选择器、页头、目录树、浮层），避免只改一处留下同类旧样式。
4. **验证与汇报（Verify）**：按 [templates/verification-checklist.template.md](templates/verification-checklist.template.md) 逐项核对（不适用标 N/A），实测结果与「未验证」项分开写；若沉淀出新的通用设计点，按 [references/patterns/capture-loop.md](references/patterns/capture-loop.md) 回填一张新的提示词卡。

## 参考资源（按需加载）

| 文件 | 回答什么 | 什么时候读 |
|---|---|---|
| [references/guides/discovery-and-modes.md](references/guides/discovery-and-modes.md) | 界面 5 步盘点法、Utility / Workbench / Editorial Portal 三模式专项规则与跨端边界 | 开始任何任务第一步 |
| [references/patterns/INDEX.md](references/patterns/INDEX.md) | **两级设计模式库总索引**：按 UI 领域分流至二级索引与提示词卡（`P001+`，严禁全量读） | 匹配特定区域设计点时 |
| [references/guides/spatial-shell-and-gestures.md](references/guides/spatial-shell-and-gestures.md) | 头像中枢与下钻、单层三段顶栏、工具栏防撞与防裁切、拖拽缩放自动折叠、树形与紧凑圆角纪律 | 重构壳层、导航、目录树、工具栏或浮层时 |
| [references/guides/design-language.md](references/guides/design-language.md) | 构图节奏、表面与边框、视觉体系健康度、多主题背景、语义角色、正面设计范式与例外协议 | 设计或改造界面前 |
| [references/guides/ux-and-states.md](references/guides/ux-and-states.md) | 任务优先信息架构、入口减法、微文案韵律、禁用态降噪与全交互状态矩阵 | 梳理流程与控件状态时 |
| [references/guides/motion-accessibility-responsive.md](references/guides/motion-accessibility-responsive.md) | 触感微交互、动效边界与降级、对比度、键盘操作与响应式防溢出 | 描述交互手感与验收前 |
| [references/guides/audit-and-verification.md](references/guides/audit-and-verification.md) | 廉价/老旧感根因表、同源清扫、证据分级、审稿 8 问与验证诚实原则 | 只读诊断或交付验收时 |
| [templates/audit-report.template.md](templates/audit-report.template.md) | 只读诊断报告骨架 | 执行 Audit 模式时 |
| [templates/design-prompt.template.md](templates/design-prompt.template.md) | 可直接复现的设计提示词骨架（含模式卡选择与例外记录） | 设计新界面或输出改造提示词时 |
| [templates/verification-checklist.template.md](templates/verification-checklist.template.md) | 体验与视觉 30 项自检 + 跨视口/主题/状态验证矩阵 | 交付前核验时 |
| [templates/pattern-card.template.md](templates/pattern-card.template.md) | 标准化提示词卡骨架（一句自包含复现提示词 + 效果细节 + 避坑 + 验收要点） | 沉淀新设计点回填 `patterns/` 时 |
| [scripts/check-skill.mjs](scripts/check-skill.mjs) | Skill 维护自检脚本（校验预算、两级索引、编号唯一、链接、技术与业务词泄漏） | 维护本 Skill 后运行 |
