# Luminous Atelier 当代高定视觉演进复核（interface-craft Followup）

> 评审编号：`REV-2026-12-24-03` · 类型：`followup` · 原评审：[`REV-2026-12-24-02`](./2026-12-24-web-ux-ui-followup.md)（上游 [`REV-2026-12-24-01`](./2026-12-24-web-ux-ui-audit.md)） · 范围：客户端 + 登录页 + 管理端壳层/工单中心 · 状态：已验证 · 代码版本：`feature/design-ux-ui` 待提交工作区（基于 `58c3624`） · 评审日期：2026-12-24
> 评审角色：设计 / 前端 · 代码改动：有（Token、共享原语、登录页、客户端 4 视图、管理端壳层与工单中心；变更记录见 [`docs/change-timeline.md`](../change-timeline.md)）

## 1. 结论摘要

- 一句话结论：用户反馈「功能都有但像传统老牌 UI，缺现代高级感、艺术感与动效背景」成立；本轮将 Editorial Atelier 演进为 **Luminous Atelier / 流光高定影棚**，在保留单一品牌双光线、摄影优先与可访问性边界的前提下，落地了静态影棚光场、克制玻璃 chrome、圆角/投影层级、编辑部字体升级与入场/滚动/指针动效，并把登录页首屏裁切、客户端三视图与管理端壳层一并拉到同一完成度。
- 红/黄/绿判断：
  - 红：无。登录页 1440×900 表单底部由 1044px 收到 855px、页面 `scrollHeight=900`；390 宽登录页修复网格 min-content 撑宽导致右侧裁切（表单/横幅右缘 378px < 390）；客户端 4 视图与管理端工单中心均无文档级横向溢出；控制台 0 应用错误。
  - 黄：① 管理端样册/资产/预研等二级工作台的统计卡与内容面板仍多为 8px 圆角、等权网格，观感弱于工单中心与客户端示范面（`ACT-UI-12`）；② 官方模特「商用/认证」与交付页「光学认证证书」仍缺界面可核验编号/授权范围（`ACT-UI-10` 未闭环，本轮未用视觉掩盖）；③ 320/768 断点、Safari/Firefox、读屏器与对比度数值测量未验证（`ACT-UI-11`）；④ 登录页左侧 hero 与部分封面仍为既有 Unsplash 素材，尚未按新 art direction 重拍/重生成。
  - 绿：双光线语义完整（客户端默认 Gallery Light，管理端路由强制 Darkroom 并显示「暗房审片 · 固定光线」）；`prefers-reduced-motion` 下 `reveal-ready=false`、`[data-reveal]` 透明/无模糊、标题仅 120ms 淡入；键盘焦点 `2px solid` + `2px` offset；登录身份切换→管理端/客户端分流正常；客户前台无管理员入口，管理员预览条保留返回总控；筛选/灯箱/关闭、Esc 关闭、滚动揭示均通过。
- 本次是否修改代码：有（视觉/Token/动效/登录布局/文档；未改路由、业务数据、认证逻辑与双端边界）。

## 2. 评审边界与方法

- 评审范围：登录页（明室/暗房、1440×900、1886×900、1024×768、390×844）；客户端「主题样册 / 角色资产库 / 预约拍摄定制 / 我的成片与工单」；管理端壳层（侧栏/顶栏）与工单中心 / 样册管理 / 主题预研；灯箱、Lookbook 选择器、上传弹窗；减少动效与键盘焦点；管理员预览客户前台边界。
- 方法：Chromium（Playwright）真实浏览器截图与 DOM 度量；桌面 1440×900、宽屏 1886×900、1024×768、移动 390×844 DPR2；`prefers-reduced-motion: reduce` 上下文；`npm run lint` / `npm run build`；源码扫描残余方角/旧类名。
- 未验证：320 / 768 断点；Safari / Firefox；读屏器（NVDA/VoiceOver）；对比度数值逐项测量；真实移动设备触控手感；管理端全部二级页只抽查 3 页。

## 3. 产品定位与主线

- 定位不变：面向中文与全球创作者的高定 AI 摄影视觉平台；客户端是「高定展厅」，管理端是「暗房工坊」，双端严格分离。
- 主线不变：参考图 → Visual DNA → 三机位 → 角色替换 → 样册/成片 → 商用交付；本轮只动视觉与交互表现，不改变工单与角色数据流。
- 视觉方向升级：从「编辑部纸面年刊」升级为「有光场、景深与呼吸感的当代高定影棚」；摄影仍占主导，UI 是承托影像的画廊空间，而不是与影像竞争的装饰。

## 4. 页面/模块体检

| 模块 | 结果 | 证据与说明 |
|---|---|---|
| 登录页 | 通过 | 悬浮胶囊玻璃品牌栏 + 左侧圆角满版影像翼（视差/指针柔光/玻璃元数据）+ 右侧独立滚动登录面板；1440×900 `scrollHeight=900`、表单 587–855px；1024×768 右栏 `scrollHeight=996 / clientHeight=652`，顶部可见且可滚动（`my-auto` 修复 flex 居中裁顶），身份卡在 lg 切为单列横排；390 宽表单与横幅右缘 378px，按钮不溢出。 |
| 客户端壳层 | 通过 | 悬浮胶囊玻璃导航（滚动 12px 后 `is-scrolled` 加深）、胶囊活动项；深色圆角页脚带暖色柔光并保留管理员/客户边界入口；`canvas-ambient + canvas-grain` 全局光场。 |
| 主题样册 | 通过 | 满版圆角影像 hero（Featured Lookbook 玻璃卡、逆光/聚光、错峰入场）；胶囊筛选/搜索；圆角样册卡/角色卡含 hover 上浮、聚光、滚动揭示；筛选「高定时装」得 2 项；灯箱 1024×756 圆角浮层，Esc 可关闭。 |
| 角色资产库 | 通过 | 页头与胶囊分段；提示条改为玻璃面板；商用/我的卡改为 26px 圆角、内高光阴影、玻璃徽章、`data-reveal`；查看/指派/定妆流程不变；移动端除横向内页滚动条外无页面溢出。 |
| 预约拍摄定制 | 通过 | 改用共享 `PageHeader`；三步卡片统一 26px 圆角 + 12px 输入/标签胶囊；右侧确认单升级为 28px 玻璃纸面 + 胶囊 CTA；Lookbook 选择器统一 `surface-modal` 28px 与胶囊筛选；移动端内页横滑为设计内滚动。 |
| 我的成片与工单 | 通过 | 制作中卡片/已交付相册升级为 26–30px 圆角与内高光，进度条圆角并带当前阶段柔光；成片网格 16px 圆角 + 玻璃下载/占位徽章；定妆对比头像 16px 圆角；「占位示意」与证书编号真实状态保留。 |
| 管理端壳层/工单中心 | 通过 | 暗房光池 + 玻璃侧栏/胶囊顶栏；圆角品牌标、渐变活动导航、胶囊徽章；工单卡片 26px 圆角 + 状态胶囊 + 圆角海报/头像/成片；管理员预览条与返回入口可用。 |
| 管理端其他二级页（抽查） | 部分通过 | 样册管理 / 主题预研继承新壳层与 `AdminPageHeader`，但统计卡与内容块多为 8px 圆角、等权网格，未达到工单中心完成度（`ACT-UI-12`）。 |
| 弹层/模态 | 通过 | 灯箱、Lookbook 选择器、上传弹窗统一 28px 圆角 + `--shadow-modal`；关闭/左右切换为圆形玻璃按钮；Esc 可关闭上传弹窗与灯箱。 |

## 5. 能力表达与数据真实性核查

- 未新增或夸大任何能力；「占位示意」徽标保留；证书编号缺失时仍显示「证书编号生成中」，未伪造编号。
- 既有 `ACT-UI-10` 仍成立：样册 hero 文案「官方商用模特」、交付页「光学参数认证证书」、角色页「官方商用模特」需业务侧提供可核验的授权范围/证书编号后再强化展示；本轮仅做视觉层，不将其标为已解决。
- 登录页仍为演示身份选择（自动填充密钥），未宣称为真实鉴权；双端严格分离未被视觉改版打破。

## 6. 闭环断点或风险

1. `ACT-UI-12`：管理端二级页面（样册管理、模板管理、试验场、模型管理、核心资产、预研子面板）仍有大量 `rounded-xs`（现为 8px）面板与等权统计卡，需下一轮统一到 20–24px 卡片与主次层级。
2. `ACT-UI-11`：320/768、Safari/Firefox、读屏器与对比度数值未验证；新玻璃层（backdrop-filter）在低端设备/不支持浏览器下会退回半透明底，需真机确认可读性。
3. 性能：`backdrop-filter` 与多层大半径阴影/模糊在长列表多卡场景有合成开销；本轮未对低端移动设备做帧率测量，建议后续用 Performance 面板核查。
4. 影像素材：左登录翼与部分封面沿用既有 Unsplash 图，风格尚未完全受新 art direction 控制。
5. 滚动揭示依赖 JS：`useScrollReveal` 仅在 `IntersectionObserver` 可用且非减少动效时添加 `.reveal-ready`；已用 body MutationObserver 覆盖视图切换，后续若新增独立滚动容器需确认可见性。

## 7. 行动项

| ID | 优先级 | 负责 | 行动 | 状态 |
|---|---|---|---|---|
| `ACT-UI-12` | P2 | 前端 / 设计 | 管理端二级页统一卡片圆角（20–24px）、内高光阴影与主次层级，替换剩余方角面板；优先样册管理、模板管理、核心资产 | 已完成（见 §10） |
| `ACT-UI-13` | P2 | 前端 | 在低端移动设备与长列表页测量 `backdrop-filter` / 大阴影帧率，必要时为列表卡关闭背景模糊仅保留实色+阴影 | 待开始 |
| `ACT-UI-10` | P1 | 产品 / 运营 / 前端 | 为「官方商用模特」「光学参数认证证书」补齐可核验的授权范围/证书编号或收敛措辞（沿用 `REV-2026-12-24-02`） | 进行中 |
| `ACT-UI-11` | P2 | 前端 / QA | 补测 320/768 断点、Safari/Firefox、读屏器与对比度数值 | 待开始 |

## 8. 待决策事项

- 是否将「Luminous Atelier」正式作为 v0.2 设计方向写入品牌规范并替换旧「无玻璃/无渐变/无动效」硬约束：本轮已按用户反馈更新 `docs/design/README.md`、`visual-tokens.md` 与 `tokens/visuna.tokens.json`，待产品/设计确认。
- 是否为登录页 hero 与首批样册封面安排一轮统一 art direction 的重拍/重生成预算。

## 9. 相关文档与证据锚点

- 设计契约：[`docs/design/README.md`](../design/README.md)、[`docs/design/visual-tokens.md`](../design/visual-tokens.md)、[`docs/design/tokens/visuna.tokens.json`](../design/tokens/visuna.tokens.json)
- 前序评审：[`REV-2026-12-24-01`](./2026-12-24-web-ux-ui-audit.md)、[`REV-2026-12-24-02`](./2026-12-24-web-ux-ui-followup.md)、[`REV-2026-11-13-03`](./2026-11-13-visual-direction-review.md)
- 代码锚点：`src/styles/{themes,effects,animations}.css`、`src/index.css`、`src/hooks/useScrollReveal.ts`、`src/lib/pointer.ts`、`src/components/ui/*`、`src/layouts/{AuthLayout,ClientLayout,AdminLayout}.tsx`、`src/components/auth/*`、`src/components/explore/ExploreView.tsx`、`src/components/characters/CharactersView.tsx`、`src/components/studio/{PromptStudioView,LookbookPickerModal}.tsx`、`src/components/deliveries/DeliveriesView.tsx`、`src/components/admin/{AdminSidebar,AdminHeader,AdminPageHeader,AdminOrdersPipeline,SidebarNavUser}.tsx`、`src/components/layout/Navbar.tsx`、`src/components/common/{ThemeSelector,UserProfileMenu,AppearancePanel,LightboxModal,PageHelpPopover}.tsx`
- 验证命令：`npm run lint`、`npm run build`；Playwright 实测截图归档在本地临时目录（未入库），关键度量见本文件 §1/§4。

## 10. 后续进展（2026-12-24，续作完成 `ACT-UI-12`）

- 范围：管理端二级页（样册管理、样册正片编排台、模板管理、试验场、模型管理、核心资产、审计流水、主题预研及 rd-lab 子面板、LookbookPlateFormModal、AgentExploreModal），外加共享组件（LightboxModal / HelpTooltip / Toast / SafeImage）与遗留视图（PersonalWorkspaceView / SeriesView / PromptLibraryView / ImageAssetsView）的圆角补齐。
- 视觉统一：全部 `rounded-xs` 方角面板替换为 20–24px 圆角面板（大面板 `bg-card/85 + backdrop-blur-md + --shadow-card`）、输入/代码区 12px 圆角、按钮/筛选/状态标签胶囊、弹层统一 `--shadow-modal` 28px；管理端无 8px 方角残留（`legacyRoundedXs=0`）。
- 层级重排：样册管理与核心资产顶部统计条改为「1 张品牌光晕主指标卡（`lg:col-span-2`，含胶囊拆分）+ 3 张紧凑辅助指标卡」，消除四张等权卡；样册卡补封面圆角、`Contact Sheet` 缩略内页与悬停抬升。
- 交互修复：`AdminLayout` 切换视图与进入样册编排台时滚动复位（`#admin-scroll` 新增 id + 回顶 effect），修复从编排台/列表切换到其他页时页头被旧滚动位置裁切；`LookbookPlateFormModal` 与 `AgentExploreModal` 补 `Escape` 关闭；正片编辑弹窗改用 `surface-modal`。
- 验证：`npm run lint`、`npm run build` 通过（主 chunk 1,002.35kB 告警为既有）；Playwright 1440×900 走查管理端 8 个视图：全部 `noHOverflow=true`、`scrollTop=0`、`tinyFonts=0`、`legacyRoundedXs=0`；1024×768 抽查 5 个二级页无横向溢出；390×844 管理端无页面溢出；编排台进入后 `scrollTop=0` 且返回按钮可见；正片编辑弹窗 `border-radius=28px` 且 `Esc` 可关闭；主题预研步骤 2 切换正常；客户端灯箱（28px）开合与 3 个页面无溢出回归通过；控制台 0 应用错误。
- 暗房模式回归修复（同日）：客户端页脚、登录页影像翼/移动端横幅与展厅 hero 的深色底由 `bg-foreground` 改为 `bg-scrim`，修复暗房模式下 `foreground` 变浅导致页脚浅底浅字不可读；Playwright 暗房 1440×900 实测页脚 `rgb(5,4,3)` 底 + `rgb(244,238,226)` 字可读。
- interface-craft 深化（同日，按 `skills/interface-craft` P008 统一壳层磨砂 + P012 暖纸单点强调）：① 页头 kicker 由胶囊徽章改为黄铜发丝线 + mono 安静眉标（`PageHeader` / `AdminPageHeader` / 登录页），桌面端 actions 改为 `lg:items-start` 固定右上；② `SegmentedControl` 与 Studio 模式切换由 `--primary` 实色胶囊改为「`bg-foreground/4.5%` 轻轨道 + `--popover`（暗房 `--secondary`）表面滑块 + 细环轻投影」，消除与主 CTA 的双主按钮竞争（Studio 实测全页仅 1 个实色主按钮）；③ 探索页 Hero 去掉右上重复胶囊与样册卡重复的 `Lookbook · 0X` / 批量「预研室上架」标签，精选卡底部改为单行 `3 机位 · 4 张套片`；分区标题改为「序号 01/02 + serif 标题 + 说明 + 纯文本等宽计数 + 发丝底线」；④ 待处理/制作中状态由 warning 改为 brand，草稿改中性纸灰，「下架」悬停改 destructive；⑤ 暗房顶栏面包屑去重为「工坊控制台 / 当前模块」。验证：`lint` / `build` 通过；Playwright 1440 实测分段活动项明室 `rgb(255,253,249)` / 暗房 `rgb(30,25,21)`、探索筛选「高定时装」2 项、灯箱开合、角色 tab / 预约模式切换、管理端预览条、减少动效 `reveal-ready=false`、登录 1440/1024/390 与 4 个客户端视图无横向溢出、控制台 0 应用错误。
- 画布去渐变（同日，按用户反馈 + `P008/P012`）：移除 `body` 三色径向氛围渐变、`.canvas-ambient/.canvas-grain` 节点、`.fx-reactive-light/.fx-image-glow/.fx-spotlight/.fx-ambient-spotlight/.texture-studio-grid`；明室改平涂暖纸 `#F2EEE7` + 近白纸面 `#FFFDF9`，暗房改平涂 `#0B0A09` + `#14120F`；卡片与输入实色化并清理无效 `backdrop-blur`；移除页脚、统计卡、侧栏选中、身份卡、预约台选中态与页脚的装饰渐变/模糊色团；渐变只保留在影像文字遮罩与按钮悬停扫光。同步修复客户端悬浮导航因根节点 `overflow-x-hidden` 无法吸顶（`body` 改 `overflow-x: clip`）。验证：`lint`/`build` 通过；Playwright Chromium 1440 实测 `bodyBgImage=none`、卡片 `rgb(255,253,249)`、暗房 `rgb(11,10,9)`/卡片 `rgb(20,18,15)`、`scrollY=700` 时 `headerTop=0`；全视图无横向溢出、控制台 0 应用错误。
- Aperture v0.4 视觉重做（同日，用户反馈「UI 显得廉价」后重新定方向）：废弃 v0.3 的暖纸 `#F2EEE7` + 黄铜 + 衬线标题 + 玻璃模糊 + 胶囊 + 光晕/扫光；改为中性单色画廊——明室 `#f4f4f1` 画布 / `#ffffff` 卡片 / `#111110` 墨黑 / `#e04324` 朱砂橙信号，暗房 `#0d0d0d` 画布 / `#161616` 卡片 / `#f2f2ef` 文字 / `#ff5a36` 信号；`Instrument Sans + Noto Sans SC` 700 字重收紧字距粗体标题（移除中文宋体）；2px 直角、1px 发丝线、实色表面，仅浮层 4px / 模态 6px 保留投影，`effects.css` 移除光晕/扫光/玻璃模糊，渐变只留影像遮罩；全站 `src/**/*.tsx` 700+ 处类名收敛为 `rounded-[2px]` 并清除金色 hex、`backdrop-blur-*`、`fx-btn-sheen`、内阴影与卡片悬浮位移；重写 `Navbar / ClientLayout / AuthLayout / LoginForm / IdentityCard / ExploreView / AdminHeader / AdminSidebar / PageHeader / AdminPageHeader` 与共享原语，重排 `PromptStudioView / DeliveriesView / CharactersView` 选中态与摘要；修复 1024 登录标题与顶栏重叠、390 Explore hero 孤字与 Studio 步骤头换行。验证：`npm run lint` / `npm run build` 通过；Playwright Chromium 1440×900 / 1024×768 / 390×844 明暗模式、真实登录点击、筛选/灯箱 Esc、角色三 tab/上传弹窗、预约三步骤/摘要、成片、管理端 8 视图与 390 抽屉、吸顶与页面溢出实测：0 应用控制台错误、各视口 `scrollWidth === innerWidth`、登录标题 2 行无孤字；`docs/design/**` tokens 与新方向同步，未验证项仍为 `ACT-UI-10/11/13`。
- 样册信息架构与卡片密度重做（同日，按用户反馈「样册太大/文字过多、样册一多 UX 不合理」）：`ExploreView` 收敛为首页（紧凑 460px hero + 精选前 4 套 + 角色前 6 位，移除首页搜索/长卡片文案）；新增 `LookbookCatalogView`（`series` 路由：分类/搜索、12 套分批加载、空态重置）与 `LookbookDetailView`（`series-detail` 路由：500px 主图 + 4 列内页缩略切换、精简描述/两项数字、唯一主 CTA、两个原生 `<details>` 折叠分镜与光学/造型规范、底部最多 4 套更多样册）；抽离共享 `LookbookCard` 统一 2→3→4 列（首页精选 2→4 列），卡片只保留 3:4 封面 + 分类/机位数 + 两行标题，整卡单一按钮；客户端导航/页脚/探索/角色/预约/成片容器统一最大宽 `1320px`（1440 视口卡宽 295px）；`LookbookPickerModal` 同步 2→3→4 列精简；`AppContext` 新增 `selectedLookbookId / lookbookReturnView / seriesCatalogCategory / openLookbookCatalog / openLookbookDetail / closeLookbookDetail`，`ClientLayout` 视图切换自动回顶。验证：`lint`/`build` 通过；Playwright 1440×900 / 1024×768 / 390×844 实测首页与目录列数 4/3/2、卡宽 295/295/169px、容器 1320px、筛选/搜索/清空/详情折叠与收起文案/内页切换/灯箱 Esc/预约跳转预选/返回首页与目录/后台预览边界/无横向溢出/控制台 0 应用错误。
- Portal 客户侧全页面收敛（同日，按 `docs/design/UX_UI 视觉方向与现代化体验升级规范.md`）：`PageHeader` 收敛为 30–44px 标题 + 窄描述；`CharactersView` 改 2→3→4 列 3:4 画像卡与三步精修说明条、移除大横幅与场景标签堆叠，移动端 tab 使用短标签全部可见；`PromptStudioView` 改三步向导（步骤条 + 单步面板 + 桌面粘性摘要/移动端面板底部操作 + 步骤切换回顶），上传模式预览缩至 96–128px；`DeliveriesView` 加全部/制作中/已交付筛选、2/3 列成片网格（文案移至图下）与「定妆记录与光学参数」`<details>` 折叠；`LightboxModal` 标题统一 `.font-display`；`AuthLayout/LoginForm` 文案收紧；未接入导航的 `PromptLibraryView/ImageAssetsView/PersonalWorkspaceView` 同步视觉收敛并清除金色 hex。验证：`lint`/`build` 通过；Playwright 1440×900 实测角色三 tab/弹窗/关闭、预约三步入回执/继续预约/上传模式/选择器、成片筛选/折叠/灯箱、暗色三视图无溢出；390×844 实测三步切换 `scrollY=0`、角色 tab 全可见、无横向溢出；1024 登录 h2 单行；控制台 0 应用错误。
- Admin 管理端工作台收敛（同日，按同一规范）：`AdminPageHeader` 改为 `xl` 断点分栏避免 1024 侧栏压缩主区；工单中心改紧凑工单条（备注折叠、成片缩略横条、精简操作文案保留 aria-label/title）；样册管理改 4 格指标条 + 2→4 列精简目录卡（移出联系表/描述堆叠），编排台移动端双栏页签 + 2 列内页；核心资产改指标条 + 2→4 列精简卡；审计流水移动端堆叠列表 + 大模型调用分页（每页 10 条、默认收起载荷）；模板/模型目录移动端限高与短标签，试验场新增移动端输入/结果面板切换；全管理端移除卡片装饰阴影。验证：`lint`/`build` 通过；Playwright 1440×900 实测工单筛选/备注折叠/精修/出片、样册上下架与编排、模板/模型/资产/审计 tab、试验场 inspector 切换、LLM 分页与展开；1024/390 八个管理视图均无横向溢出，390 工单 4925→1712px、样册 4436→1908px、核心资产 4837→1521px、审计 LLM 14138→约 1600px、样册编排 3662→1668px；控制台 0 应用错误。
- 模型管理工作台重构（2026-12-25）：`AdminModelManagement` 三 Tab 统一为「目录 + 工作台」——页头改用共享 `SegmentedControl`（移动端短标签）；`xl` 以上 `320px` 目录 + 工作台双栏、以下堆叠且目录限高 `300px`；目录选中改 2px 朱砂左条并移除逐行 `?` 图标；供应通道改「优先级 + 提供商 + 图标动作 / 上游 Slug + 配额备注」两行结构（首选/测速/调试/暂停/解绑保留 aria-label/title，移动端自动换行并保留完整 Slug）；高级参数、端点与备注改原生 `<details>`；默认路由统一为策略 + 四槽位 + 容灾引用矩阵；补齐搜索与表单字段 aria-label。验证：`lint`/`build` 通过；Playwright 1440×900 / 1280×800 / 1024×768 / 768×1024 / 390×844 三 Tab 无横向溢出，实测搜索与模态筛选、模型改名保存、Slug 保存、挂载/解绑通道、测速、试验场跳转、默认路由切换、提供商筛选/挂载/改名保存/跳转模型、恢复默认与移动端 Tab 切换/选模/挂载表单；1440 页面高度 模型库 893px / 提供商 897px / 默认路由 859px，390 模型库 1858px、提供商 1767px、默认路由 1842px；控制台 0 应用错误。
- 管理端明暗切换与双作用域主题（2026-12-25）：回应管理端「黑乎乎、不能切明暗」反馈，移除 `AppContext` 的 `lightingLocked`，按 `currentView` 写入 `data-surface="portal|admin"`；`themes.css` 拆为 `themes/portal.css`（Gallery Light / Darkroom）与 `themes/admin.css`（Gallery Workbench Light：`#f0f0ec` 工作台纸 / `#d4d4cd` 发丝线 / `#ebebe6` 侧栏 + 沿用 Darkroom），两作用域各 48 个语义 token；`ThemeModePreference = light | dark | system`，偏好拆为 `visuna_portal_mode_v1` / `visuna_admin_mode_v1`（默认均明室，旧 `visuna_lighting_mode_v1` 迁移 Portal 并清理），监听 `prefers-color-scheme`；`index.html` 预启动按身份/作用域解析模式并同步 `theme-color`；`AppearancePanel` 解锁为明室/暗房/系统三态，`AdminHeader` 改为可点击明/暗切换；`LoginForm` 身份提示同步。验证：`lint`/`build` 通过；Playwright 1440×900 / 1024×768 / 390×844 管理端 8 视图 × 明/暗双模式无横向溢出（`1184/768/390` 全等）且 0 应用错误，明室 8 视图文本对比扫描 0 低对比命中；三态切换与 `prefers-color-scheme` 联动、Admin/Portal 偏好隔离、旧 key 迁移清理、登录页与客户端预览/390 回归通过；明暗页面高度一致（工单 1215 / 模型 893 / 审计 843px）。
- 管理端明室视觉二次校准（2026-12-25）：针对「平铺白盒 + 灰米画布 + 红字乱飞」的廉价感反馈，升级 Admin 明室为明亮中性画布 `#f4f4f2` + 墨黑 Ink Rail 侧栏（明暗共用，单行导航、白 9% 选中底 + 2px 朱砂条）+ 纯白卡片与极轻纸面投影；`AdminLayout` 主区收紧至 `max-w-[1360px]` 对齐页头；`AdminPageHeader` 标题收敛 28/32px；`AdminOrdersPipeline` 重做「188px 账本栏 + 内容区」工单台账：下划线状态页签、4:5 封面、人物小像、右侧动作列、`<details>` 备注、112px 成片缩略与交付摘要；订单号/分类改墨黑、状态改方点 + 文字，朱砂橙仅保留选中条/进行中信号/焦点。验证：`lint`/`build` 通过；Playwright 1600/1440/1024/390 工单页与 8 视图明/暗无溢出、0 应用错误；筛选/备注折叠/精修/出片/Lightbox Esc 与移动抽屉通过；明室对比度扫描无低对比命中。
- 仍未闭环：`ACT-UI-13`（低端设备帧率；v0.4 已移除绝大部分模糊与装饰阴影，风险面缩小）、`ACT-UI-10`（商用认证证据）、`ACT-UI-11`（320/768、Safari/Firefox、读屏器与对比度数值；本轮补测 768 管理端模型页与 1440/1024/390 管理端明暗 8 视图，320 与跨浏览器仍未验证）。
