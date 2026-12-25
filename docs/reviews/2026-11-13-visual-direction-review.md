# 视觉方向与设计 Tokens 评审

> 评审编号：`REV-2026-11-13-03` · 类型：`review` · 范围：客户端 + 管理端视觉方向、设计系统、影像 art direction · 状态：待决策 · 代码版本：`fdac24e`（`feature/autonomous-theme-exploration`，含 `REV-02` 后改动） · 评审日期：2026-11-13
> 承接：`REV-2026-11-13-01`（全局 UX）+ `REV-2026-11-13-02`（证据复核） · 评审角色：产品经理 / 高级 UI/UX / 视觉设计（AI 协作） · 代码改动：无

## 1. 结论摘要

- **一句话结论**：Visuna 现在不是「高端商业写真」，而是「一个带摄影图片的 SaaS 演示」；问题不在单个组件，而在**品牌世界观、影像资产、版式语法**三层。
- **红**：影像 art direction、品牌一致性、版式、色彩、材质、管理端视觉。
- **黄**：字体、动效、组件规范、可访问性。
- **绿**：编辑式排版的意图、R&D 四步流程、样册正片编排、图片 fallback 与空状态。
- **推荐方向**：**Editorial Atelier（编辑部影棚）**——像一本由摄影总监亲自编排的时装年刊，而不是 AI 工具的控制台。
- **关键判断**：只换颜色和圆角救不了；**高端感 70% 来自影像，30% 来自版式**。Tokens 是必要的契约，但不是充分条件。
- 本次只做评估与 token 提案，**未修改代码**。

### 视觉成熟度

| 维度 | 判断 | 说明 |
|---|---|---|
| 影像 art direction | 红 | 仅 7 张本地图，1024/896px，风格不统一，重复使用 |
| 品牌一致性 | 红 | 3 套主题 × 明暗 = 6 种品牌表达，用户可改品牌色 |
| 版式 | 红 | 等权卡片网格，缺少 hero、跨页、留白、图注节奏 |
| 色彩 | 红 | 琥珀/青/玫红高饱和 UI 色，缺少单一克制强调色 |
| 材质 | 红 | 玻璃、渐变、阴影、扫光、胶囊徽章 = SaaS 语言 |
| 字体 | 黄 | Cormorant + Plus Jakarta 的「婚礼 + 创业公司」组合 |
| 动效 | 黄 | 有克制意图，但 sheen / zoom / stagger 仍是装饰 |
| 组件 | 黄 | 统一度尚可，但圆角、徽章、字号层级过多 |
| 管理端 | 红 | 琥珀渐变 + 指标卡 + 彩色状态 = 后台模板 |
| 可访问性 | 黄 | 10–11px 文字、可点击 div、焦点管理不足 |

## 2. 评审边界与方法

- 前置：`REV-01` / `REV-02` 已处理定位、权限、门禁等实现问题；本评审只聚焦视觉，不重复其结论。
- 评审对象：`src/styles/themes.css`、`themes.ts`、`effects.css`、`animations.css`、`index.css`，客户端与管理端核心视图，`public/assets/images` 的 7 张本地影像。
- 外部参考：高端摄影工作室、奢侈/编辑品牌、AI 摄影工具、Awwwards 摄影分类与编辑设计文章；检索/打开日期 2026-11-13，详见第 4 节。
- 方法：静态代码与视觉规则走查 + 外部样本对比 + 设计系统推导。
- 未覆盖：浏览器逐页截图、真实设备响应式、真实生成影像质量、拍摄/生成成本、字体授权。
- 重要限制：**本次没有新增影像资产**。因此 token 只能定义「怎么用图」，不能替代「拍什么图 / 生成什么图」。

## 3. 为什么现在看起来像 Demo

### 3.1 让用户切换品牌主题，是「demo 功能」

`AppearancePanel.tsx` 向所有用户暴露「暗房金盐 / 冷调包豪斯 / 东方朱砂」三套主题，并支持明暗切换。结果是 6 种品牌表达：

- 高端品牌不把调色盘交给用户。用户选的不是「外观」，是「这家店到底是谁」。
- 三套主题的强调色分别是 `#f59e0b`（亮琥珀）、`#38bdf8`（电光青）、`#f43f5e`（玫红），都更像 AI 工具，而不是高定影棚。
- 默认 `dark` + 玻璃顶栏 + 琥珀光，第一眼是「夜间 SaaS 控制台」，不是「摄影展厅」。

**判断**：客户端只保留一个品牌主题；深色只作为 `darkroom` 审片模式。主题切换是内部设计探索，不应成为用户功能。

### 3.2 色彩是「UI 强调色」，不是「摄影品牌色」

`themes.css` 用的是 Tailwind 级别的高饱和色：amber、cyan、rose。它们适合按钮、图表、状态，不适合承担「高定」：

- 亮琥珀像威士忌/促销，不像氧化黄铜。
- 电光青是科技/数据色，直接削弱「人像、肤色、温度」。
- 玫红接近节日/美妆，容易落入「影楼」而不是「时装编辑」。

**判断**：一个品牌强调色——氧化黄铜；牛血红只做危险/限定；其余全是纸白、墨黑、石灰、发丝线。强调色面积不超过视口 10%。

### 3.3 字体是「婚礼请柬 + 创业公司」

`index.css` 使用：

- `Cormorant Garamond`：高对比衬线，优雅，但大量用于婚礼/香氛/轻奢，容易「模板化」。
- `Plus Jakarta Sans`：友好、几何、创业公司感，和「高定摄影」不匹配。

同时页面大量使用 10–11px 的等宽大写标签，形成「每个字段都要解释」的视觉噪音。高端编辑式排版通常：

- 一个大衬线标题 + 一个安静的无衬线正文；
- 图注小、少、具体；
- 不靠等宽字体装饰普通信息。

**判断**：过渡期用 `Instrument Serif` + `Instrument Sans`（免费、当代编辑感），中文用 `Noto Serif SC` + `Noto Sans SC`；有预算后再上 `Canela` / `Editorial New` + `Neue Haas Grotesk` / `Suisse Int'l`。

### 3.4 材质是「后台仪表盘」

`effects.css` 里有 `glass-header`、`glass-sidebar`、`glass-popover`、`glass-badge`、`fx-ambient-spotlight`、`fx-btn-sheen`、`surface-atelier`。这些词本身很讲究，但视觉结果是：

- 毛玻璃 + 渐变 + 内高光 + 扫光 = SaaS / 游戏 UI。
- `rounded-2xl` / `rounded-xl` 卡片 + 彩色胶囊徽章 = 模板站。
- 卡片阴影、悬浮抬升、主色 glow = 电商促销。

高端影棚的材质是：纸、墨、银盐、发丝线、哑光、低对比阴影；不是玻璃和光晕。

**判断**：客户端 0–2px 圆角、1px 发丝边、无卡片阴影、无玻璃、无渐变、无扫光；保留 2–3% 胶片颗粒，但只加在 campaign 影像上。

### 3.5 版式是「等权卡片」，不是「编辑跨页」

`ExploreView`、`CharactersView`、`DeliveriesView` 都是同一个语法：

- 页面头（kicker + 标题 + 描述 + 按钮）
- 筛选/搜索
- 3 列等权卡片
- 每张卡片 6–10 个字段 + 2 个按钮

结果是：**每个东西都一样重要，所以没有东西重要**。高端编辑式版式靠：

- 一个 hero（一张最强图）；
- 一个非对称跨页（8/4、7/5）；
- 大小节奏（大图 → 小图 → 图注 → 留白）；
- 一屏只回答一个问题。

`ExploreView` 的卡片同时出现：分类、机位数、预研室上架、标题、副标题、描述、适配骨相、张数、机位、远/中/近、查看样册、以此定制。用户无法在 3 秒内做决定。

**判断**：删掉 60% 的卡片元数据；把「适合谁 / 交付什么 / 多久多少钱」放在第一层，把「机位/焦段/布光」放进可展开的「专业参数」。

### 3.6 影像资产是最大的短板

`public/assets/images` 只有 7 张图：

- 3 张样册封面：896×1200；
- 3 张角色/模特：1024×1024；
- 1 张用户原图：1024×1024，且与电商模特图大小相同，疑似重复。

这带来三个问题：

1. **没有 campaign**：高端摄影工作室一季至少有 12–20 张同光色、同 casting、同 grade 的 hero；现在是几张孤立的图。
2. **没有分辨率**：1024px 在桌面 hero/Retina 上必然发虚；高端感首先来自「细节经得起放大」。
3. **没有选角/光线一致性**：不同脸、不同光、不同背景混排，读者感受到的是「素材库」，不是「一家工作室的作品」。

> 这是本次评审最重要的结论：**不解决影像，任何 tokens 都只能让 demo 更干净，不能让它更贵。**

### 3.7 动效是「装饰」，不是「摄影」

`animations.css` 的意图是好的：区分前台 280–550ms、后台 150–180ms，尊重 reduced motion。但实际使用中：

- `fx-btn-sheen` 扫光；
- `anim-lens-zoom` 1.035 悬浮；
- `anim-stagger-grid` 每个卡片错峰；
- `fx-ambient-spotlight` 彩色光晕。

这些让页面「动」，但没有让页面「静」。高端摄影的动效应像翻画册：慢、轻、少；一屏最多一个运动主体。

**判断**：图片揭示 700ms、hover 1.02、页面 400ms 淡入；删除扫光/弹跳/夸张视差/彩色光晕；一屏最多一个动效。

### 3.8 文案把「制作参数」当「购买理由」

客户端第一层大量出现：

- `BESPOKE AI PHOTOGRAPHY`
- `VISUAL DNA`
- `CONTACT SHEET`
- `三机位/焦段/布光/光学证书`
- `商用免版权纠纷认证`

这些词对摄影总监有用，对客户不是购买理由。高端工作室的文案通常更少、更具体、更有画面：

- 「在上海的雨夜，拍一组你自己的电影剧照。」
- 「4–6 张成片，含一套可商用授权。」
- 「先看试拍，再决定是否拍整套。」

**判断**：客户端先讲结果与场景，专业术语放「专业参数」折叠区；一页最多 1–2 个英文 kicker。

### 3.9 管理端视觉泄漏到客户端

`AdminSeriesManagement` 使用 `emerald-500` / `amber-500` 硬编码语义色；后台侧栏是琥珀渐变；工单卡是彩色状态胶囊。这些「后台语言」也出现在客户端的「预研室上架」徽标、状态标签、认证徽章里。

**判断**：客户端只保留「作品、故事、信任、行动」；后台才允许高密度、状态色、技术标签。两端共享材质与字体，但不共享信息密度。

## 4. 全网参考：三类样本

### 4.1 高端摄影工作室 / 摄影师

| 参考 | 视觉特征 | 可借鉴 | 不照搬 |
|---|---|---|---|
| [Lara Jade](https://www.larajade.com/) | 纯白背景、大幅编辑图、极简导航、大量留白；用白底让肤色与彩妆发色准确 | 让照片先说话；白底 + 大图 + 间距 | 纯白容易空；需要有强影像支撑 |
| [John & Joseph](https://johnandjoseph.com/) | 黑白 hero、一句 Harper's Bazaar 引语、masonry 作品墙、极少 chrome | 一句话社会证明，替代一排徽章 | 婚礼行业语境，不能直接套用 |
| [Dondre Green](https://dondregreen.com/) | 巨大字标、作品网格、Art Director / Photographer 并列；字标就是品牌 | 字标即识别；图像序列而不是卡片 | 网格过多会像作品集，不像工作室 |
| [Monaris](https://www.monaris.me/) | 黑金电影感、单一 hero、胶片叙事、极简菜单 | 一个 hero + 电影色调；先 mood 后 grid | 金色不要亮金，避免「土豪金」 |
| [Awwwards Photography](https://www.awwwards.com/websites/photography/) | 全幅图、大字号、少量导航、慢动效 | 图片占首屏、导航退后 | 不要为了获奖加 custom cursor / 过度动效 |

### 4.2 奢侈 / 编辑品牌

| 参考 | 视觉特征 | 可借鉴 | 不照搬 |
|---|---|---|---|
| [The Row](https://www.therow.com/) | 一张 campaign 图、极小导航、几乎无文案；靠一张图和一个字标成立 | 少即是多；首屏只放一张最强图 | Visuna 需要解释 AI 流程，不能学它「什么都不说」 |
| [Loewe](https://www.loewe.com/usa/en/home) | 大画幅 campaign、艺术/工艺故事、编辑式节奏；logo 很小 | 用故事编排页面，而不是卡片列表 | 电商信息复杂，不能照搬留白比例 |
| [Byredo](https://www.byredo.com/us_en) | 全幅静物、极简 logo、无卡片容器；产品图承担品牌 | 让影像满屏；去掉容器 | 品类不同，不能只学「白底 + 小 logo」 |
| [Baseline Studio](https://www.baseline.agency/) | 大字、严格网格、一个想法贯穿；「sameness is the default setting」 | 字体与版式的自信；coherence | 它是 agency，不是摄影工作室；不能照搬长文 |

### 4.3 AI 摄影 / 工具

| 参考 | 视觉特征 | 可借鉴 | 不照搬 |
|---|---|---|---|
| [Aragon](https://www.aragon.ai/) | 亮色 SaaS、before/after、信任 logo 墙、价格/步骤 | 转化路径、信任信息、before/after 证明 | 高饱和 SaaS 视觉会杀死「高定」 |
| [HeadshotPro](https://www.headshotpro.com/) | 白底 + 大标题 + 步骤 + 价格 + 退款保证 | 把「怎么交付」讲清楚 | 模板化 hero、促销色、密集 CTA |
| [Magic Studio](https://magicstudio.com/) | 插画/手写元素、轻松语气、免费预览 | 「先看再付」的信任设计 | 轻松插画不属于高定摄影 |
| [Claid](https://claid.ai/) | 产品拼贴、工具矩阵、API/企业导向 | 用结果图证明能力 | 工具矩阵/API 叙事不适合 C 端工作室 |

### 4.4 共同规律

高端样本的共同点不是「金色 + 衬线」，而是：

1. **摄影占绝对主导**：首屏一张图，图像占 60% 以上；文字退后。
2. **导航极少**：3–5 个链接，字标小，没有徽章墙。
3. **字体有自信**：一个大 display + 一个安静 body；不靠 10 种字号。
4. **色彩克制**：纸白/墨黑/一个暖强调；没有青/紫/玫红渐变。
5. **版式像出版物**：非对称、跨页、图注、留白；不是等权卡片。
6. **社会证明极简**：一句媒体引语、一个客户名，而不是一排彩色 badge。
7. **动效慢而少**：翻页/揭示，不是扫光/弹跳。

AI 工具样本的共同点是「转化优先」：亮色、before/after、信任 logo、价格表、步骤卡。它们**适合借鉴流程，不适合借鉴视觉**。

**Visuna 现在的问题，是把「编辑式文案」和「AI 工具组件」混在一起：说的是高定，看起来是 SaaS。**

## 5. 最佳视觉方向：Editorial Atelier

### 5.1 North Star

> **像一本由摄影总监亲自编排的时装年刊，打开在屏幕上。**
> 不是「AI 生成器」，不是「影楼模板」，不是「奢侈品电商」。

### 5.2 为什么是它

- **适配产品**：Visuna 卖的是「主题样册 + 三机位 + 角色一致性 + 商用交付」，本质是编辑式摄影服务，不是工具。
- **适配双端**：客户端用 Gallery Light（纸白/墨黑/黄铜）；管理端用 Darkroom（煤黑/羊皮纸/黄铜）。同一品牌，两种光线，不需要三套主题。
- **适配中文/全球**：东方审美可以用「纸、墨、朱砂、留白」表达，不需要龙/云纹/红金；全球编辑感用「大图、衬线、网格」表达。
- **避开同质化**：不做「白立方极简」（太像模板），不做「AI 赛博」（太像工具），不做「婚礼柔光」（太像影楼）。

### 5.3 七个原则

1. **Photography first**：一屏一个视觉主角；图片 ≥ 60% 首屏；UI 退到边缘。
2. **One brand, two lights**：Gallery Light / Darkroom；客户端不让用户换主题。
3. **Editorial rhythm**：hero → 跨页 → 细节 → 图注 → 留白；不是 3 列卡片。
4. **Restraint**：一个强调色、两个字体、三种圆角；无玻璃/渐变/扫光/胶囊。
5. **Tactile print**：纸白、墨黑、发丝线、2–3% 颗粒；像印刷品，不像仪表盘。
6. **Slow motion**：700ms 图片揭示、240ms UI；一屏最多一个运动。
7. **Truthful luxury**：不靠 badge 装高级；用作品、流程、授权、可验证的交付说话。

### 5.4 停止 / 开始

| 停止 | 开始 |
|---|---|
| 三套主题 + 用户调色 | 一个品牌 + 明暗两种光线 |
| 亮琥珀/电光青/玫红 | 纸白/墨黑/氧化黄铜/牛血红 |
| 玻璃、渐变、扫光、卡片阴影 | 哑光纸面、发丝线、0–2px 圆角 |
| 3 列等权卡片 | 全幅 hero + 非对称跨页 + 图注 |
| 10–11px 等宽标签 | 16px 正文 + 12px 图注 + 少量大写 |
| 一排彩色徽章 | 一句媒体引语 / 一个客户名 / 一个可验证凭证 |
| 每个 section 都 stagger | 一屏一个运动主体 |
| Unsplash/AI 头像填版 | 一季 12–20 张同 art direction 的 campaign |

## 6. 页面级视觉重排

| 页面 | 现在 | 目标 | 关键动作 |
|---|---|---|---|
| 主题样册 `Explore` | 页面头 + 筛选 + 3 列卡片 + 角色区 | 杂志封面 + 章节索引 | 一张全幅 hero；样册按「章节」排，不是等权卡；卡片只留 3 个决策信息 |
| 样册详情 / Lightbox | 弹窗 + 缩略图 + 参数折叠 | 审片室 / viewing room | 全屏图序列、图注、底部极简 CTA；参数放抽屉 |
| 角色资产库 `Characters` | 3 tab + 卡片 + 长解释 | 人像墙 / passport | 大脸、少字；状态用时间线；认证只放可验证信息 |
| 预约台 `Studio` | 3 步表单 + 卡片 + 右栏确认单 | 编辑式 split layout | 左图右表单；罗马数字步骤；价格/ETA/授权在第一层 |
| 成片 `Deliveries` | 卡片 + 3 图 + 证书卡 | 相册跨页 + 文档 | 全幅相册；授权/证书做成「文件页」，可下载 |
| 工单中心 `AdminOrders` | 卡片列表 + 琥珀状态 | 暗房 contact sheet + 队列 | 左图右表；等待时长/负责人/SLA；状态点 + 文字 |
| 主题预研 `R&D` | 深色技术面板 | 暗房实验室 | 保留四步；mono 只做技术标签；减少彩色 glow |
| 登录 | 双栏 + 身份卡 + 自动密码 | 一张图 + 字标 + 身份索引 | 全幅人像；身份选择像杂志目录；演示态明确标注 |

## 7. 视觉 Tokens 摘要

完整规范见 [`docs/design/visual-tokens.md`](../design/visual-tokens.md)；机器可读版本见 [`visuna.tokens.json`](../design/tokens/visuna.tokens.json)。

### 7.1 核心色彩

| 角色 | Token | 值 |
|---|---|---|
| 画布 | `color.bg.canvas` | `#FBF9F4` 纸白 |
| 正文 | `color.text.primary` | `#0B0A08` 墨黑 |
| 次级文字 | `color.text.secondary` | `#6F6A61` 石灰 |
| 发丝线 | `color.border.hairline` | `#D9D2C5` |
| 品牌强调 | `color.accent.default` | `#A67C52` 氧化黄铜 |
| 可读强调 | `color.accent.strong` | `#7E5C3A` 深黄铜 |
| 危险/限定 | `color.state.danger` | `#6E2A2A` 牛血红 |
| 暗房画布 | `color.bg.canvas`（darkroom） | `#0E0D0B` 煤黑 |
| 暗房正文 | `color.text.primary`（darkroom） | `#EFE8DC` 羊皮纸 |

### 7.2 字体与字号

| Token | 值 |
|---|---|
| `font.family.display` | `Instrument Serif` → `Cormorant Garamond` → `Noto Serif SC` |
| `font.family.body` | `Instrument Sans` → `Inter` → `Noto Sans SC` |
| `font.size.display-1` | `clamp(3.5rem, 7vw, 5.5rem)` |
| `font.size.h1` | `clamp(2.25rem, 4vw, 3.5rem)` |
| `font.size.body` | `1rem`（客户端下限 16px） |
| `font.size.caption` | `0.75rem`（12px） |
| `font.leading.body` | `1.65` |

### 7.3 间距、圆角、阴影

| Token | 值 |
|---|---|
| `space.section` | `clamp(64px, 8vw, 128px)` |
| `layout.content` | `1200px` |
| `layout.max` | `1440px` |
| `layout.gutter` | `clamp(24px, 4vw, 64px)` |
| `radius.none` | `0` |
| `radius.xs` | `2px` |
| `radius.sm` | `4px`（仅后台） |
| `shadow.none` | `none`（默认） |
| `shadow.overlay` | `0 24px 80px -24px rgba(11,10,8,.35)` |

### 7.4 动效

| Token | 值 |
|---|---|
| `motion.duration.fast` | `160ms` |
| `motion.duration.base` | `240ms` |
| `motion.duration.reveal` | `700ms` |
| `motion.ease.editorial` | `cubic-bezier(.16,1,.3,1)` |
| `motion.scale.hover` | `1.02` |

### 7.5 影像

| Token | 值 |
|---|---|
| `image.aspect.hero` | `16 / 9` 或 `3 / 2` |
| `image.aspect.editorial` | `3 / 4` |
| `image.quality.hero` | `2400px` 长边 |
| `image.grade.saturation` | `-10%` |
| `image.grade.blackLift` | `2%` |
| `image.grain.opacity` | `0.02–0.03` |
| `image.story.count` | `4–6` 张/故事 |
| `image.season.faces` | `3–5` 位/季 |
| `image.season.heroes` | `12–20` 张/季 |

### 7.6 CSS 变量示例

```css
:root {
  --v-color-paper-0: #fbf9f4;
  --v-color-ink-0: #0b0a08;
  --v-color-brass-1: #a67c52;
  --v-color-brass-2: #7e5c3a;

  --v-color-bg-canvas: var(--v-color-paper-0);
  --v-color-text-primary: var(--v-color-ink-0);
  --v-color-accent-default: var(--v-color-brass-1);
  --v-color-accent-strong: var(--v-color-brass-2);

  --v-font-display: "Instrument Serif", "Cormorant Garamond", "Noto Serif SC", serif;
  --v-font-body: "Instrument Sans", "Inter", "Noto Sans SC", sans-serif;
  --v-text-display-1: clamp(3.5rem, 7vw, 5.5rem);
  --v-text-body: 1rem;
  --v-text-caption: 0.75rem;

  --v-space-section: clamp(64px, 8vw, 128px);
  --v-layout-content: 1200px;
  --v-radius-none: 0;
  --v-radius-xs: 2px;
  --v-motion-reveal: 700ms;
  --v-ease-editorial: cubic-bezier(0.16, 1, 0.3, 1);
}
```

### 7.7 Token 治理

1. **客户端只用一个品牌主题**；三套主题从用户面板移除（可保留为内部实验）。
2. **组件只消费语义 token**；禁止 raw hex、`rounded-2xl`、`text-[10px]`、`shadow-lg`。
3. **一个强调色**；新增颜色必须走评审，不允许「再加一个主题」。
4. **影像 token 优先于组件 token**；没有 art direction 的新页面不允许上线。
5. **Token 变更要留记录**；每次修改 `visual-tokens.md` 或 JSON，必须在 `docs/reviews/` 留评审/决策。

## 8. 迁移路径

### Phase 0：冻结与审计

- 冻结新增主题、颜色、圆角、字体、徽章。
- 扫描全站 raw hex、`text-[10px]`、`rounded-2xl`、`shadow-lg`、`glass-*`、`fx-btn-sheen`。
- 建立「允许使用的 token 清单」。

### Phase 1：一套品牌，两种光线

- 客户端切到 Gallery Light；管理端/R&D 用 Darkroom。
- 移除客户端主题切换；保留明暗偏好（可选）。
- 接入 primitive/semantic CSS 变量；删除三套主题的彩色主色。

### Phase 2：重排客户主线

- 先做 Explore / 样册详情 / Studio / Deliveries 四个页面。
- 每个页面先做「一张 hero + 一个跨页 + 一个 CTA」，再补功能。
- 删除卡片套卡片、彩色徽章、内部术语。

### Phase 3：建立影像 campaign

- 一季 3–5 位模特、12–20 张 hero、4–6 张/故事。
- 统一光线、grade、crop、casing；保留皮肤纹理。
- 先有影像，再谈组件；没有影像的页面不上线。

### Phase 4：管理端暗房化

- 工单中心改队列/看板；R&D 保留四步；资产库统一检索。
- 后台用纸白/墨黑/黄铜 + 发丝线；去掉琥珀渐变、玻璃、彩色胶囊。
- 状态用「点 + 文字」，不用颜色单独表达。

### Phase 5：验收与复盘

- 5 秒测试、印刷跨页测试、移动端单手测试、对比度/键盘测试。
- 记录 `REV-2026-11-13-03` 的行动项状态；必要时开 followup。

## 9. 验收标准

1. **5 秒测试**：第一眼像摄影工作室/杂志，而不是 AI SaaS 控制台。
2. **影像占比**：首屏 ≥ 60% 是影像；一屏一个视觉主角。
3. **字体**：最多 2 个 family；客户端正文 ≥ 16px；图注 ≥ 12px。
4. **圆角**：客户端 0–2px；全站不超过 3 种圆角。
5. **强调色**：≤ 视口 10%；只有氧化黄铜（+ 牛血红作危险/限定）。
6. **界面元素**：无玻璃、无渐变、无扫光、无彩色胶囊、无卡片大阴影。
7. **一屏一个 CTA**：主按钮墨黑/纸白，不用高饱和彩色。
8. **印刷测试**：截屏后能作为杂志跨页成立。
9. **移动测试**：单手可完成预约；首屏图不被文字挤出。
10. **真实性**：影像、证书、授权与文案一致；不用视觉掩盖未实现能力。

## 10. 待产品拍板

1. 是否确认 **Editorial Atelier** 为唯一视觉方向？
2. 是否移除客户端三主题切换，只保留 Gallery Light + Darkroom？
3. 是否按新 art direction 制作首批 12–20 张 campaign 影像（拍摄或生成）？
4. 字体是否先采用 Instrument Serif / Instrument Sans 过渡，还是直接采购 Canela / Neue Haas？

## 11. 相关文档

- [视觉 Tokens v0.1](../design/visual-tokens.md)
- [DTCG Tokens JSON](../design/tokens/visuna.tokens.json)
- [设计系统索引](../design/README.md)
- [Web 体验与产品结构全局评审](./2026-11-13-web-ux-global-review.md)（`REV-2026-11-13-01`）
- [评审档案索引](./README.md)
- [文档总索引](../README.md)
- [AI 协作手册](../agent-handbook.md)
