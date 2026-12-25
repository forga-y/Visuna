# 视觉 Tokens v0.4

> 方向：**Aperture / Monochrome Gallery · 单色展厅**（当代摄影美术馆 × 时装画册的平面编辑系统） · 状态：已接入代码（2026-12-24，`REV-2026-12-24-03` 续作；2026-12-25 拆为 Portal / Admin 双作用域主题并解锁管理端明暗跟随） · 最后更新：2026-12-25
> 机器可读版本：[`tokens/visuna.tokens.json`](./tokens/visuna.tokens.json)（DTCG 2025.10 兼容）
> 画布纪律：**Portal 与 Admin 各自维护 Light / Dark 两套语义 token**；Portal 明室为画廊纸，Admin 明室为略冷的工作台纸 + 独立侧栏底色，两作用域暗房共用中性石墨黑。**页面不叠渐变、噪点、光晕或毛玻璃**，渐变只保留在影像文字遮罩。
> 历史存档：[`REV-2026-11-13-03`](../reviews/2026-11-13-visual-direction-review.md)、[`REV-2026-12-24-01`](../reviews/2026-12-24-web-ux-ui-audit.md)、[`REV-2026-12-24-02`](../reviews/2026-12-24-web-ux-ui-followup.md)、[`REV-2026-12-24-03`](../reviews/2026-12-24-web-ux-ui-luminous-followup.md)

## 1. Token 分层

| 层级 | 命名 | 用途 | 示例 |
|---|---|---|---|
| Primitive | `color.gallery.0`、`space.8` | 原始值，不直接被组件引用 | `#f4f4f1`、`64px` |
| Semantic | `color.bg.canvas`、`color.text.primary` | 组件与页面消费的语义 | 背景、正文、边框 |
| Component | `component.button.height` | 特定组件的固定规格 | `48px` |
| Mode | `semantic.gallery` / `semantic.adminLight` / `semantic.darkroom` | Portal 明室 / Admin 明室 / 两作用域暗房的语义映射 | Gallery Light / Gallery Workbench / Darkroom |

> 规则：**组件只引用 Semantic / Component，不直接引用 Primitive。** 换光线、换作用域或调整色阶时，不需要改组件。
> 作用域：`<html data-surface="portal|admin">` 决定读取哪套 token；`data-mode="light|dark"` 与 `.light/.dark` 决定光线，由 `AppContext` 与 `index.html` 预启动脚本共同维护。

## 2. 色彩

### 2.1 Primitive

| Token | 值 | 用途 |
|---|---|---|
| `color.gallery.0` | `#f4f4f1` | Gallery 明室画布，中性近白 |
| `color.paper.0` | `#ffffff` | 纯白纸面卡片、浮层 |
| `color.mist.0` | `#efefeb` | 静默分区（muted） |
| `color.mist.1` | `#ecece7` | 次级表面（secondary / accent） |
| `color.mist.2` | `#e1e1da` | 次级悬停 |
| `color.ink.0` | `#111110` | 墨黑，正文/主按钮 |
| `color.ink.1` | `#2c2c28` | 墨黑悬停 |
| `color.stone.0` | `#6b6b64` | 次级文字（AA） |
| `color.line.0` | `#dcdcd6` | 发丝边框 |
| `color.line.1` | `#e9e9e4` | 更弱分隔（border-subtle） |
| `color.workbench.canvas` | `#f4f4f2` | Admin 明室工作台画布（明亮中性纸） |
| `color.workbench.muted` | `#f0f0ee` | Admin 明室静默分区 / 凹槽底 |
| `color.workbench.secondary` | `#ededeb` | Admin 明室次级表面 / 选中中性底 |
| `color.workbench.line` | `#e2e2de` | Admin 明室发丝线 |
| `color.workbench.lineSubtle` | `#efefec` | Admin 明室弱分隔 |
| `color.workbench.stone` | `#696963` | Admin 明室次级文字（白底 AA） |
| `color.vermilion.0` | `#e04324` | 朱砂橙信号色（点/序号/标记） |
| `color.vermilion.1` | `#bf3418` | 可读朱砂文字（白底 AA） |
| `color.vermilion.2` | `#ff5a36` | 暗房信号橙 |
| `color.vermilion.3` | `#ff7a5c` | 暗房可读橙文字 |
| `color.graphite.0` | `#0d0d0d` | Darkroom 画布 |
| `color.graphite.1` | `#141414` | Darkroom muted |
| `color.graphite.2` | `#151515` | Darkroom 输入底 |
| `color.graphite.3` | `#161616` | Darkroom 卡片 |
| `color.graphite.4` | `#1c1c1c` | Darkroom 浮层 / popover |
| `color.graphite.5` | `#202020` | Darkroom secondary |
| `color.graphite.6` | `#242424` | Darkroom accent |
| `color.graphite.7` | `#2b2b2b` | Darkroom secondary hover |
| `color.chalk.0` | `#f2f2ef` | Darkroom 正文 |
| `color.chalk.1` | `#9c9c96` | Darkroom 次级文字 |
| `color.chalk.2` | `#d8d8d2` | Darkroom primary hover |
| `color.darkline.0` | `#2a2a2a` | Darkroom 发丝线 |
| `color.darkline.1` | `#1f1f1f` | Darkroom 弱分隔 |

### 2.2 Semantic：Portal — Gallery Light（客户端/登录默认）

| Token | 引用 | 用途 |
|---|---|---|
| `color.bg.canvas` | `gallery.0` | 平涂近白画廊底 |
| `color.bg.surface` | `paper.0` | 纯白卡片 / popover |
| `color.bg.subtle` | `mist.1` | 次级表面 / 选中中性底 |
| `color.bg.muted` | `mist.0` | 静默分区 / 输入组 |
| `color.bg.inverse` | `ink.0` | 反色块、主按钮底 |
| `color.text.primary` | `ink.0` | 标题/正文 |
| `color.text.secondary` | `stone.0` | 说明/图注（AA） |
| `color.text.inverse` | `paper.0` | 反色文字 |
| `color.text.accent` | `vermilion.1` | 可读强调文字 / 链接 |
| `color.border.hairline` | `line.0` | 1px 分隔/卡片边 |
| `color.border.brand` | `vermilion.0` | 选中信号边（小面积） |
| `color.accent.default` | `vermilion.0` | 指示点/序号/信号图标 |
| `color.accent.strong` | `vermilion.1` | 可读强调文字 |
| `color.action.primary.bg` | `ink.0` | 主按钮底 |
| `color.action.primary.text` | `paper.0` | 主按钮字 |
| `color.focus.ring` | `vermilion.1` | 键盘焦点（2px + 2px offset） |
| `color.state.success` | `#3f6b52` | 成功（低饱和） |
| `color.state.warning` | `#966221` | 警告 |
| `color.state.danger` | `#b3261e` | 危险/破坏性操作 |

### 2.3 Semantic：Darkroom（Portal 暗房 / Admin 暗房）

| Token | 引用 | 用途 |
|---|---|---|
| `color.bg.canvas` | `graphite.0` | 暗房画布 |
| `color.bg.surface` | `graphite.3` | 卡片 / 面板 |
| `color.bg.popover` | `graphite.4` | 浮层 / 模态 |
| `color.bg.subtle` | `graphite.5` | 次级表面 / 选中中性底 |
| `color.bg.input` | `graphite.2` | 输入底 |
| `color.text.primary` | `chalk.0` | 正文 |
| `color.text.secondary` | `chalk.1` | 说明 |
| `color.text.accent` | `vermilion.3` | 可读强调文字 |
| `color.border.hairline` | `darkline.0` | 分隔 |
| `color.accent.default` | `vermilion.2` | 指示点/信号 |
| `color.action.primary.bg` | `chalk.0` | 主按钮底（反白） |
| `color.action.primary.text` | `graphite.0` | 主按钮字 |
| `color.focus.ring` | `vermilion.3` | 焦点 |
| `color.state.success` | `#6fbf8a` | 成功 |
| `color.state.warning` | `#e0b36a` | 警告 |
| `color.state.danger` | `#f07a72` | 危险 |
| `color.bg.sidebar` | `graphite.0` | Admin / Portal 暗房侧栏底 |

### 2.4 Semantic：Admin — Gallery Workbench Light（管理端默认）

| Token | 引用 | 用途 |
|---|---|---|
| `color.bg.canvas` | `workbench.canvas` | 工作台画布 `#f4f4f2` |
| `color.bg.surface` | `paper.0` | 纯白卡片 / popover |
| `color.bg.subtle` | `workbench.secondary` | 次级控件 / 选中中性底 |
| `color.bg.muted` | `workbench.muted` | 静默分区 / 凹槽底 |
| `color.bg.sidebar` | `ink.0` | 墨黑侧栏（明暗均保持 Ink Rail） |
| `color.bg.inverse` | `ink.0` | 反色块 / 主按钮底 |
| `color.text.primary` | `ink.0` | 标题 / 正文 |
| `color.text.secondary` | `workbench.stone` | 次级文字（AA） |
| `color.text.inverse` | `paper.0` | 反色文字 |
| `color.text.accent` | `vermilion.1` | 可读强调文字 / 链接 |
| `color.border.hairline` | `workbench.line` | 1px 分隔 / 卡片边 |
| `color.border.subtle` | `workbench.lineSubtle` | 更弱分隔 |
| `color.accent.default` | `vermilion.0` | 指示点 / 序号 / 信号图标 |
| `color.accent.strong` | `vermilion.1` | 可读强调文字 |
| `color.action.primary.bg` | `ink.0` | 主按钮底 |
| `color.action.primary.text` | `paper.0` | 主按钮字 |
| `color.focus.ring` | `vermilion.1` | 键盘焦点（2px + 2px offset） |
| `color.state.success` | `#3f6b52` | 成功（低饱和） |
| `color.state.warning` | `#966221` | 警告 |
| `color.state.danger` | `#b3261e` | 危险 / 破坏性操作 |

### 2.5 画布、表面与信号（v0.4 Aperture）

| Token | Gallery Light | Darkroom | 用途 |
|---|---|---|---|
| `--background` | `#f4f4f1` | `#0d0d0d` | 全站画布；纯色平涂，无 `background-image` |
| `--card` / `--popover` | `#ffffff` / `#ffffff` | `#161616` / `#1c1c1c` | 实色内容卡片 / 浮层与模态 |
| `--secondary` / `--muted` | `#ecece7` / `#efefeb` | `#202020` / `#141414` | 次级控件 / 静默分区 |
| `--input` | `#ffffff` | `#151515` | 输入框底 |
| `--border` / `--border-subtle` | `#dcdcd6` / `#e9e9e4` | `#2a2a2a` / `#1f1f1f` | 发丝线 / 弱分隔 |
| `--glass-bg` / `--sidebar-bg` | `#f4f4f1` | `#0d0d0d` | 通栏扁平壳层/侧栏（无模糊） |
| `--brand` / `--brand-strong` | `#e04324` / `#bf3418` | `#ff5a36` / `#ff7a5c` | 信号橙 / 可读橙文字 |
| `--ring` / `--focus-ring` | `#111110` / `#bf3418` | `#f2f2ef` / `#ff7a5c` | 控件描边 / 键盘焦点 |
| `--on-media` / `--on-media-muted` | `#ffffff` / 72% | `#ffffff` / 68% | 影像上的文字与图注 |
| `--scrim` | `#0a0a0a` | `#050505` | 影像深底与页脚 |
| `--selection-bg` / `--selection-text` | `#111110` / `#ffffff` | `#f2f2ef` / `#0d0d0d` | 文本选区反色 |

> 已移除：`--glow-warm / rose / cool`、`--grain-opacity`、`--spotlight-color`、`--glass-highlight` 可见内高光与所有 `fx-*` 光晕/扫光工具。
> Admin 明室作用域覆盖：`--background #f4f4f2` / `--card #ffffff` / `--border #e2e2de` / `--border-subtle #efefec` / `--muted-foreground #696963` / `--sidebar-bg #111110`（Ink Rail 明暗共用）；其余沿用 Gallery Light 语义；Admin 暗房与 Portal 暗房共用上表 Darkroom 值。

### 2.6 用色规则

- **单点信号色**：朱砂橙只以小面积出现在指示点、序号、选中信号条、状态标签与键盘焦点；面积合计 **≤ 视口 5–8%**，不做大面积橙色按钮/标题/背景。
- **拒绝伪奢华暖金**：不再使用米色/暖纸/黄铜/香槟金；需要强调时用墨黑、朱砂橙或状态色。
- **渐变不是画布语言**：页面背景、卡片、页脚、侧栏选中、统计卡一律纯色平涂；渐变只允许用于 ① 影像文字可读性遮罩（`fx-scrim-editorial / fx-hero-scrim`）与 ② 数据驱动的色板/光学模拟预览（`RdPromptCompilerAndPlayground`，仅叠于照片之上）。
- **扁平无玻璃**：顶栏、侧栏、面板、浮层全部为实色/发丝线；除模态/浮层遮罩 `.glass-backdrop` 外不使用 `backdrop-filter` 模糊。
- **状态色低饱和且必须配文字/描边**，不单独用颜色表达状态；进行中/待处理用 brand 中性信号，草稿/已结束用中性灰，`success / warning / destructive` 只留给真实语义。
- 深色模式不是「黑底霓虹」：是「中性石墨黑 + 炭灰表面 + 暖白文字 + 朱砂橙信号」。
- 作用域隔离：Portal 与 Admin 各自维护 Light / Dark 两套 CSS token 与独立模式偏好（明室 / 暗房 / 跟随系统）；Admin 明室是「明亮中性画布 + 纯白无衬线纸面卡 + 墨黑 Ink Rail 侧栏」，朱砂橙只用于选中条、进行中状态点与焦点，不再作为订单号/分类/标题色。

## 3. 字体

### 3.1 Family

| Token | 过渡方案（现用） | 目标（有预算/授权后） | 用途 |
|---|---|---|---|
| `font.family.display` | `Instrument Sans` → `Noto Sans SC` | `Neue Haas Grotesk` / `Suisse Int'l` + 思源黑体 | 大标题、封面、章节标题（粗体无衬线） |
| `font.family.body` | `Instrument Sans` → `Noto Sans SC` | 同上 | 正文、导航、表单、后台 |
| `font.family.mono` | `IBM Plex Mono` | 同上 | 仅镜号/参数/元数据/标签 |

> 不使用 `Instrument Serif`、`Noto Serif SC` 或其他衬线字体；中文标题使用 `Noto Sans SC` 700–900 字重，与英文 `Instrument Sans` 700 保持同一无衬线家族气质。

### 3.2 Size / Leading / Tracking

| Token | 值 | 用途 |
|---|---|---|
| `font.size.display-1` | `clamp(2.8rem, 6vw, 4.6rem)` | 首屏 hero 标题（45–74px） |
| `font.size.display-2` | `clamp(2.25rem, 4vw, 3.4rem)` | 页面/章节大标题（36–54px） |
| `font.size.h1` | `clamp(1.875rem, 3vw, 2.5rem)` | 页头标题（30–40px） |
| `font.size.h2` | `clamp(1.5rem, 2.2vw, 2rem)` | 区块标题（24–32px） |
| `font.size.h3` | `1.5rem` | 卡片/模块标题（24px） |
| `font.size.h4` | `1.25rem` | 小标题（20px） |
| `font.size.body-lg` | `1.125rem` | 引导段（18px） |
| `font.size.body` | `1rem` | 正文（16px） |
| `font.size.body-sm` | `0.875rem` | 辅助正文（14px） |
| `font.size.caption` | `0.8125rem` / `0.75rem` | 图注/标签（13px / 12px 下限） |
| `font.size.micro` | `0.6875rem` | 仅后台技术元数据（11px） |
| `font.leading.display` | `1.02` | 大标题 |
| `font.leading.heading` | `1.1` | 章节标题 |
| `font.leading.body` | `1.65` | 正文 |
| `font.leading.caption` | `1.45` | 图注 |
| `font.tracking.display` | `-0.045em` | 粗体大标题收紧 |
| `font.tracking.editorial` | `-0.035em` | 章节/卡片标题收紧 |
| `font.tracking.caption` | `0.08–0.18em` | 仅大写等宽小标签 |
| `font.weight.regular` | `400` | 正文 |
| `font.weight.medium` | `500` | 强调/控件 |
| `font.weight.semibold` | `600` | 小标题/标签 |
| `font.weight.bold` | `700` | 页面/hero 标题 |

### 3.3 排版规则

- 正文最大行宽 **62ch**；图注 **42ch**；中文段落避免孤字成行（`text-wrap: pretty`）。
- 客户端正文不小于 **14px**、图注不小于 **12px**；后台不小于 **13px**。
- 大字标题用 `.font-display`（700 + 收紧字距 + 1.02 行高）；次级标题用 `.font-editorial`（600 + -0.035em）；正文/控件保持 400–500，不滥用全粗体。
- 英文等宽大写标签只做索引/参数/状态说明，一屏最多 1–2 处主 kicker，否则退为普通说明文字。
- 数字用 `font-variant-numeric: tabular-nums`；不要用等宽字体装饰长段中文。

## 4. 间距与网格

| Token | 值 | 用途 |
|---|---|---|
| `space.1` | `4px` | 微调 |
| `space.2` | `8px` | 图标/标签 |
| `space.3` | `12px` | 紧凑 |
| `space.4` | `16px` | 组件内 |
| `space.5` | `24px` | 组件间 |
| `space.6` | `32px` | 区块内 |
| `space.7` | `48px` | 区块间（小） |
| `space.8` | `64px` | 区块间（中） |
| `space.9` | `96px` | 章节间距（桌面） |
| `space.10` | `128px` | 大章节 |
| `space.11` | `160px` | 首屏/收尾 |
| `layout.max` | `1320px` | 客户端容器最大宽（含左右 padding；1440 视口内容约 1240px，4 列样册卡各约 295px） |
| `layout.content` | `1200px` | 内容宽 |
| `layout.narrow` | `720px` | 长文/表单 |
| `layout.gutter` | `clamp(20px, 4vw, 64px)` | 页面边距 |
| `layout.grid.columns` | `12` | 桌面栅格 |
| `layout.grid.gutter` | `24px` | 栅格间距 |

**版式规则**

- 首屏：一张 hero + 一行粗体标题 + 一句说明 + 一个主 CTA；不给三张等权卡片。
- 编辑跨页：`8/4`、`7/12` 非对称；图片占主栏，说明与摘要放辅助栏。
- 每个 section 只回答一个问题；章节之间保留大留白，不用装饰线/卡片把版面填满。
- 移动端先保证图 > 文；文字信息在图片下方顺序展开，不把所有桌面卡片压成密集长列表。
- 页面左右节奏统一：客户端 `max-w-[1440px]` + 响应式留白，管理端顶栏与内容使用同一水平对齐线。

## 5. 圆角、边框、阴影

| Token | 值 | 用途 |
|---|---|---|
| `radius.xs` / `radius.sm` | `2px`（`0.125rem`） | 按钮、输入、卡片、标签、缩略图、影像框 |
| `radius.md` / `radius.lg` | `4px`（`0.25rem`） | 浮层、下拉、代码块（`.surface-overlay`） |
| `radius.xl` | `6px`（`0.375rem`） | 模态/灯箱（`.surface-modal`） |
| `radius.2xl..4xl` | `8 / 10 / 12px` | 仅特殊大容器，不用于常规组件 |
| `radius.full` | `9999px` | 仅小圆点、头像与加载 spinner；禁止胶囊按钮/标签 |
| `border.hairline` | `1px` | 卡片、输入、分隔、表格 |
| `border.focus` | `2px solid` + `2px` offset | 键盘焦点（`--focus-ring`） |
| `shadow.soft` | `0 1px 2px rgba(17,17,16,.04)` | 极弱表面提示（可选） |
| `shadow.card` | `0 1px 2px rgba(17,17,16,.04)` | 卡片默认（近乎无投影） |
| `shadow.card-hover` | `0 10px 28px -18px rgba(17,17,16,.22)` | 仅浮起交互卡（可选） |
| `shadow.hero` | `none` | hero 无阴影 |
| `shadow.overlay` | `0 16px 44px -20px …` + `0 2px 6px …` | 浮层/下拉 |
| `shadow.modal` | `0 28px 80px -28px …` | 模态/灯箱 |

**规则**

- 圆角纪律：**2px 直角是默认**；仅浮层/模态允许 4/6px。圆角一律建筑感小圆角，不做大圆角卡片或胶囊堆叠。
- 卡片 = 实色 `bg-card` + 1px 发丝线 + 极小/无投影；交互仅改变描边色（`fx-card-interactive`），**不位移、不加重投影**。
- 浮层/模态 = `--shadow-overlay / --shadow-modal` + 4/6px 圆角，是唯一明显投影来源。
- 禁止霓虹 glow、彩色大阴影、光晕色团、内高光、高光边框、按钮扫光与装饰性渐变。
- 黑白灰层级优先：即使去掉全部投影，页面仍由字阶、留白、发丝线与实色表面成立。

## 6. 动效

| Token | 值 | 用途 |
|---|---|---|
| `motion.duration.instant` | `80ms` | 按压/微反馈 |
| `motion.duration.fast` | `180ms` | hover/菜单/浮层 |
| `motion.duration.base` | `260ms` | 页面控件 |
| `motion.duration.slow` | `520ms` | 区块入场 |
| `motion.duration.reveal` | `820ms` | 图片/卡片揭示 |
| `motion.ease.standard` | `cubic-bezier(.2,.6,.2,1)` | 常规 |
| `motion.ease.editorial` | `cubic-bezier(.16,1,.3,1)` | 图片/大块入场 |
| `motion.ease.optical` | `cubic-bezier(.22,1,.36,1)` | 镜头缩放 |
| `motion.ease.spring` | `cubic-bezier(.34,1.32,.64,1)` | 仅轻量微弹（可选） |
| `motion.ease.exit` | `cubic-bezier(.4,0,1,1)` | 退出 |
| `motion.scale.hover` | `1.05` | 图片 hover（上限） |
| `motion.distance.sm` | `8px` | 浮层位移 |
| `motion.distance.md` | `16px` | 区块位移 |
| `motion.distance.lg` | `26px` | 滚动揭示最大位移 |

**规则**

- 页面切换：`anim-page-enter` 淡入 + 轻上移；管理端同源。
- 首屏：`anim-rise` + `anim-delay-*` 错峰，仅用于 hero 标题/描述/CTA/主卡；hero 影像 `anim-hero-image` 缓慢收束至 1。
- 滚动揭示：`[data-reveal]` 进入视口时由 `useScrollReveal` 添加 `.is-revealed`；延迟 `--reveal-delay` ≤ 350ms，只对首屏以下内容生效。
- 交互：图片 `anim-lens-zoom` 1.05；按钮/控件 `anim-press` 轻按压；**无按钮扫光、无指针聚光、无卡片悬浮位移、无背景视差光晕**（`trackPointer` 仅保留给 hero 影像轻视差，如启用）。
- 禁止无限循环环境动画（pulse/shimmer/漂浮光斑）、彩色霓虹光晕与夸张 3D 倾斜；动效必须由入场、滚动或交互触发。
- `prefers-reduced-motion`：只保留 120ms 淡入，取消位移、缩放、模糊、视差与揭示隐藏。

## 7. 影像 Art Direction Tokens

> **高端感 70% 来自影像，30% 来自版式。** 没有统一的拍摄/生成 art direction，tokens 只能让页面「更干净」，不能让它「更贵」。

| Token | 值/规则 | 说明 |
|---|---|---|
| `image.aspect.hero` | `16 / 10` 或 `3 / 2` | 首屏/章节 hero |
| `image.aspect.editorial` | `3 / 4` | 样册主图、竖幅 |
| `image.aspect.portrait` | `4 / 5` | 人物半身/社媒 |
| `image.aspect.detail` | `1 / 1` | 面部/材质特写 |
| `image.quality.hero` | `2400px` 长边 | 桌面 hero 下限 |
| `image.quality.card` | `1600px` 长边 | 列表/卡片 |
| `image.quality.thumb` | `800px` 长边 | 缩略图 |
| `image.crop.faceSafe` | `8%` | 面部安全边距 |
| `image.grade.temperature` | 中性 `-100K ~ +150K` | 不过度偏黄或偏冷 |
| `image.grade.saturation` | `-10%`（登录 hero 可用 `grayscale`） | 降低数码感；色彩交给主影像 |
| `image.grade.blackLift` | `2%` | 暗部保留层次 |
| `image.grade.highlightRolloff` | `soft` | 高光不爆 |
| `image.grain.opacity` | `0`（UI 画布不使用噪点叠层） | 画布必须平涂干净 |
| `image.scrim` | 卡片：底部方向性深色遮罩；hero：左侧 90% → 右侧透明 + 底部补光 | 仅为文字可读，不压暗主体 |
| `image.caption` | `12–13px` 无衬线 | 图注用具体信息，不用口号 |
| `image.story.count` | `4–6` 张/故事 | 建立→中景→细节→抓拍 |
| `image.season.faces` | `3–5` 位/季 | 选角稳定，不混用无关脸 |
| `image.season.heroes` | `12–20` 张/季 | 支撑首页/样册/投放 |

**影像规则**

- 一个故事只讲一个光色世界；不要在同一屏混用暖金、冷青、玫红。
- 保留皮肤纹理、毛孔、雀斑、不对称；拒绝塑料磨皮。
- 统一视线高度与裁切；人物不要在东张西望的构图里。
- 首屏只用一张最强 hero；不要三张「都还行」的图。
- 图注写具体信息（系列、地点、年份、光线），不要写「高级感」「电影感」。
- 参考图人物五官不得作为样册主图；这是产品边界，也是视觉边界。

## 8. 组件 Tokens

| Token | 值 | 说明 |
|---|---|---|
| `component.header.height` | `64px`（管理端 `56px`） | 通栏吸顶纯色导航 + 底部 1px 发丝线；无悬浮胶囊/模糊 |
| `component.nav.link` | `13–14px` | 扁平文字项；选中项加粗 + 底部 2px 墨黑指示线 |
| `component.button.height` | `36 / 40 / 48px`（sm / md / lg） | 2px 直角实心按钮；无边距胶囊、无扫光/投影 |
| `component.button.paddingX` | `16–24px` | 主/次按钮 |
| `component.button.radius` | `2px` | 全站按钮直角；`inverse` 用于影像上的白底黑字 CTA |
| `component.input.height` | `40–44px` | 表单/搜索；`2px` 圆角、`--input` 实色底、聚焦墨黑描边 + 焦点环 |
| `component.input.radius` | `2px` | 扁平输入，无内阴影/玻璃 |
| `component.card.radius` | `2px` | 内容卡片、角色卡、订单卡、图录网格 |
| `component.card.shadow` | 无 / `--shadow-card` 近无 | 仅 1px 发丝线 + 实色表面；hover 仅描边加深 |
| `component.modal.radius` | `6px`（模态/灯箱）/ `4px`（浮层/下拉） | `surface-modal` / `surface-overlay` |
| `component.modal.maxWidth` | `1024px` | 审片灯箱 |
| `component.sidebar.width` | `256px` / 折叠 `64px` | 管理端墨黑纯色 Ink Rail 侧栏：单行导航 + 选中行白 9% 底 + 左侧 2px 朱砂条 |
| `component.table.row` | `48–52px` | 后台 |
| `component.table.font` | `13px` | 后台 |
| `component.admin.surface` | Admin 作用域双光线：Gallery Workbench Light（`#f4f4f2` 画布 / 白卡 / `#e2e2de` 发丝线 / `#111110` 墨黑侧栏）或 Darkroom（`#0d0d0d` / `#161616` / `#2a2a2a`） | 管理端默认明室，可切暗房或跟随系统（独立偏好）；不做橙色氛围渐变/光池 |
| `component.admin.ordersLedger` | 188px 账本栏（编号/客户/状态/时间）+ 内容区（4:5 封面 + 人物 + 动作 + `<details>` 备注 + 成片缩略）+ 轻微纸面投影 | 订单卡以台账/联系表代替大空白白盒；状态用「方点 + 文字」而非彩色胶囊；朱砂橙不用于订单号/分类/标题 |
| `component.theme.scope` | `<html data-surface="portal|admin">` + `data-mode="light|dark"` / `.light/.dark`；偏好 key 为 `visuna_portal_mode_v1` / `visuna_admin_mode_v1`（`light / dark / system`） | 组件只消费语义 token、不感知作用域；`index.html` 预启动同步默认光线避免 FOUC |
| `component.status` | `2px` 直角小标签 | 低饱和状态底 + 点/图标 + 文字（10–15% 色洗仅限语义状态）；待处理/制作中可用 brand，草稿/中性用灰，danger 仅错误/破坏性 |
| `component.segmented` | 1px 发丝线矩形轨道 + 墨黑/白实底选中块 | 当前选中为 `--primary` 实色块，不与页面主 CTA 同时出现多颗实色按钮 |
| `component.eyebrow` | 朱砂橙小方块 + mono 大写灰标签 | 页头 kicker 用小方块信号点替代装饰线/胶囊；每页 1 个 |
| `component.lookbook.grid` | 默认 2 列 → `md` 3 列 → `xl` 4 列（首页精选 2 → `lg` 4 列） | 样册网格最大 4 列；客户端最大内容宽 `1320px` |
| `component.lookbook.card` | 3:4 封面 + 分类/机位数 + 两行标题 | 无边框、无投影、无描述/双按钮；整卡单一按钮跳转详情 |
| `component.lookbook.detail` | 主图 ≤`500px` + 4 列内页缩略 + 右侧摘要/CTA | 分镜规划与光学/造型规范使用原生 `<details>` 渐进披露；底部最多 4 套更多样册 |
| `component.stepper` | 3 列等宽步骤条 + 单步面板 + 粘性摘要 | 当前步骤 `bg-secondary` + 朱砂小方块；已完成显示 ✓；移动端操作在面板底部，步骤切换回顶 |
| `component.character.card` | 2→3→4 列 3:4 画像卡 | 仅封面/单一徽标/骨相原型/姓名/一个文字行动；场景标签与档案细节进入 Lightbox |
| `component.delivery.gallery` | 2 列（移动）/ 3 列（桌面）3:4 成片网格 | 标题与镜头参数放图下；定妆对比与光学证书收进 `<details>` 折叠区 |
| `component.disclosure` | 原生 `<details>` + `[details[open]_&]` 图标/文案 | 默认收起，展开显示计数或「收起」；用于分镜、光学规范与交付记录 |
| `component.admin.header` | `xl` 以上左右分栏，以下自动堆叠 | 适配 1024 展开侧栏后 768px 主区，避免操作区挤压描述或横向溢出 |
| `component.admin.statStrip` | 2 列（移动）/ 4 列（桌面）`gap-px` 分段指标条 | 统一管理端概览数字，替代大/小卡混排 |
| `component.admin.mobilePane` | 移动端 `SegmentedControl` 切换双栏工作台 | 模板/模型目录限高 `280–300px`，试验场在输入样本与运行结果间切换 |
| `component.admin.workbenchSplit` | `xl` 以上 `320px + 1fr` 双栏；以下目录限高 `300px` 堆叠；目录选中为 2px 朱砂左条 | 模型管理三 Tab 共用目录 + 工作台骨架；通道行两行结构（优先级/提供商/动作 + Slug/配额），图标动作必须带 aria-label/title |
| `component.admin.logPager` | 每页 10 条 + 上/下一页 + 范围计数 | LLM 调用日志默认收起载荷，移动端表格 `min-w-[1120px]` 内部横向滚动，不撑破页面 |
| `component.footer` | 满幅深色 `#0a0a0a` + 超大低对比 `VISUNA` 字标 | 平面深色收尾，无渐变/噪点/发光 |

> 实现说明（2026-12-24，v0.4 Aperture）：
> - 共享原语位于 `src/components/ui/`：`Button`（`primary / secondary / ghost / link / inverse`，2px 直角扁平）；`Input`（2px 直角、白/深灰实底、墨黑聚焦）；`Card`（实色 + 发丝线 + 无投影）；`SegmentedControl`（发丝线矩形轨道 + 墨黑选中块 + 分隔线）；`PageHeader` / `AdminPageHeader`（朱砂小方块 + mono kicker + `.font-display` 粗体无衬线标题）。
> - `.surface-overlay`（4px）与 `.surface-modal`（6px）是唯一带投影的浮层表面；`.glass-header / .glass-sidebar / .glass-nav / .glass-panel` 纯色无模糊；`.glass-badge` 为黑色直角影像标签。
> - `index.css` 定义 `.font-display`（700 / -0.045em / 1.02）与 `.font-editorial`（600 / -0.035em），均映射到 `Instrument Sans + Noto Sans SC` 无衬线栈。
> - 客户端顶栏吸顶依赖 `body { overflow-x: clip }`（`hidden` 会创建滚动容器而破坏 sticky）。

## 9. CSS 变量映射（落地）

```css
:root {
  /* primitive */
  --v-color-gallery-0: #f4f4f1;
  --v-color-paper-0: #ffffff;
  --v-color-mist-0: #efefeb;
  --v-color-mist-1: #ecece7;
  --v-color-ink-0: #111110;
  --v-color-stone-0: #6b6b64;
  --v-color-line-0: #dcdcd6;
  --v-color-vermilion-0: #e04324;
  --v-color-vermilion-1: #bf3418;
  --v-color-vermilion-2: #ff5a36;
  --v-color-vermilion-3: #ff7a5c;

  /* semantic — gallery */
  --v-color-bg-canvas: var(--v-color-gallery-0);
  --v-color-bg-surface: var(--v-color-paper-0);
  --v-color-text-primary: var(--v-color-ink-0);
  --v-color-text-secondary: var(--v-color-stone-0);
  --v-color-border-hairline: var(--v-color-line-0);
  --v-color-accent-default: var(--v-color-vermilion-0);
  --v-color-accent-strong: var(--v-color-vermilion-1);

  /* type */
  --v-font-display: "Instrument Sans", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif;
  --v-font-body: "Instrument Sans", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif;
  --v-text-display-1: clamp(2.8rem, 6vw, 4.6rem);
  --v-text-body: 1rem;
  --v-text-caption: 0.75rem;

  /* flat chrome — 纯色无模糊 */
  --v-glass-bg: #f4f4f1;
  --v-glass-border: #dcdcd6;

  /* layout */
  --v-space-section: clamp(64px, 8vw, 128px);
  --v-layout-content: 1200px;
  --v-radius-xs: 2px;
  --v-radius-sm: 4px;
  --v-radius-md: 6px;

  /* motion */
  --v-motion-fast: 180ms;
  --v-motion-reveal: 820ms;
  --v-ease-editorial: cubic-bezier(0.16, 1, 0.3, 1);
  --v-ease-optical: cubic-bezier(0.22, 1, 0.36, 1);
}
```

### 9.1 与现有变量映射

| 现有 | 目标 |
|---|---|
| `--background` | `--v-color-bg-canvas`（明室 `#f4f4f1` / 暗房 `#0d0d0d`） |
| `--foreground` | `--v-color-text-primary`（明室 `#111110` / 暗房 `#f2f2ef`） |
| `--card` | `--v-color-bg-surface`（明室 `#ffffff` / 暗房 `#161616`） |
| `--primary` | `--v-color-action-primary-bg`（明室 `ink.0` / 暗房 `chalk.0`） |
| `--primary-foreground` | `--v-color-action-primary-text` |
| `--brand` | `--v-color-accent-default`（朱砂橙信号，点/序号/选中条） |
| `--brand-strong` | `--v-color-accent-strong`（可读强调文字/链接） |
| `--scrim` | 媒体遮罩基色与深色页脚（明室 `#0a0a0a` / 暗房 `#050505`） |
| `--border` | `--v-color-border-hairline`（明室 `#dcdcd6` / 暗房 `#2a2a2a`） |
| `--ring` / `--focus-ring` | 控件描边 / 全局键盘焦点（`2px` + `2px` offset） |
| `--radius` | `0.125rem` 基准；圆角阶梯 `@theme --radius-xs/sm 2px、md/lg 4px、xl 6px` |
| `--glass-bg / --glass-border` | 扁平壳层语义 token（纯色 + 发丝线，无模糊） |
| `--shadow-soft / card / card-hover / hero / overlay / modal` | 近无卡片投影 + 仅浮层/模态克制投影 |
| `--font-editorial` / `--font-sans-ui` | `--v-font-display` / `--v-font-body`（同无衬线栈） |
| `--font-mono` | `IBM Plex Mono`（镜号/参数/元数据） |

### 9.2 落地状态（2026-12-25，双作用域 v0.4 Aperture）

- `src/styles/themes/portal.css` 与 `src/styles/themes/admin.css`：拆为两个作用域（各 48 个语义 token、各自 Light/Dark），替代单文件 `themes.css`。Portal 保留 Gallery Light（`#f4f4f1` / `#ffffff` / `#111110` / `#dcdcd6` / `#e04324` / `#bf3418`）与 Darkroom（`#0d0d0d` / `#161616` / `#1c1c1c` / `#f2f2ef` / `#2a2a2a` / `#ff5a36` / `#ff7a5c`）；Admin 明室为 Gallery Workbench Light v2（`#f4f4f2` 明亮中性画布 / `#ffffff` 卡片 / `#111110` 正文与墨黑 Ink Rail 侧栏 / `#e2e2de` 发丝线 / `#efefec` 弱分隔 / `#696963` 次级文字），卡片使用轻微纸面投影；Admin 暗房沿用 Darkroom；`--shadow-hero: none`；保留并收敛 `--shadow-overlay / --shadow-modal`、`--selection-*`、`--on-media*`、`--focus-ring`、`--scrim`；**移除** `--glow-*`、`--grain-opacity`、`--spotlight-color`。
- `src/styles/themes.ts` 与 `src/context/AppContext.tsx`：`ThemeModePreference = light | dark | system`、`SurfaceScope = portal | admin`；移除 `lightingLocked`，按当前视图写入 `data-surface`；Portal/Admin 各自持久化并默认 `light`，旧 `visuna_lighting_mode_v1` / 旧主题 key 迁移到 Portal 并清理；监听 `prefers-color-scheme` 支持跟随系统。
- `index.html`：预启动脚本按登录角色/身份确定 `data-surface` 并解析对应偏好（含 `system` 的 `matchMedia`），预写 `data-mode`、`.light/.dark`、`data-theme` 与 `theme-color`，避免刷新闪烁；`AppearancePanel` 解锁为明室 / 暗房 / 系统三态，`AdminHeader` 提供一键明暗切换。
- `src/styles/effects.css`：**移除**全部 glow/环境光/噪点/扫光/高光/悬浮工具；保留 `.glass-header / .glass-sidebar / .glass-nav / .glass-panel`（纯色 + 发丝线）、`.glass-popover`（4px）、`.surface-overlay`（4px）、`.surface-modal`（6px）、`.glass-badge`（黑色直角标签）、`.fx-card-interactive`（仅描边变色）、`.fx-optical-frame`（内描边）与 `.fx-scrim-editorial / .fx-hero-scrim` 影像遮罩。
- `src/index.css`：Tailwind `@theme` 语义映射；圆角阶梯 `xs/sm 2px、md/lg 4px、xl 6px`；`text-xs` 13px；`.font-display` / `.font-editorial` 无衬线粗体；`body` 纯色平涂 `var(--background)`；`body { overflow-x: clip }`；全局 `:focus-visible` 2px 朱砂焦点环；`selection` 反色。
- `index.html`：加载 `Instrument Sans`（400–700）、`IBM Plex Mono`（400/500）、`Noto Sans SC`（400–900）；移除 `Instrument Serif` 与 `Noto Serif SC`；`theme-color` 随模式与作用域同步（Portal 明室 `#F4F4F1` / Admin 明室 `#F4F4F2` / 暗房 `#0D0D0D`）。
- 代码收敛：全站 `src/**/*.tsx` 700+ 处类名由大圆角/胶囊收敛为 `rounded-[2px]`、移除 `backdrop-blur-*` 与 `fx-btn-sheen`、清除香槟金 hex 与旧内阴影/悬浮位移；重写壳层（`Navbar` / `ClientLayout` / `AuthLayout` / `AdminHeader` / `AdminSidebar`）、共享原语与登录/探索/角色/预约/成片页面；管理端二级页沿用同一表面与状态语义。
- 样册 IA 重做（2026-12-24）：`ExploreView` 收敛为首页（紧凑 460px hero + 精选 4 套 + 角色前 6 位）；新增 `series` 目录（`max-w-[1320px]`、2→3→4 列、12 套分批加载、分类/搜索）与 `series-detail` 详情（500px 主图、4 列内页缩略、原生 `<details>` 分镜/光学披露、更多样册）；`LookbookCard` 移除描述/骨相/双按钮；`AppContext` 新增 `openLookbookCatalog / openLookbookDetail / closeLookbookDetail`，`ClientLayout` 视图切换自动回顶；预约台 `LookbookPickerModal` 同步精简为 2→3→4 列。
- Portal 客户侧全页面收敛（2026-12-24）：`PageHeader` 全面收敛为 30–44px 标题；`CharactersView` 改 2→3→4 列画像卡与三步静默说明条；`PromptStudioView` 改三步向导（步骤条、单步面板、桌面粘性摘要、移动端切换回顶）；`DeliveriesView` 加状态筛选、2/3 列成片网格、`<details>` 定妆/光学折叠；`LightboxModal` 标题统一 `.font-display`；`AuthLayout / LoginForm` 文案收紧；`PromptLibraryView / ImageAssetsView / PersonalWorkspaceView` 同步视觉收敛并清除旧金色 hex。
- Admin 管理端工作台收敛（2026-12-24）：`AdminPageHeader` 改为 `xl` 断点分栏；工单中心压缩为紧凑工单条（备注折叠 + 成片缩略横条）；样册管理改 4 格指标条 + 2→4 列精简目录卡（编排台移动端双栏页签 + 内页 2 列）；核心资产改指标条 + 2→4 列资产卡；审计流水移动端堆叠列表，LLM 日志分页（每页 10 条）且默认收起载荷；模板/模型目录在移动端限高、试验场增加输入/结果面板切换；全管理端移除卡片装饰阴影。
- 模型管理工作台重构（2026-12-25）：`AdminModelManagement` 三 Tab 统一目录 + 工作台；`xl` 以上 `320px` 目录 + 工作台双栏、以下堆叠且目录限高 `300px`；目录选中改 2px 朱砂左条并移除逐行 `?`；供应通道改两行结构（优先级/提供商/图标动作 + 上游 Slug/配额备注），折叠区改原生 `<details>`；默认路由改「策略 + 四槽位 + 容灾引用矩阵」；补齐搜索与表单 aria-label。
- 双作用域主题与管理端明暗切换（2026-12-25）：`AppContext` 移除 `lightingLocked`，按 `currentView` 写入 `data-surface="portal|admin"`；模式偏好拆为 `visuna_portal_mode_v1` / `visuna_admin_mode_v1`（`light | dark | system`，两作用域默认 `light`，旧 `visuna_lighting_mode_v1` 迁移到 Portal），监听 `prefers-color-scheme`；`index.html` 预启动脚本按角色与偏好同步属性与 `theme-color`；`AppearancePanel` 解锁为三态并标注作用域；`AdminHeader` 改为可点击明/暗切换；`LoginForm` 身份提示同步为「管理端 · 独立光线 / 客户端 · 画廊光线」。
- 管理端明室视觉二次校准（2026-12-25）：针对「黑底/平铺白盒廉价感」反馈，`AdminLayout` 主区收窄至 `max-w-[1360px]` 并对齐页头；`AdminSidebar` 改为墨黑 Ink Rail（单行导航、小号分组索引、选中行白 9% 底 + 2px 朱砂条），`SidebarNavUser` 触发条适配墨黑底；`AdminPageHeader` 标题收敛为 28/32px 并收紧描述行宽；`AdminOrdersPipeline` 重做为「账本栏 + 内容区」工单台账（188px rail、4:5 封面、人物小像、右侧动作列、下划线页签、`<details>` 备注、112px 成片缩略与交付摘要），订单号/分类改墨黑，状态改方点 + 文字，朱砂橙只留选中条/进行中信号/焦点；Admin 明室 token 更新为 `#f4f4f2` 画布 / `#e2e2de` 发丝线 / 墨黑侧栏 / 轻微纸面投影。
- 验证边界（`REV-2026-12-24-03`）：Chromium 1440×900 / 1024×768 / 390×844 实测通过；筛选/灯箱/Esc、角色三 tab 与上传弹窗、预约模式/摘要、管理端 8 视图与移动抽屉、导航吸顶、无横向溢出、控制台 0 应用错误；2026-12-25 新增 Admin 明室/暗房/系统三态切换、Portal 与 Admin 偏好隔离、旧 key 迁移与明室 8 视图对照度/无溢出验证。320/768 完整断点、Safari/Firefox、读屏器与低端设备帧率仍未完全验证（`ACT-UI-11 / ACT-UI-13`）。

## 10. 禁止清单

- 禁止客户端多主题色彩切换；品牌世界观不交给用户调色。
- **禁止在页面画布、卡片、页脚、侧栏、选中态、统计卡上叠渐变、环境色晕、噪点颗粒、光斑或毛玻璃模糊**；渐变只允许用于影像上的文字遮罩。
- **禁止米色/暖纸/黄铜/香槟金的伪奢华配色**；不再使用 `#F2EEE7 / #FFFDF9 / #C2A06B / #AD8152 / #e8cda8` 一类旧色。
- **禁止衬线大标题**（`Instrument Serif / Noto Serif SC`）与中文宋体标题；现代无衬线粗体 + 收紧字距是唯一 display 语言。
- 禁止胶囊按钮/标签堆叠、大圆角卡片（≥8px 常规组件）、玻璃拟态、内高光、按钮扫光、指针聚光、装饰性彩色 glow 大阴影。
- 禁止无限循环动画（pulse/shimmer/漂浮光斑）、夸张 3D 倾斜、弹跳与大面积视差。
- 禁止在 `prefers-reduced-motion` 下保留位移、缩放、模糊、视差、揭示隐藏或扫光。
- 禁止客户端正文 < 14px、图注 < 12px；后台技术元数据不小于 11px，不用小字做装饰。
- 禁止用 Unsplash 陌生人脸、低分辨率图、重复封面填版；禁止把未验证生成能力写成已交付。
- 禁止在没有 art direction 的情况下新增样册/风格；角色一致性优先于风格数量。
- 禁止把「机位/焦段/光学证书」放在购买决策第一层；放进可展开的「专业参数」。

## 11. 验收标准

- **5 秒测试**：第一眼像当代摄影美术馆/时装画册的数字展陈，而不是 AI SaaS 控制台、米色黄铜模板或后台模板。
- **画布干净度**：页面底层是纯色平涂（Portal 明室 `#f4f4f1` / Admin 明室 `#f4f4f2` / 暗房 `#0d0d0d`）；`getComputedStyle(body).backgroundImage === 'none'`；无渐变、噪点、光晕与模糊色团。
- **双作用域主题**：Portal 与 Admin 可各自切换明室 / 暗房 / 跟随系统并独立持久化；Admin 默认明室，切换互不影响；`index.html` 预启动解析对应作用域与模式，刷新无暗色闪烁。
- **中性单色**：页面 UI 只使用黑白灰色阶 + 小面积朱砂橙信号；页面色彩由摄影作品提供。
- **影像占比**：首屏 ≥ 60% 是影像；一个 section 只有一个视觉主角；影像以 2px 直角画框 + 方向性遮罩置于干净画布上。
- **层次**：至少可辨认 平涂画布 → 纯白/炭灰卡片 → 影像 → 浮层/模态；去掉全部投影后顺序仍成立。
- **字体**：最多 2 个 family（display + body，均为无衬线）+ mono 元数据；大标题 700 收紧字距；正文 ≥ 14px。
- **圆角与表面**：常规控件/卡片 `2px`、浮层 `4px`、模态 `6px`；无胶囊形状（圆点/头像除外）；卡片仅 1px 发丝线、无悬浮位移。
- **强调色**：朱砂橙 + 状态色合计 ≤ 视口 5–8%；进行中/待处理→brand，草稿/中性→灰，danger 仅真实错误/破坏性操作。
- **动效**：入场/滚动/交互驱动，均有明确目的；无按钮扫光、无背景光晕、无无限循环；图片 hover ≤ 1.05。
- **减少动效**：`prefers-reduced-motion` 下内容全部可见（无 `reveal-ready` 隐藏），只保留 120ms 淡入。
- **移动测试**：390 宽无横向溢出，登录表单与卡片完整可见；首屏标题不出现孤字断行；吸顶导航滚动时保持 `top=0`。
- **真实性**：影像、证书、授权与文案一致；不用视觉掩盖未实现能力。
