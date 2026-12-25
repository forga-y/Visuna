# 设计系统

> 长期视觉规范与设计 tokens。**评审判断放 `docs/reviews/`；这里放可复用的设计决策与实现契约。**
> 状态：`v0.4 Aperture / Monochrome Gallery 已接入代码`（2026-12-24，`REV-2026-12-24-03` 续作重做；2026-12-25 拆为 Portal / Admin 双作用域主题并解锁管理端明暗跟随）；单一品牌、双作用域、各有 Light / Dark：Portal 默认 Gallery Light（中性近白画廊），Admin 默认 Gallery Workbench Light（中性工作台纸）+ Darkroom（中性石墨暗房），两作用域独立偏好（明室 / 暗房 / 跟随系统）。
> 执行标准：[`UX_UI 视觉方向与现代化体验升级规范.md`](./UX_UI%20视觉方向与现代化体验升级规范.md)（聚焦核心、注意力管理、渐进式披露、以任务为中心组织布局与统一品牌语言）。

## 1. 文件

```text
docs/design/
├─ README.md                         # 本文件：方向、使用规则、状态
├─ visual-tokens.md                  # 颜色/字体/间距/圆角/动效/影像 tokens
├─ inspiration/
│  └─ omp-portrait-patterns.md       # 外部产品 OMP 的可复用模式（借结构，不借皮肤）
└─ tokens/
   └─ visuna.tokens.json             # DTCG 2025.10 兼容的机器可读 tokens
```

## 2. 视觉方向

**Aperture / Monochrome Gallery（单色展厅）**：像当代摄影美术馆/时装画册的展陈，而不是「米色 + 黄铜 + 金光」的伪奢华模板。高级感来自克制的黑白灰、精准的排版比例、留白、发丝线与摄影作品本身的色彩，而不是堆叠装饰特效。

- 一个品牌、两个作用域、两种光线：**Portal**（客户端/登录）默认 Gallery Light、可切 Darkroom 或跟随系统；**Admin**（工坊后台/R&D）默认 Gallery Workbench Light、可切 Darkroom 或跟随系统；两作用域各自维护 CSS token 与模式偏好，互不影响。
- 中性画廊底色：明室为近白纸 `#f4f4f1` + 纯白卡片 `#ffffff` + 墨黑 `#111110` + 中性发丝线 `#dcdcd6`；暗房为中性石墨黑 `#0d0d0d` + 炭灰卡片 `#161616` + 暖白 `#f2f2ef` + 深灰发丝线 `#2a2a2a`。**不使用米黄/羊皮纸/黄铜金**，不做多色径向渐变、噪点颗粒或环境色晕。
- 单点信号色：仅保留一枚**朱砂橙**（明室 `#e04324` / 可读文字 `#bf3418`，暗房 `#ff5a36` / 可读文字 `#ff7a5c`），用于指示点、序号、小面积状态、焦点与少量关键标记；其余一律黑白灰。页面色彩由摄影作品提供。
- 平面优先与建筑感直角：控件与卡片统一 `2px` 直角、1px 发丝线描边、实色表面；浮层 `4px`、模态 `6px` 是唯一允许圆角略大和克制投影的表面。**不使用胶囊按钮/标签、毛玻璃模糊、光晕、扫光、内高光、装饰渐变**。
- 现代无衬线编辑排版：`Instrument Sans` + `Noto Sans SC` 同时承担标题与正文，以粗字重（600–700）与收紧字距（`-0.035em ~ -0.045em`）建立编辑气场；不使用中文宋体/衬线大标题；`IBM Plex Mono` 仅用于镜号/参数/标签等元数据。
- 有目的的动效：保留页面入场、`[data-reveal]` 滚动揭示、hero 影像轻缩放与图片 hover 1.05 缩放；移除按钮扫光、指针聚光、卡片悬浮位移与所有无限环境动画。

## 3. 使用规则

1. **客户端只使用一个品牌主题**；不再让用户切换「暗房金盐 / 冷调包豪斯 / 东方朱砂」。深色仅作为同品牌 `darkroom` 审片模式。
2. **组件只消费语义 token**，不写 raw hex（影像遮罩与数据驱动的色板预览除外）、不写任意圆角/字号；优先使用共享原语与 `fx-* / anim-* / glass-*` 语义工具类。作用域由 `<html data-surface="portal|admin">` 切换，两套作用域 CSS 共享同一 token 契约。
3. **渐变不是界面语言**：页面背景、卡片、页脚、侧栏、选中态、统计卡一律平涂；渐变只允许用于影像上的文字可读性遮罩（`fx-scrim-editorial / fx-hero-scrim`）。
4. **一个屏幕一个主 CTA**；主按钮用墨黑/纯白直角实底，影像上可用 `inverse` 纯白底黑字，不用高饱和彩色按钮。
5. **一个屏幕一个视觉主角**；首屏最多一张 hero，不做三张等权大图。
6. **影像即品牌**：新页面必须先有 art direction，再谈组件；禁止用不一致的 AI/Unsplash 头像填版，禁止把未验证风格批量铺开。
7. **Editorial Test**：截屏后应像摄影展墙/时装画册跨页；去掉所有装饰与投影后，层级仍由字号、留白、发丝线与实色表面成立。
8. **Token 变更需评审**：新增颜色、字体、圆角、阴影、动效曲线或材质规则，必须在 `docs/reviews/` 留记录。

## 4. 当前状态

- 方向：已拍板并接入——**Aperture / Monochrome Gallery v0.4** 单品牌双光线；取代 v0.3 Clean Canvas 的暖纸/黄铜/衬线/玻璃方向（旧结论见评审档案，不回写历史）。
- Tokens：已接入 `src/styles/themes/portal.css`（Portal Gallery Light / Darkroom）、`src/styles/themes/admin.css`（Admin Gallery Workbench Light / Darkroom）、`src/styles/effects.css`、`src/index.css` 与 `index.html`。Portal 明室 `--background #f4f4f1` / `--card #ffffff` / `--foreground #111110` / `--border #dcdcd6` / `--brand #e04324`；Admin 明室 `--background #f4f4f2` / `--card #ffffff` / `--foreground #111110` / `--border #e2e2de` / `--border-subtle #efefec` / `--muted-foreground #696963` / `--sidebar-bg #111110`（墨黑 Ink Rail，明暗共用）；两作用域暗房沿用 Darkroom（`#0d0d0d` / `#161616` / `#f2f2ef` / `#2a2a2a` / `#ff5a36`）。
- 已落地：
  - 画布与表面：`body` 纯色平涂 `--background`；`.glass-header / .glass-sidebar / .glass-nav / .glass-panel` 改为纯色 + 1px 发丝线（无模糊、无阴影）；`.glass-badge` 为黑色直角影像标签；`.surface-overlay`（4px）与 `.surface-modal`（6px）是仅有的带投影浮层；移除全部 `--glow-* / --grain-opacity / --spotlight-color`、`.fx-btn-sheen`、环境光斑与扫光工具；仅保留 `.fx-scrim-editorial / .fx-hero-scrim` 影像遮罩。
  - 排版：`index.html` 加载 `Instrument Sans`（400–700）、`Noto Sans SC`（400–900）、`IBM Plex Mono`（400/500）；移除 `Instrument Serif / Noto Serif SC`；`.font-display` 为 700 收紧字距粗体无衬线，`.font-editorial` 统一为同一无衬线 600；`theme-color` 为 `#F4F4F1`。
  - 圆角与阴影：`--radius-xs/sm 2px`、`md/lg 4px`、`xl 6px`；全站 700+ 处类名收敛为 `rounded-[2px]`（胶囊仅保留小圆点、头像与加载 spinner）；卡片去投影、去悬停位移；描边与状态以实色/发丝线表达。
  - 壳层与页面：`Navbar` 通栏吸顶纯色导航 + 底部 2px 墨黑选中线；`ClientLayout` 满幅深色页脚（超大 `VISUNA` 底纹字标）；`AuthLayout` 黑白时装影像翼 + 扁平登录面板；`ExploreView` 紧凑首屏 + 精选 4 套样册 + 角色预览（首页不再承载全部目录与搜索）；`LookbookCatalogView` 全部样册目录（分类/搜索、12 套分批加载）与 `LookbookDetailView` 样册详情（500px 主图 + 内页缩略 + 精简摘要 + 分镜/光学折叠渐进披露 + 更多样册）；`AdminHeader/AdminSidebar` 通栏发丝线顶栏 + 扁平纯色侧栏（选中行中性底 + 2px 朱砂条）；`PromptStudioView` 回车单确认单、直角分段与墨黑选中态；`CharactersView / DeliveriesView` 直角图卡、中性状态标签与平涂进度条；管理端二级页沿用同一表面与控件。
  - 样册卡片与网格：共享 `LookbookCard` 仅保留 3:4 封面 + 分类/机位数 + 两行内标题；响应式网格默认 2 列 → 平板 3 列 → 桌面最大 4 列；客户端导航/页脚与主要页面统一最大内容宽 `1320px`（1440 视口单卡约 295px）；说明、适配骨相、分镜与光学参数移入详情页渐进披露；预约台 `LookbookPickerModal` 同步 2→3→4 列精简卡片。
  - Portal 客户侧全页面收敛（2026-12-24，按执行标准）：`PageHeader` 统一为 30–44px 粗体标题 + 窄描述 + 右上操作；`CharactersView` 改 2→3→4 列 3:4 画像卡（只留封面/徽标/原型/姓名/单一行动），移除营销大横幅与场景标签堆叠，精修队列改三步说明条 + 紧凑队列卡；`PromptStudioView` 改三步向导（步骤条 + 单步面板 + 桌面粘性工单摘要 + 移动端底部操作与步骤切换回顶）；`DeliveriesView` 加状态筛选、2/3 列成片网格（文案移至图下）与「定妆记录与光学参数」折叠区；登录页文案收紧；未接入导航的提示词库/影像资产/个人空间同步视觉收敛。
  - Admin 管理端工作台收敛（2026-12-24，按同一执行标准）：`AdminPageHeader` 在 `xl` 以下自动堆叠（适配 1024 侧栏占用）；`AdminOrdersPipeline` 改紧凑工单条（备注与精修要求 `<details>` 折叠、已交付成片缩略横条、精简操作文案保留完整 aria-label）；`AdminSeriesManagement` 改 4 格指标条 + 2→4 列精简目录卡（移除联系表/描述堆叠，编排台加移动端双栏页签、内页 2 列与筛选条滚动）；`AdminCreativeAssetHub` 改指标条 + 2→4 列画像/样册卡；`AdminAuditView` 移动端堆叠列表，`LlmInvocationLogTable` 默认收起载荷并分页（每页 10 条）；`AdminTemplateManagement / AdminModelManagement / AdminSandboxTestbed` 增加移动端短标签、目录限高与输入/结果面板切换；全管理端移除卡片装饰阴影；未接入导航的遗留管理端视图保持原状。
  - 模型管理工作台重构（2026-12-25）：按同一规范重做 `AdminModelManagement` 三 Tab——页头改用共享 `SegmentedControl`；模型库/提供商在 `xl` 以上改 `320px` 目录 + 工作台双栏（以下堆叠、目录限高 `300px`），目录行改 2px 朱砂选中条并移除逐行 `?` 图标；供应通道改「优先级 + 提供商 + 图标动作 / 上游 Slug + RPM 配额备注」两行结构，操作保留完整 aria-label/title；高级参数、端点与备注改原生 `<details>`；默认路由统一为策略 + 四槽位 + 容灾引用矩阵；补齐搜索与表单字段 aria-label；业务逻辑与边界不变。
  - 双作用域主题与管理端明暗切换（2026-12-25）：`AppContext` 移除 `lightingLocked`，按 `currentView` 写入 `data-surface="portal|admin"` 与 `data-mode="light|dark"`；模式偏好拆为 `visuna_portal_mode_v1` / `visuna_admin_mode_v1`（`light | dark | system`，两作用域默认 `light`，旧 `visuna_lighting_mode_v1` 迁移到 Portal 并清理），监听 `prefers-color-scheme` 支持跟随系统；`index.html` 预启动脚本按身份/作用域解析模式并同步 `theme-color`，避免刷新闪烁；`AppearancePanel` 解锁为明室/暗房/系统三态并标注「管理端独立偏好 / 客户端偏好」；`AdminHeader` 的「暗房审片 · 固定光线」改为可点击明/暗切换按钮；`LoginForm` 身份提示改为「管理端 · 独立光线 / 客户端 · 画廊光线」。
  - 管理端明室二次校准（2026-12-25）：按反馈重做「明亮中性画布 + 墨黑 Ink Rail 侧栏 + 纯白纸面卡」层次——`AdminLayout` 主区收窄至 `max-w-[1360px]` 并对齐页头；`AdminSidebar` 改墨黑单行导航（移除副标题、选中白 9% 底 + 2px 朱砂条），`SidebarNavUser` 同步 Ink Rail；`AdminPageHeader` 标题收敛 28/32px；`AdminOrdersPipeline` 重做为「188px 账本栏 + 内容区」工单台账（4:5 封面、人物小像、动作列、下划线页签、`<details>` 备注、112px 成片缩略），订单号/分类改墨黑，状态改方点 + 文字，朱砂橙只留选中条/进行中信号/焦点；卡片使用极轻纸面投影。
  - 动效：`anim-page-enter`、`anim-rise/anim-delay-*`、`anim-hero-image`、`anim-lens-zoom`（1.05 上限）、`useScrollReveal`、按键按压反馈保留；`prefers-reduced-motion` 下取消位移/缩放/模糊/视差与揭示隐藏，仅保留 120ms 淡入。
  - 验证：`npm run lint`、`npm run build` 通过；Playwright Chromium 1440×900 / 1024×768 / 390×844 实测：明暗模式与双作用域（Portal / Admin）切换、登录页/客户端筛选/灯箱、角色三 tab/上传弹窗、预约模式/摘要、成片进度、管理端工单与 8 个二级页 × 明/暗双模式及移动抽屉均无横向溢出、0 应用错误；三态光线、系统主题联动、Admin/Portal 偏好隔离、旧 key 迁移清理、Esc 关闭弹窗/灯箱、导航吸顶正常；工单中心明室二次校准经 1600/1440/1024/390 截图复核（账本栏、下划线页签、4:5 封面、成片缩略、墨黑侧栏）。
- 仍未闭环（见 `REV-2026-12-24-03`）：`ACT-UI-10` 官方模特/认证卡业务证据核对；`ACT-UI-11` 320/768 断点、Safari/Firefox、读屏器与对比度数值未验证；`ACT-UI-13` 低端移动设备帧率未验证（v0.4 已移除绝大部分模糊与装饰阴影，风险面缩小）；首批 campaign 影像按新 art direction 重拍/重生成仍待预算。另有残留：`index.html` 依赖 Google Fonts 在线字体。

## 5. 参考库

- [OMP 人像写真可复用模式](./inspiration/omp-portrait-patterns.md)：12 个可借鉴模式（一屏一事、决策即行动、等待上下文、作品状态机、发布闸门、角色护照、预研历史、浮层可访问性等）。
- 使用原则：**借模式，不借皮肤**；OMP 的三主题、卡片密度、10–11px 标签不要照搬。

## 6. 相关文档

- [Web 双端 UX/UI 只读审查](../reviews/2026-12-24-web-ux-ui-audit.md)（`REV-2026-12-24-01`）
- [Web 双端 UX/UI 优化复核](../reviews/2026-12-24-web-ux-ui-followup.md)（`REV-2026-12-24-02`）
- [Luminous Atelier 视觉演进复核](../reviews/2026-12-24-web-ux-ui-luminous-followup.md)（`REV-2026-12-24-03`，§10 含 Aperture v0.4 记录）
- [视觉方向与 Tokens 评审](../reviews/2026-11-13-visual-direction-review.md)（`REV-2026-11-13-03`，历史）
- [OMP 人像写真视觉体验评估](../reviews/2026-11-13-omp-portrait-visual-review.md)（`REV-2026-11-13-04`，历史）
- [Web 体验与产品结构评审](../reviews/2026-11-13-web-ux-global-review.md)（`REV-2026-11-13-01`，历史）
- [评审档案索引](../reviews/README.md)
- [视觉 Tokens](./visual-tokens.md)
- [文档总索引](../README.md)
- [AI 协作手册](../agent-handbook.md)
- [UX/UI 视觉方向与现代化体验升级规范](./UX_UI%20视觉方向与现代化体验升级规范.md)
- [角色资产库](../domains/character-library.md)
- [预约拍摄与下单](../domains/booking-and-orders.md)
- [成片交付与授权](../domains/delivery-and-licensing.md)
