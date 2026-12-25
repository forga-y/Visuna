# Visuna 变更时间线

> 记录所有关键业务与技术调整。规则见根目录 `AGENTS.md` 的「变更记录」节。
> 每条正文 ≤300 个中文字符；按日期倒序；未落地建议标 `[评估]` / `[提案]`。

## 2026-12-25

### [技术] 运行时与可观测性深度审查修复（续跑审批门 / Span 生命周期 / 鉴权收口）

- 变更：`MockRuntime` 修复同名重跑/取消未关 `gateSpan` 泄漏、补齐 `threadId` 透传，并新增暂停续跑上下文使 `approval_required` 审批通过后真正继续执行剩余步骤与 `onStop`（终局复核门亦受 `onStop` 约束）；`OpenCode` 将 `toolSpanMap` 升至适配器级并在异常/取消收口，按 `callId`/消息索引键区分同名工具多次调用；`TraceStore` 裁剪永久保留根 Span、按根锚点排序、改用模块级 `WeakRef` 单一退出监听并提供 `dispose()`；`MCP` 桥接增可选 `expectedCatalogHash` 校验；补齐管理/观测/RD/AI 端点 `requireAdminGuard` 与 `?threadId=` 筛选；`AgentTracePanel` 呈现 `threadId` 筛选、`OTel gen_ai.*` 属性与隐私模式提示。
- 影响：消除悬挂 Span、监听器警告、鉴权缺口与审批门跳步，跨运行时契约更稳健。
- 验证：11/11 契约单测、`compile_applet`、`tsc --noEmit` 与接口烟雾检查通过。

### [技术] 宿主侧 Agent 护栏加固：Hooks / 分级权限 / MCP 注解 / 预算与契约单测

- 变更：明确「产品宿主运用通用 Agent，不自造通用 Agent」边界，删除已废弃的 `server/agent/{runner,opencode-events,translate}.ts`；在 `server/runtime/` 新增确定性 `Hooks`（Pre/PostToolUse、onStop）、`PermissionPolicy`（`deny > allowlist > ask > allow`）、`RunBudget`（`maxSteps`/`maxToolCalls`/`maxTokens`）与结构化错误分类；`ToolRegistry` 补递归 Schema 校验、单工具硬超时、幂等退避重试与 `catalogHash` 指纹；`SkillRegistry` 补 `contentHash`；`MCP` 桥接透传 `annotations`、严格 Zod 校验并规范返回 `isError: true`；`TraceStore` 增 `TRACE_CAPTURE_CONTENT` 隐私开关、微批防抖刷盘、`threadId` 与 OTel `gen_ai.*` 映射；`opencode-runtime` 补 `context_build`/真实工具耗时并剥离 `recommended_title`；新增 `runtime-contract.test.ts`。
- 影响：任意外部通用 Agent 接入 Visuna 均受宿主代码级权限、预算、脱敏与审计兜底。
- 验证：`node:test` 全套契约单测、`compile_applet`、`tsc --noEmit` 与运行时实测通过。

### [技术] 落地 Agent 可观测性追踪体系（Trace / Waterfall Span 面板）

- 变更：在零业务耦合的 `server/runtime/` 新增 `TraceSpan` 契约与 `TraceStore`（原子写盘、崩溃恢复、敏感字段与 Base64 脱敏、长文本截断，仅按 `llm_call` 统计 Token 防重复）；为 `mock`/`opencode` 运行时接入嵌套 Span 埋点，透传上游失败原因与估算标记；新增 `/api/observability/summary`、`traces`、`traces/:traceId`；在审计流水增设「Agent 追踪」Tab（聚合指标、工具耗时条、筛选、瀑布流时间轴与三栏 Span 检视器），并支持从探索弹层一键跳转定位。
- 影响：每次 Agent 运行关键环节均可追溯、脱敏审计，不伪造实测 Token 与成功态。
- 验证：`compile_applet`、`tsc --noEmit`、脱敏/防重单测、内核零业务依赖检查与端到端 HTTP 验证通过。

### [技术] Agent 运行时内核与前后端链路全量审查修复（P0–P2）

- 变更：`RunStore` 增终态不可逆守卫、启动崩溃恢复、`resetRun` 清零序列、产物去重与原子写盘；`ToolRegistry` 改为 `allowlist=[]` 严格拒绝并补 Schema 校验；`SkillRegistry` 加 `realpathSync` 防符号链接逃逸并支持多行 YAML；`buildLayeredContext` 改为优先级预算裁剪并强化注入围栏；修复 `factory` 静默回退、`opencode` 三段模型名截断/嵌套 JSON 解析/未接 Skill/远端取消与配置谎报；新增 `GeminiLlmAdapter`、单一事实源 MCP 桥接、可选 `ADMIN_API_TOKEN` 守卫与审批端点；修复 `mergedRdStore` 优先级、`asset_url` 白名单、`fallback` 透传、SSE 404/断点续传及 `AgentExploreModal` 状态残留与历史回放，关键处补中文注释。
- 影响：底层状态机与前后端事件协议闭环一致，可安全复用于其它 Agent 产品。
- 验证：`compile_applet`、`tsc --noEmit`、单测与端到端 HTTP 回归（审批门、取消去重、重跑归零、`afterSeq`、`400/404` 边界）全部通过。

### [技术] 沉淀 Agent 运行时内核架构并落地 Phase 1 可插拔闭环

- 变更：沉淀 ADR 0002 与 `docs/tech/agent-runtime-architecture.md` 并更新索引；新建零业务耦合的 `server/runtime/` 内核（契约、工具注册表、Skill 渐进加载器、分层上下文构建器、确定性工作流、原子持久化 `RunStore` 与 `AgentRuntime` SPI）及 `Mock` / `OpenCode` / `Pi` 适配器；新增 `skills/domain/theme-exploration/SKILL.md` 与 `server/domains/visuna/runtime-wiring.ts`；新增 `/api/runtime/*`、产物与取消端点并升级标准化 SSE 事件流；修复 `asset_url` 占位符、`category` 硬编码与管理端标题按钮换行问题。
- 影响：当前默认 `mock` 运行时（诚实标注 `simulated`）可在无外部守护进程时跑通工具、技能、事件与产物闭环；`pi` 未接入前诚实报错不伪造执行。
- 验证：`compile_applet`、`tsc --noEmit` 通过；`curl` 验证 `/api/runtime/info`、`mock` 三产物闭环、SSE 回放、`pi` 未配置报错及内核零业务依赖均通过（Gemini 因当前账号额度限制走结构化 `fallback` 并如实标注）。

### [体验] 管理端全模块重构为工坊艺术色系 Token 体系

- 变更：告别冷黑灰后台，重构 `admin.css` 为与展厅同源的工坊色系令牌（默认矿物纸面 × 午夜普鲁士蓝侧栏 × 朱砂印泥焦点，支持宋瓷天青与威尼斯酒红实时联动及独立暗房模式）；升级 `AdminHeader` 色系快切与 `AppearancePanel` 同步事件；全 8 模块统一 `font-editorial` 衬线标题、发丝线台账与 `ViewfinderCorners` 取景角标，工单中心增设「定妆前后对比」滑块，样册管理补充色卡条，审计流水增设真实 4 格统计栏，模型与资产台优化视觉层次。
- 影响：双端光线偏好严格隔离，管理端路由、接口契约与业务数据不变。
- 验证：`tsc --noEmit`、生产构建与本地服务可达性验证通过。

### [体验] 重建客户端艺术色系 Token 体系（普鲁士蓝 / 宋瓷天青 / 威尼斯酒红）

- 变更：告别冷黑灰单色，重构 `portal.css` 为三套可实时切换的策展色系 Token（默认**普鲁士氰版蓝 `#1A3459` × 朱砂印泥红 `#C23B22` × 冰川青釉展台 `#E8EEF2`**，并内置**宋瓷天青**与**威尼斯酒红**，同步校准暗房模式与深蓝页脚 `--footer-bg`）；`ExploreView` 新增首屏展厅色系切换色点与随当前样册色卡柔和呼吸的展台底色，`AppearancePanel` 与 `index.html` 预启动脚本同步持久化。
- 影响：全站按钮、标题、分割线、展台与页脚形成鲜明统一的艺术色彩语言，明暗对比度达 WCAG AA+。
- 验证：TypeScript 检查、`npm run lint`、生产构建与本地服务可达性验证通过。

### [体验] 收敛首页首屏高度为一屏完整展陈，消除切换需滚动问题

- 变更：将首页首屏网格由松散固定大图高改为自适应视口高度 `lg:h-[calc(100svh-4rem)]`（上限 `760px`），收紧 `Navbar`（`64px`）与亚麻展台内边距；右侧主画幅改为随剩余高度等比缩放的 `4:5` 容器，确保左侧 `01 / 02 / 03` 当季展陈切换与右侧底部机位图签（`01–04` 与进入画册）在同一屏完整露出、无需滚动即可交互。
- 影响：桌面端首屏构图紧凑有序且不裁切主体，移动端自然流式排布不变。
- 验证：TypeScript 检查、`npm run lint`、生产构建与本地服务可达性验证通过。

### [体验] 修复客户端滚屏幕帘动画裁切导致的图片空白问题

- 变更：定位并修复 `[data-reveal="curtain"]` 与 `[data-reveal="line"]` 在未揭示态直接施加 `clip-path: inset(0 0 100% 0)` / `scaleX(0)` 导致 `IntersectionObserver` 相交面积为零、首页与画廊图片永久空白的问题；改为未揭示前保留完整包围盒、揭示后执行 `@keyframes` 幕帘与划线动画，并在 `useScrollReveal` 降低阈值至 `0.01` 且增加滚动/缩放兜底扫查；同步拆分首屏视差容器并收敛主推样册参数列溢出保护。
- 影响：首页主推样册、样册墙、模特墙与角色库所有图片均稳定触发显影动效，无空白或截断。
- 验证：TypeScript 检查、`npm run lint`、生产构建与本地服务可达性验证通过。

### [体验] 客户端画廊艺术气质、色调层次与每屏动效深度升级

- 变更：重塑客户端高定美术馆空间节奏与视觉方向：`portal.css` 校准棉纸白/亚麻展台温润色阶、低对比发丝线与烧灼赤陶焦点色；`animations.css` 与 `useScrollReveal` 新增暗房幕帘揭幕（`curtain`）、发丝线延展（`line`）与光学去模糊错峰显现；`ExploreView` 拆分为五重呼吸感展厅（首屏将文字与缩略切换条移出主摄影画幅至独立亚麻展台图签），并扩大 `Navbar`、`PageHeader` 与全客户端页留白间距及西文人文衬线层级。
- 影响：消除盒框拥挤与模板感，首屏至全页具备当代画廊呼吸感与滚屏节奏，业务流不变。
- 验证：TypeScript 检查、`npm run lint`、生产构建与本地服务首屏可达性验证通过。

### [体验] 客户端 Portal 全页深度视觉与交互重构

- 变更：将 `UIReverse` 研究模式全面推广至客户端全栈页面：`ExploreView` 与 `CharactersView` 升级为可点击发丝线工艺/定妆步骤台并彻底清除中文假斜体；`LightboxModal` 新增原图/定妆实时对比开关、取景框角标与指针抓握底片滑道；`PromptStudioView` Step 3 增加实时画幅比例取景框；`DeliveriesView` 成片灯箱升级为整套多机位翻阅与光学校验；清理 `ClientLayout` 页脚水印及 `AuthLayout`/`LoginForm` 装饰图标。
- 影响：客户端展厅、角色库、预约台、成片与登录页视觉纪律与交互反馈全面统一，业务流不变。
- 验证：TypeScript 检查、`npm run lint`、生产构建与本地服务首屏可达性验证通过。

### [体验] 外部设计模式沉淀（UIReverse）与摄影交互精进

- 变更：深度梳理 `UIReverse` 设计库，新建 `docs/research/`（含摄影展陈、工作台审校与高明度动效配方 4 篇并更新总索引）；落地 5 项模式：`LookbookCard` 悬停双机位交叉显影、`LookbookDetailView` 取景 L 角标与指针抓握底片滑道、`DeliveriesView` RAW/定妆 `clip-path` 对比滑块、`ExploreView` 矢量十字套准线及去中文假斜体、预约确认单实时画幅比例框。
- 影响：强化摄影画廊工艺感与交互触感，无遮挡影像与双端边界不变。
- 验证：TypeScript 检查、`npm run lint`、生产构建与本地服务首屏可达性验证通过。

### [体验] 管理端全模块控制台视觉与交互规范重构

- 变更：遵循明室/暗房双模式工作台规范完成管理端 8 模块全面校准：统一 `01–08` 编号索引、`font-display` 标题与发丝线分割；全量清除装饰性圆点、图标外框、卡片内嵌套盒与照片遮罩浮标，并将状态、机位与光影批注移入独立图注与光学工具栏；跨模块复用 `SegmentedControl` 与 `h-9` 焦点环，审计表补充移动端卡片账本视图，清理冗余 `AdminStudioView`。
- 影响：管理端路由、业务数据模型与接口契约完全不变。
- 验证：TypeScript 编译、`npm run lint` 与本地服务首屏可达性验证通过。

### [体验] 客户端 Portal 展厅与艺术摄影画册视觉重构

- 变更：确立「棉纸展厅 × 编辑部衬线」艺术摄影视觉方向：引入 `Plus Jakarta Sans` + `Cormorant Garamond / Noto Serif SC` + `IBM Plex Mono` 2+1 排版与 `#f5f4f0/#0b0b0a` 银盐色彩令牌；`ExploreView` 重塑为双栏策展首屏（含光桌切换器与胶片色卡）、错落画廊沙龙与工艺哲学插页；`LookbookCard`/`LookbookDetailView` 增加内页编号、胶片色卡与美术馆墙签；统一三区极简顶栏与无遮挡影像规范。
- 影响：客户端业务流、数据模型与管理端权限完全不变，强化高定艺术摄影画廊气息。
- 验证：TypeScript 检查、生产构建与本地服务首屏可达性验证通过。

### [技术] 拆分 Portal 与 Admin 双作用域主题内核

- 变更：`themes.css` 拆为 `portal.css` / `admin.css` 两作用域（各 48 token × Light/Dark）；`AppContext` 移除 `lightingLocked`，按视图写 `data-surface`；偏好拆为 `visuna_portal_mode_v1` / `visuna_admin_mode_v1`（迁移旧 key），支持 `system`；首屏预启动同步。
- 影响：作用域 token 与偏好独立，Portal 视觉不变。
- 验证：lint/build 通过；Playwright 验证迁移、偏好隔离与 8 视图无回归。

### [体验] 管理端明室视觉二次校准：墨黑侧栏与工单台账

- 变更：Admin 明室改明亮中性画布 `#f4f4f2` + 墨黑 Ink Rail 侧栏 + 纯白卡片与极轻投影；侧栏改单行导航；主区收紧至 `max-w-[1360px]`；工单中心重做「188px 账本栏 + 内容区」台账、下划线页签与 4:5 封面，订单号/分类改墨黑、状态改方点 + 文字，朱砂橙只留信号条/状态点/焦点。
- 影响：管理端路由、数据与操作不变。
- 验证：lint/build 通过；Playwright 1600/1440/1024/390 工单与 8 视图明暗无溢出、0 应用错误；筛选/精修/出片/Lightbox/抽屉通过。

### [体验] 管理端解锁明室 / 暗房 / 跟随系统切换

- 变更：管理端默认改为明室 Gallery Workbench Light（`#f0f0ec` 工作台纸 / 白卡 / `#d4d4cd` 发丝线 / `#ebebe6` 侧栏），`AdminHeader` 静态「固定光线」改为可点击明/暗切换；`AppearancePanel` 解锁为明室/暗房/系统三态并标注作用域；登录身份提示改为「管理端 · 独立光线 / 客户端 · 画廊光线」。
- 影响：管理端 3 态独立偏好，不再强制黑底；暗房仍一键可切。
- 验证：Playwright 1440/1024/390 明暗双模式 8 视图无溢出、0 应用错误；三态/系统联动与明室对比扫描通过。

### [体验] 模型管理工作台按 Aperture 规范重构

- 变更：三 Tab 改共享分段控件；模型库/提供商 xl 以上 320px 目录 + 工作台双栏，以下堆叠且目录限高 300px；目录改朱砂选中条；供应通道改两行（优先级/提供商/动作 + Slug/配额），图标化并保留 aria-label；高级参数与备注改原生 `<details>`；路由与容灾链路统一分组；补齐搜索与表单 aria-label。
- 影响：业务逻辑、路由、数据与权限不变。
- 验证：lint/build 通过；Playwright 1440/1280/1024/768/390 实测三 Tab 筛选、改名、挂载解绑、测速、默认路由、提供商挂载与重置，无溢出、0 应用错误。

## 2026-12-24

### [治理] 分支规范补充：一分支一主题，合并后删除分支

- 变更：`AGENTS.md` 分支规范新增「一个分支只承载一个主题」，禁止把不相关的功能、评审修复、重构、文档治理堆在同一分支；同时将 `feature/autonomous-theme-exploration` 以 `--ff-only` 合入 `main` 并删除该分支。
- 影响：`main` 快进至 `500cbc7`，历史保持线性；当前在 `main`，后续每主题从 `main` 新切 `<type>/<kebab-topic>` 分支。
- 验证：`git merge --ff-only` 成功；`git branch -d` 正常删除；本地分支列表仅剩 `main`。

### [治理] 确立分支规范：main 为发布主线，feature 分支开发

- 变更：`AGENTS.md` 新增「分支规范」节：`main` 为唯一发布主线只经合并更新；开发分支 `<type>/<kebab-topic>` 从 `main` 切出，小步中文 Conventional Commits，`rebase main` 同步，ff-only/PR 合并后删分支；push/merge/删分支须用户确认。同步修正服务端入口为 `server/index.ts`。
- 影响：当前工作分支 `feature/autonomous-theme-exploration` 尚未合入 `main`；后续新主题另开分支；不改代码与运行行为。
- 验证：仅文档；核对 `main` 是 feature 祖先、无 merge commit，可 `--ff-only`；`npm run lint` 通过。

### [评估] 双端 UX/UI interface-craft 只读审查

- 变更：新增 `REV-2026-12-24-01`，按 interface-craft Audit 模式走查客户端 4 页 + 管理端 8 页（1440/390、三主题×明暗、键盘焦点）并扫描源码反模式；未改生产代码。
- 影响：识别主题/Token 与 Editorial Atelier 冲突、边框汤与圆角失控、主 CTA 竞争、CJK 衬线缺失、10–11px 小字与 390 角色页溢出；待拍板设计方向与首轮 Improve 范围。
- 验证：Playwright 截图与指标（`report.json`）；控制台仅 favicon 404；仅新增评审文档。

### [评估] Luminous Atelier 当代高定视觉演进复核

- 变更：针对「UI 像传统老牌设计，缺现代高级感/艺术感/动效背景」的反馈新增 `REV-2026-12-24-03`，以 Playwright 走查登录页、客户端 4 视图、管理端壳层与工单中心（1440/1886/1024/390、明暗、减少动效）。
- 影响：结论成立；设计契约升级为 Luminous Atelier v0.2（光场/克制玻璃/圆角投影/交互驱动动效）；管理端二级页圆角与统计卡、商用认证证据列 `ACT-UI-12/10/11` 待跟进。
- 验证：截图与 DOM 度量；`npm run lint`/`build` 通过；控制台 0 应用错误。

### [技术] interface-craft 技能升级：领域索引与 P001–P012 模式卡

- 变更：同步 `skills/interface-craft`——SKILL 改为「三模式 × 五任务 + 两级索引（领域 INDEX → Pxxx 模式卡）」；新增 `references/guides/` 指南与 `references/patterns/`（3 领域、12 张自包含提示词卡）；移除旧 `design-and-tokens` 等 5 篇参考与 design-contract 模板，新增 design-prompt / pattern-card 模板；自检脚本校验预算、索引与编号唯一。
- 影响：仅技能文档、评估样例与自检脚本，不改应用运行代码；后续设计评审沿用模式卡与验收清单。
- 验证：`node skills/interface-craft/scripts/check-skill.mjs` 通过（33 篇 Markdown、12 张模式卡）；`npm run lint` 通过；本轮画布去渐变即按 P008/P012 执行。

### [技术] Editorial Atelier 双光线 Token 与共享 UI 原语落地

- 变更：收敛 `themes.css`/`themes.ts`/`index.css` 为 Gallery Light 与 Darkroom 双光线；`--radius` 归零并新增 `--brand`/`--brand-strong`/`--focus-ring`/`--scrim` 与 CJK 字体栈；新增 `src/components/ui/` 共享原语；重排双端页面层级与弹窗可访问性。
- 影响：客户端默认明室、移除三主题切换；管理端路由锁暗房；旧 `visuna_studio_theme_v1` 等 key 迁移清理，新偏好写入 `visuna_lighting_mode_v1`；未改路由与业务数据。
- 验证：`npm run lint`、`npm run build` 通过（主 chunk 974.75kB 告警为既有）；Playwright 1440/390 实测控制台 0 错误、文档无横向溢出、最小字号 ≥12px。

### [技术] 项目 skills 目录与 opencode.json 配置

- 变更：复制 `interface-craft` 到 `skills/interface-craft/`（README 自检路径同步）；`opencode.json` 新增 `"skills": ["./skills"]`，项目级 skill 改从该目录加载，不再依赖 `.agents`/`.claude`/`.opencode` 默认目录。
- 影响：OpenCode 自动发现 `interface-craft`（无需重启）；全局 `~/.agents/skills` 等默认发现仍存在，属 OpenCode 自身行为。
- 验证：`node skills/interface-craft/scripts/check-skill.mjs` 通过；OpenCode 已加载新 skill；lint 通过。

### [技术] 开发模式 Vite HMR 端口改为 24679，避免 24678 冲突

- 变更：`vite.config.ts` 的 `server.hmr` 改为 `{port: VITE_HMR_PORT ?? 24679}`（`DISABLE_HMR=true` 时仍可关闭）；`docs/tech/deployment-and-operations.md` 与 `.env.example` 补 `VITE_HMR_PORT` 说明。
- 影响：此前 Vite middleware 模式默认 HMR 端口 24678 易被其他本地 Vite 应用占用，导致 WebSocket 报端口占用、HMR 连不上（应用本身仍 200）；现默认独立端口。
- 验证：重启前后 `GET /` 200；Playwright 打开首页控制台 0 错误；24679 监听；lint 通过。

### [体验] Admin 管理端工作台按现代体验规范收敛

- 变更：页头在 xl 以下堆叠；工单中心改紧凑工单条（备注折叠 + 成片缩略条）；样册管理改 4 格指标条与 2→4 列精简卡片，编排台加移动端双栏页签/内页 2 列；模板/模型/试验场加短标签、目录限高与面板切换；核心资产改指标条 + 精简卡；审计流水移动端堆叠列表，大模型日志每页 10 条分页并默认收起载荷；去卡片装饰阴影。
- 影响：业务逻辑、路由、数据与权限边界不变。
- 验证：lint/build 通过；Playwright 1440/1024/390 实测工单筛选/精修/出片、样册上下架与编排、模板/模型/资产/审计 tab、试验场面板切换、日志翻页与展开，无溢出、0 应用错误。

### [体验] Portal 客户侧页面按现代 UX/UI 规范收敛

- 变更：统一紧凑页头与 1320px 容器；角色资产库改 2→3→4 列画像卡、三步精修说明与精简弹窗；预约台改三步向导（步骤条 + 单步面板 + 粘性摘要 + 移动端回顶）；成片页加状态筛选、2/3 列成片网格与定妆/光学折叠；登录文案收紧；遗留提示词/影像/个人空间页同步收敛。
- 影响：业务逻辑、路由、数据与双端边界不变；样册三层 IA 沿用。
- 验证：lint/build 通过；Playwright 1440/1024/390 明暗实测角色 tab/弹窗、预约三步入回执与上传模式、成片筛选/折叠/灯箱、登录，无溢出、0 应用错误。

### [体验] 样册三层信息架构与卡片密度重做

- 变更：首页改为紧凑首屏 + 精选 4 套样册 + 6 位角色；新增全部样册目录（分类/搜索、分批加载）与样册详情页（500px 主图、4 列内页缩略、分镜/光学折叠、更多样册）；样册卡改 2→3→4 列、容器上限 1320px，仅留封面/分类/机位/标题；选择器同步精简，切换视图回顶。
- 影响：新增目录/详情视图与上下文状态，移除首页搜索及卡片长文/双按钮；预约传参、灯箱与数据不变。
- 验证：lint/build 通过；Playwright 1440/1024/390 实测列数 4/3/2、卡宽 295/295/169px、筛选/搜索/折叠/切图/灯箱/预约/返回正常、无溢出与报错。

### [体验] Aperture 单色展厅 v0.4 视觉重做

- 变更：舍弃暖纸黄铜、衬线标题、玻璃模糊、胶囊、光晕与扫光，改为中性单色画廊：明室 #f4f4f1/白卡/墨黑+朱砂橙 #e04324，暗室石墨 #0d0d0d+#ff5a36；Instrument Sans/Noto Sans SC 粗体无衬线；2px 直角、发丝线、纯色平面，仅留影像遮罩。
- 影响：登录、客户端与后台壳层及各业务页统一切换 Aperture；路由、数据、双端隔离与测试选择器不变。
- 验证：lint/build 通过；Playwright 1440/1024/390 明暗、筛选/灯箱/tab/弹窗/预约/后台 8 视图 0 溢出、0 应用错误。

### [体验] 画布去渐变：回归平涂纸墨与实色纸面

- 变更：移除 body 三色径向渐变、`canvas-ambient/grain`；明室改平涂暖纸 `#F2EEE7` + 近白纸卡 `#FFFDF9`，暗房 `#0B0A09` + `#14120F`；清理页脚/统计卡/侧栏/身份卡装饰渐变与色团，卡片实色化并去无谓模糊；body 改 `overflow-x: clip` 修复导航吸顶。
- 影响：画布干净克制，渐变仅用于影像遮罩与按钮扫光；导航滚动吸顶；路由与数据不变。
- 验证：lint/build 通过；Playwright 1440/390 实测 `bodyBgImage=none`、明暗底色与纸色正确、`scrollY=700` 时 `headerTop=0`、无溢出。

### [体验] interface-craft 深化：编辑式眉标、表面滑块与语义状态收敛

- 变更：按 `interface-craft` P008/P012 深化——页头 kicker 去胶囊改为黄铜发丝线眉标、桌面操作对齐右上；分段控件与 Studio 模式切换改浮起纸面滑块；Explore 分区改 `01/02` 序号 + 衬线标题 + 纯文本计数，移除 hero 右上重复胶囊与封面叠标；状态色收敛（进行中→brand、草稿→中性、下架→destructive）；管理端顶栏改「工坊控制台 / 模块」。
- 影响：每屏实色主 CTA 唯一，分段选中与主操作不再竞争；纸墨编辑感与管理端语义一致性提升；路由、数据、技能文件与双端边界不变。
- 验证：`lint`/`build` 通过；Playwright 1440/1024/390 实测滑块明暗双色、筛选/灯箱/模式切换/tab 切换、登录与暗房页脚可读、减少动效与 0 应用错误。

### [体验] 修复暗房模式页脚浅底浅字与影像容器底色

- 变更：客户端页脚、登录页左侧影像翼/移动端横幅与展厅 hero 的深色底从 `bg-foreground` 改为双模式恒为深色的 `bg-scrim`，页脚补 `ring-1 ring-white/10`。
- 影响：暗房模式下页脚不再出现浅羊皮纸底叠加浅色文字导致信息不可读；明室视觉不变；登录与展厅影像容器在图片未加载时也保持深色底与浅色字可读。
- 验证：`npm run lint`、`npm run build` 通过；Playwright 暗房 1440×900 实测页脚背景 `rgb(5,4,3)`、文字 `rgb(244,238,226)`、圆角 32px、无横向溢出、控制台 0 应用错误。

### [体验] 管理端二级页视觉统一与交互修复（ACT-UI-12）

- 变更：样册管理、主题预研、模板管理、试验场、模型管理、核心资产、审计与正片编排台统一 20–26px 圆角面板、胶囊控件与 12px 输入；样册/资产统计改为「主指标卡 + 辅助卡」；切换视图与进入编排台回顶；正片编辑与 AI 探索弹层升级 `surface-modal` 并支持 Esc；共享 Tooltip/Toast/SafeImage/Lightbox 与遗留视图同步收敛圆角。
- 影响：管理端二级页与工单中心/客户端完成度一致；业务数据、路由与双端边界不变；`REV-2026-12-24-03` 的 `ACT-UI-12` 标记完成。
- 验证：`lint`/`build` 通过；Playwright 1440 八个管理视图无溢出、无 <12px 字、无旧圆角 class、`h1Top=125`、`scrollTop=0`；1024/390 抽查无溢出；编排台回顶、正片弹窗 Esc、客户端灯箱 Esc 通过；控制台 0 应用错误。

### [体验] Luminous Atelier 视觉与动效升级落地

- 变更：新增静态影棚光场/颗粒、克制玻璃导航/浮层、圆角投影 token 与 Instrument 字体族；重做登录页、客户端壳层与 4 视图、管理端壳层/工单中心；新增滚动揭示、指针视差、卡片聚光与减少动效降级；修复登录 900px 裁切与 390 撑宽。
- 影响：视觉由平面纸感升级为当代影棚光场；业务路由、数据与双端边界不变；其他管理端二级页仍待统一（`ACT-UI-12`）。
- 验证：`lint`/`build` 通过；Playwright 1440/1886/1024/390 无页面横向溢出、登录表单首屏可见、筛选/灯箱/登录分流/Esc/焦点环/reduced-motion 通过。

### [体验] 双端 UX/UI 优化复核与可访问性修复

- 变更：新增 `REV-2026-12-24-02` followup 并更新 `REV-2026-12-24-01` 行动项状态；双端页面统一单一主 CTA、实色表面、2px 圆角与 13px 最小字号；上传弹窗与灯箱补 dialog 语义。
- 影响：客户端默认 Gallery Light、管理端固定 Darkroom 并显示「管理端固定」；390 角色页横向溢出修复；管理端统计卡等权与商用认证证据转 `ACT-UI-09/10` 待跟进；320/768/1024 与跨浏览器未验证。
- 验证：Playwright 12 页面状态与 390 视图控制台 0 错误、`tinyFontCount=0`、按钮均有名称；15 步 Tab 焦点环与上传弹窗 Esc 关闭通过；lint/build 通过。

## 2026-11-15

### [治理] 文档体系对齐领域式规范：目录改名与决策入册

- 变更：`docs/business/`→`docs/domains/`、`docs/engineering/`→`docs/tech/`（git mv 保留历史，全量修复相对链接）；新建 `docs/decisions/` 并把蓝图 DDR-0001 定稿入册为 `0001`；新建根 `README.md`；总索引中 `.blueprint` 深链改为「本地工作区，不入库」标注。
- 影响：文档路由规则同步更新（AGENTS.md、agent-handbook §7）；内容零改动；旧路径引用全仓库归零。
- 验证：脚本核对 0 处旧路径、0 处 BOM/乱码；`npm run lint` 通过；链接相对路径均指向存在文件。

## 2026-11-14

### [治理] 产品蓝图 v2：P1 导入与 Brief/Domain 重建

- 变更：按 product-blueprint v2 重建 `.blueprint/state.json` 与 P1 产物；导入 49 份 docs，继承旧蓝图 D1–D10；新增 `product-brief.md`、`domain-snapshot.md`、假设/决策/归一化账本；旧 `product-truth.md`/`domain-model.md` 标 superseded。
- 影响：G1 待复签；REV-05 的轻量建模（`Order.production_stage` + `gate_state` + `AssetOperation`）与 3+3 IA 待 G1 确认；不改业务代码。
- 验证：product-blueprint `status.mjs` / `validate.mjs` 均通过（PASS）；`.blueprint` 三个 P1 文件存在；未跑 lint/build（仅文档）。

## 2026-11-13

### [评估] 当前项目 Web 端数据/IA/交互审查

- 变更：新增 `REV-2026-11-13-05`，基于 1440/390 真实页面走查与代码对照，审查定位一致性、订单/交付数据模型、客户端/管理端 IA、可访问性与蓝图纠偏；未改业务代码。
- 影响：当前优先修定位/信任文案/移动端溢出/交付门禁/最小订单字段；暂缓八阶段 `ProductionJob` 与能力四层。
- 验证：控制台 0 错误；1440 无横向溢出；390 角色页 417>390；证据见 `.blueprint/screenshots/current-*.png`。

### [技术] 样册独立与素材引用模型修正

- 变更：`PhotoshootSeries` 独立持有 `cover_asset_id`、`plates[].image_asset_id`、`source_session_id`、`source_analysis_id`；会话只保留 `published_series_id` 引用，并移除 `draft_series` / `published_series` 状态；`ImageAsset` 增加 `asset_type` / `storage_provider` / `storage_key`，URL 统一为展示缓存；参考版本、解析快照、试拍输出改持 `asset_id`。
- 影响：封面不再落到会话字段，样册不再复制图片；草稿/上架只由样册状态表达；当前走本地素材，后续换存储可按素材引用重新解析。
- 验证：lint/build 通过；浏览器封装验证 `cover_asset_id` / `plates[].image_asset_id` / `source_analysis_id` 写入，会话保持 `verified`、样册 `draft` 独立读取；无缺失引用。

### [技术] 预研会话分层：参考版本 / 解析快照 / 试拍归属

- 变更：`ThemeRdSession` 增加 `schema_version=2`、`reference_revisions`、`analysis_history`、`current_analysis_id`；试拍增加 `analysis_id`，仅当前解析版本可入册；DNA/模板/分镜改为快照投影，写入同步快照并清空 `confirmed_at`；旧会话仅补 `legacy` 元数据，不删除历史。
- 影响：切换参考图不再让旧 DNA 与旧试拍混入新方案；解析版本可回滚；方案修改后确认状态自动失效；Base64 参考图按版本只存一次。
- 验证：lint/build 通过；seed 快照与试拍归属一致；legacy 会话重解析后自动对齐标题，旧试拍隔离，已用浏览器手测。

### [体验] 重新解析标题自动对齐与历史版本恢复

- 变更：新增 `title_source` / `title_history` / `pending_title_suggestion`；重新解析时非手动名自动采用建议标题，手动名保留并提示「采用建议 / 保留现名」；Step 1 显示方案版本与上一名称恢复，切回已解析图可一键恢复该版本；Step 2/3/4 显示版本与旧试拍隔离数。
- 影响：旧会话「标题/图片/DNA」错配可自动收敛；人工命名不被静默覆盖；版本切换不再重复调用模型。
- 验证：lint/build 通过；1192 截图走查旧会话/重解析/版本恢复/隔离提示；真实模型重解析仍待补。

### [体验] 评审 P0 第二批：双端边界与模拟能力标注

- 变更：移除客户身份页脚「管理入口 (切换陆准)」一键升级（改为仅回登录页，管理员保留返回总控）；交付图增加 `is_placeholder` 字段与「占位示意」琥珀徽标（含兜底路径）；证书无编号时显示「生成中」不再兜底 `CERT-VISUNA` 假 ID；studio_notes 去完成态语言。
- 影响：双端边界不再被演示需求击穿；客户看到的成片与证书如实反映演示态，消除「假 ID 比没有更伤信任」问题。
- 验证：lint/build 通过；占位徽标渲染待浏览器手测确认。

### [体验] 评审 P0 批次：归档门禁 / 角色越权 / Agent UI 入口

- 变更：评审建档 `docs/reviews/`（全局评审 + followup 逐条核实）；R&D Lab 新增「AI 探索」入口（SSE 实时进度 + 产物水合进预研会话）；归档拦截无真实审校记录的课题；预约台只显示 published 且本人/平台角色；`/api/rd/state` 合并 MCP 进程落盘日志。
- 影响：占位审校产物不能再直接上架；他人待审/私有角色不再出现在预约台；三周后端 Agent 能力首次触达用户；服务重启后前端仍可水合 Agent 产物。
- 验证：lint/build 通过；ui_e2e_001 探索产物合并端点可见（7 条日志 DNA 完整）；4 组非法 sessionId 全 400；**AgentExploreModal 浏览器端到端 8/8 通过（Playwright：入口→弹层→SSE 进度→终态→载入 Step 2，控制台零错误，证据 scripts/e2e-evidence/）**。

### [体验] 主题预研 Step 2 视觉重排与 Agent 产物对齐

- 变更：Step 2 改为「决策摘要 + 3 视觉锚点 + 拍摄执行摘要」，完整参数收进抽屉；窄屏改 2 列、页头动作可换行、主 CTA 改 sticky；Agent 水合按时间取最新日志，并用 `reference_meta.preview_url` 作为参考图，避免硬编码预设图与 DNA 错配。
- 影响：首屏可看到方案结论与主行动，1024–1280 不再挤压/遮住下一步；新 Agent 会话的参考图与解析产物对齐。
- 验证：lint/build 通过；1024/1192/1280 截图走查；旧会话若已错配仍需在 Step 1 重新解析。

### [体验] 主题预研 Step 3/4：试拍与上架闭环收口

- 变更：Step 3 去掉重复「立即试拍」浮层，主试拍 CTA 唯一；底部改 sticky；三机位连拍改 allSettled，单镜失败保留成功记录；Step 4 按 `hierarchy_check_passed + review_source` 同口径，未勾选/未通过（含 fallback）时「存为草稿/正式上架」均禁用。
- 影响：试拍→归档→上架的状态门禁可见且可解释，fallback 不再推进“已验证”；窄屏下一步常驻。
- 验证：lint/build 通过；1024/1192 截图走查；0 试拍时草稿/上架均禁用。

### [体验] 主题预研 Step 1 参考图入口与 AI 探索对齐

- 变更：Step 1 增加「解析状态 + 当前预设」状态条与使用权提示；操作区明确本次解析对象；切换预设保留自定义名时提示；AI 探索显示并提交当前参考图、继承课题名/批注；解析成功写入 `analyzed_at/model/reference_hash`，Step 2 展示来源，旧会话提示「未记录解析版本」并支持立即重新解析。
- 影响：参考图、课题名、解析版本可核对；旧错配会话不再被伪装成已确认方案；AI 探索不再绕过 Step 1。
- 验证：lint/build 通过；1192 截图走查；旧会话重新解析待真模型手测。

### [技术] Web→OpenCode 自主探索闭环打通（HTTP API 驱动）

- 变更：`server/agent/runner.ts` 重写为 OpenCode 官方 HTTP API 驱动（Basic 认证、`location.directory` 锚定 Visuna 项目、轮询 idle 消息），弃用 spawn CLI（上游 #17516 工具调用后挂起）；补 `final_json` 从 assistant 消息流中提取推荐 JSON；默认模型 `magpie/zcode/GLM-5.3-Flash`，请求可切换。
- 影响：Web 发起 → OpenCode 经 visuna-rd MCP 自主探索 → 审计落盘 + 结构化推荐回到服务端，闭环可用；会话必须锚定项目目录才能加载 MCP（关键坑）。
- 验证：两次端到端实测（雨夜霓虹 4 次调用、沙漠落日 7 次调用），工具日志完整，`final_json` 提取正确；lint 通过。

### [评估] 自主探索实测暴露两处链路缺口

- 变更：fallback 模式跑通 extract→derive→trial 全链后发现：`compiled_prompt_en` 仍是中文模板混英文骨架，不能直接喂英文出图模型；Agent 跑完只写 `llmLogs`，不写 `ThemeRdSession`，管理端看不到探索结果。
- 影响：英文槽位需人工改写；探索产物只能在日志里复核，无法在 R&D Lab 界面继续试拍归档。
- 验证：三阶段工具均返回 `structured-fallback`，日志落盘 3 条，`sessions` 计数仍为 0。

### [评估] Web 体验与产品结构全局评审建档

- 变更：新增 `docs/reviews/` 评审档案目录（索引、模板、`2026-11-13-web-ux-global-review.md`），评审编号 `REV-2026-11-13-01`；同步更新文档总索引、协作入口与目录约定。
- 影响：产品/UX/架构评审有统一落点、证据、行动项与复审机制；后续复审新建 followup，不覆盖历史结论。
- 验证：文档链接可解析；`npm run lint`、`npm run build` 通过；本次未改业务代码；浏览器手测待补。

### [评估] 视觉方向与设计 Tokens 评审建档

- 变更：新增 `docs/design/`（设计系统索引、视觉 Tokens、DTCG JSON）与 `REV-2026-11-13-03` 视觉方向评审；提出 Editorial Atelier、单品牌双光线、影像 art direction 与验收标准；更新文档与评审索引。
- 影响：后续视觉改造有可引用的 tokens 与验收口径；本轮只建档，不改代码。
- 验证：文档链接可解析；JSON parse 通过；`npm run lint`、`npm run build` 通过；未做浏览器视觉手测。

### [评估] OMP 人像写真视觉与灵感评审建档

- 变更：新增 `REV-2026-11-13-04` OMP 人像写真视觉体验评估与 `docs/design/inspiration/omp-portrait-patterns.md` 参考库；提炼一屏一事、决策即行动、等待上下文、作品状态机、发布闸门、角色护照等 12 个模式；更新索引。
- 影响：Visuna 的预约、角色、成片、样册上架与 R&D 有可复用结构参考；明确「借模式，不借三主题/卡片皮肤」。
- 验证：文档链接可解析；`npm run lint`、`npm run build` 通过；未改业务代码；浏览器手测待补。

### [技术] 修复 Agent 提示词在 Windows 被降级为问号

- 变更：`server/agent/runner.ts` 不再把提示词塞进 argv，改写入 `.runtime/agent-prompts/<sessionId>.md`（UTF-8），命令行只传 ASCII 引用；新增 `resolveExecutable()` 直接拉起 `opencode.exe`，绕开 cmd.exe；导出 `buildPrompt` 以便验证。
- 影响：中文课题名与换行完整送达；无 exe 时仍走 shell 兜底，但 argv 已纯 ASCII，无被吞风险。
- 验证：`npm run lint`/`build` 通过；探针 6 项通过（原文保留、简报 UTF-8 一致、exe 直启 v2.2.6）。

### [技术] 服务端拆层并新增 MCP Agent 接入

- 变更：`server.ts`（1753 行）迁入 `server/index.ts` 并拆出 `paths/persistence/lib/schemas/llm/tools` 模块；RD 三端点瘦身为转发，核心抽为 `server/tools` 注册表；新增 `server/mcp/server.ts`（stdio MCP），暴露 `rd_extract_dna/rd_derive_shots/rd_trial_shoot` 供 Pi/OpenCode 等外部 Agent 调用。
- 影响：HTTP 与 MCP 共用同一工具实现；Agent 调用以 `operatorName=mcp-agent` 留痕；`.runtime` 双进程写入无锁为已知限制。
- 验证：`npm run lint`/`build` 通过；三端点与 MCP `tools/list`、`tools/call` 冒烟通过（fallback 模式，3 机位返回，日志落盘）。

### [技术] 服务端目录规范化奠基（tools 层）

- 变更：建立 `server/tools` 领域工具层作为 HTTP 与未来内嵌 Agent loop 的共享底座；工具统一返回 `ToolResult{source,data,purgedBuzzwords,llmRecord}`；新增工程文档 `docs/tech/server-architecture.md` 并更新索引与 `backend-api.md`。
- 影响：为「参考图→DNA→三机位→试拍」全链路 Agent 化（分支 `feature/autonomous-theme-exploration`）提供落点；未实现编排循环，不得描述为已自动化。
- 验证：lint/build 通过；文档链接可解析；单条 ≤300 字。

### [提案] 上架样册的参考原图封面限制

- 变更：建议正式上架只允许使用通过审校的试拍样张作封面与内页；参考原图仅用于内部草稿或明确无人物的素材，并记录授权范围。
- 影响：避免参考图原始人物五官进入客户样册，与「主体解耦 + 商用信任」边界一致。
- 验证：未实施；需产品确认草稿/上架规则后补代码与浏览器手测。

### [提案] 产品蓝图 P1/P2：单影楼三角色与运营生产链

- 变更：新增 `.blueprint/` 产品真相、领域模型、术语与 P2 参考/方向简报；明确单影楼多岗位（客户/运营/管理员）、套系非三机位、先形象建档再视觉开发（探索不用客户形象）后融合、能力/工作流/提供商/通道分层；未改业务代码。
- 影响：P3 原型以运营生产工作台为主界面；订单需拆分 `Order` / `ProductionJob`；能力层需新增 `Capability` / `CapabilityRun`。
- 验证：真实页面截图与行业参考已记录；G1/G2 已确认；本轮仅文档，未跑 lint/build。

### [提案] P3/P4：A+B 混合方向、设计契约与迁移切片

- 变更：完成 Stage Gates / Look Dev Canvas 两个可点击原型并走查；G3 选定 A+B 混合（左阶段轨 + 中画布 + 右按阶段切换 + 客户选片弹层）；新增 design contract、tokens、gap matrix、8 个迁移切片与风险登记。
- 影响：P5 先做只读生产壳、建档、Look Dev、融合、QC 交付，再服务端化与客户交易；不做多商户/实体成品。
- 验证：原型 1440/390 无横向溢出，控制台 0 错误，完整流程走通；本轮仅文档/原型，未跑业务 lint/build。

## 2026-11-12

### [治理] 沉淀 AI 代理指令加载约定

- 变更：新增 `docs/tech/agent-instruction-conventions.md`，沉淀四层心智模型、AGENTS.md 标准、工具加载差异与 `@` 用法；更新工程索引、总索引与协作手册链接。
- 影响：跨工具协作知识有单一出处，避免重复解释与规则漂移。
- 验证：链接可解析；正文 275 个中文字符，≤500 字；单条 ≤300 字。

### [治理] docs 按业务与工程分层

- 变更：新增 `docs/domains/` 与 `docs/tech/`；业务按 18 个模块一模块一文，工程按 10 个技术主题一文，并附新增模板；迁移摄影领域与提示词架构文档；更新总索引与 `AGENTS.md`。
- 影响：文档按域可检索，业务与工程不再混放；新成员可按模块或主题进入。
- 验证：目录与索引链接一致；每篇含域/代码入口/状态/更新时间；单条 ≤300 字。

### [治理] 标准化为 AGENTS.md 跨工具约定

- 变更：根目录 `agent.md` 重命名为 `AGENTS.md` 并压缩为短入口；详细规范拆分到 `docs/agent-handbook.md`；新增 `CLAUDE.md` 首行 `@AGENTS.md` 导入桥接；更新索引与引用。
- 影响：对齐 Linux Foundation 的 AGENTS.md 开放约定；主流编码代理可自动加载，无需每次手动 `@`。
- 验证：根目录文件名为 `AGENTS.md`；`CLAUDE.md` 导入路径正确；索引与时间线引用一致；单条 ≤300 字。

### [治理] 建立 AI 协作规范与变更时间线

- 变更：新增根目录 `agent.md`（初版，后标准化为 `AGENTS.md`），约定项目边界、技术栈、验证流程与变更记录制度；新增本文件并更新 `docs/README.md` 索引。
- 影响：后续 AI/人工改动有统一口径，业务与技术变更不再散落。
- 验证：文件可访问，索引链接正确；单条记录 ≤300 字。

### [评估] 产品与 UX 基线评估完成

- 结论：核心壁垒在后台 R&D Lab、三机位与 Visual DNA；前台缺试拍验证、价格/交付条款、成片下载与用户隔离、角色资产沉淀。
- 建议：优先「10 分钟试拍 + 角色护照」，再扩展「灵感同款 + 品牌工作台」。
- 说明：本条为评估记录，未改业务代码；落地时单独建条目。

### [业务] 成片页用户隔离与工单状态机修复

- 变更：客户端成片页按 `user_id` 过滤（管理员保留全量视图）；`refineOrderCharacter` 开始置 `refining`、成功转 `shooting`、失败回退 `pending_processing`；角色精修失败改为错误提示；空参数进入工坊时清空上次选择。
- 影响：客户只能看到自己的订单，工坊四阶段状态可解释，失败不再伪装成功。
- 验证：种子客户仅见 2 单，隐藏 1 单；`npm run lint`、`npm run build` 通过。

### [技术] AI Skills 重命名为 Prompt Templates

- 变更：`src/data/skills.ts` → `promptTemplates.ts`，`src/types/skill.ts` → `promptTemplate.ts`；同步更新 `server.ts`、`AppContext`、模板管理、沙盒、模型管理与类型引用；保留 `/api/ai/skill-run` 兼容，新增 `/api/ai/template-run`。
- 影响：统一「提示词模板」术语，降低 AI 工序与业务模板歧义。
- 验证：历史提交已合并；当前环境需 `npm install` 后复验构建与沙盒。

### [技术] 修复 Vite 8 与 esbuild 依赖冲突

- 变更：将 `package.json` 的 `esbuild` 从 `^0.25.0` 升级到 `^0.28.0`，执行 `npm install`；解决 Vite 8.3.8 的 peer 依赖冲突，恢复本地校验基线。
- 影响：`npm run lint` 与 `npm run build` 均可执行；后续页面改动可正常验收。
- 验证：`npm install` 成功，0 vulnerabilities；`tsc --noEmit` 与 Vite build 通过。

### [技术] 开发服务端口调整为 3005

- 变更：`server.ts` 默认端口从 3000 改为 3005，并支持 `PORT` 环境变量覆盖；`.env.example` 增加 `PORT`；同步更新架构、API、部署与协作文档。
- 影响：避开本机 3000 端口占用，开发服务可直接启动；部署仍可通过 `PORT` 自定义。
- 验证：`npm run lint`、`npm run build` 通过；`npm run dev` 监听 3005。

### [技术] 清理开发启动告警

- 变更：`vite.config.ts` 用 `import.meta.dirname` 替代 `__dirname`；`dotenv.config({ quiet: true })` 关闭 env 注入提示；保留 `PORT=3005` 默认端口。
- 影响：`pnpm run dev` 启动输出只剩服务地址；Vite 不再提示 configLoader 不兼容。
- 验证：`npm run lint`、`npm run build` 通过；`pnpm run dev` 在 3005 启动，health 返回 ok。

### [技术] 成片打包下载与静态资源迁移

- 变更：新增 `jszip` 依赖并在成片页动态导入，按订单生成 ZIP；将种子影像复制到 `public/assets/images/`，全站引用从 `/src/assets/images/` 切到 `/assets/images/`。
- 影响：全套成片可一次下载；dev 与生产构建使用同一静态路径，修复生产 404。
- 验证：`npm run lint`、`npm run build` 通过；`dist/assets/images` 含 7 张图；JSZip 生成测试通过。

### [体验] 展厅与 Lightbox 首屏体验优化

- 变更：展厅改为结果导向文案，新增三机位/商用模特/个人形象信任标签；样册卡补机位数、适配骨相，并补齐「查看样册 / 以此定制」双行动；Lightbox 新增交付标准、摄影参数折叠与底部 sticky CTA。
- 影响：用户更快理解「能得到什么」，卡片主行动更清晰，移动端 CTA 更易触达。
- 验证：`npm run lint`、`npm run build` 通过；「查看样册/查看档案」按钮可键盘操作；Lightbox 参数展开/收起正常。

### [体验] 成片交付下载与分享优化

- 变更：制作进度改为「已接单→定妆→拍摄→交付」四阶段；新增单张下载、ZIP 全套下载、分享文案；交付头按钮收敛为「分享成片 / 下载全套」，下载中显示 loading。
- 影响：客户能看懂当前阶段，交付可单张取用、整套归档、快速分享。
- 验证：`npm run lint`、`npm run build` 通过；下载/分享浏览器手测待补。

## 2026-10-27

### [业务] 双端产品闭环初始化

- 变更：客户端落地主题样册、角色资产库、预约拍摄、成片与工单；管理端落地工单流水线、主题预研（R&D Lab）、样册/模板/模型管理、试验场与审计。
- 影响：形成「参考图 → Visual DNA → 三机位 → 样册 → 预约交付」的演示闭环。
- 验证：历史基线；核心页面可访问性待当前环境复验。

### [技术] 工程与 AI 中台初始化

- 变更：建立 React 19 + Vite 8 + Tailwind v4 + Express 工程；接入 `@google/genai` 与结构化 JSON Schema；实现 `/api/rd/*`、`/api/ai/template-run`、`/api/ai/model-ping`；增加模型注册/提供商/通道绑定与 `.runtime` 持久化。
- 影响：AI 调用统一走服务端代理，客户端零密钥；R&D 会话与 LLM 日志可留痕。
- 验证：历史基线；当前环境需 `npm install` 后复验。

### [体验] 影棚主题与编辑式设计系统

- 变更：落地暗房金盐、冷调包豪斯、东方朱砂三套影棚主题，支持明暗双模式；建立编辑式排版、胶片颗粒、光学取景框、页面转场与领域术语 Tooltip。
- 影响：形成可复用的视觉 token 与组件语言，支撑样册、角色、工单与后台的一致性。
- 验证：历史基线；主题切换与响应式待当前环境复验。

### [数据] 更新临时媒体资产

- 变更：向 `public/assets/aistudio/` 与临时媒体目录补充/替换一批 PNG/JPG 参考图与界面素材；同步更新示例图片引用。
- 影响：为 R&D Lab、样册与模型管理提供可用视觉样例，便于演示与联调。
- 验证：静态资源已入库；页面加载待当前环境复验。

---

## 追加模板

```md
### YYYY-MM-DD · [分类] 标题

- 变更：做了什么，改了哪些文件/接口/流程。
- 影响：对业务、技术、体验或数据的影响。
- 验证：lint/build/手测/接口验证结果；未验证项要写明。
```

> 分类：`[业务]` `[技术]` `[体验]` `[数据]` `[运维]` `[治理]` `[评估]` `[提案]`。
> 单条正文 ≤300 个中文字符；超过请拆分。未落地内容不得写成「已完成」。
