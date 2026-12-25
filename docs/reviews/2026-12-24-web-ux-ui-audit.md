# Web 双端 UX/UI 只读审查（interface-craft Audit）

> 评审编号：`REV-2026-12-24-01` · 类型：`review` · 范围：客户端 + 管理端 · 状态：已决策 · 代码版本：`cbd4735`（`feature/design-ux-ui`） · 评审日期：2026-12-24
> 评审角色：设计 / 前端 · 代码改动：无（Audit 只读，仅新增评审文档）
> 后续复核：[`REV-2026-12-24-02`](./2026-12-24-web-ux-ui-followup.md)（已落地验证；本文件原始结论保留不覆盖）

## 1. 结论摘要

- 一句话结论：当前界面不是“缺特效”，而是**底层 Token 与结构契约偏离**——三主题换皮与 Editorial Atelier 单品牌双光线方向正面冲突，圆角/阴影/边框汤失控，主 CTA 多处竞争，中文标题缺衬线且 10–11px 小字泛滥，客户端角色页在 390 宽横向溢出。
- 红/黄/绿判断：
  - 红：F1 主题体系与设计方向冲突（客户端三主题×明暗 + 默认暗房）；F2 边框汤与圆角 Token 失控；F3 主 CTA 竞争与视觉主次缺失；F6 移动端角色页横向溢出。
  - 黄：F4 中性提示滥用 amber/渐变；F5 CJK 排版身份缺失与小字泛滥；F7 可访问性与基础卫生（`lang="en"`、favicon 404、焦点环与可点击 div）；F8 扫光/玻璃/颗粒装饰；F9 网格空列与壳层标签重复。
  - 绿：双端布局与导航壳层分离清晰；客户端预约页信息顺序合理；管理端审计表最干净；主题/明暗切换可持久化；`animations.css` 已有 `prefers-reduced-motion` 基线；其余 8 个检查视图无横向溢出，控制台仅 1 条 favicon 404。
- 本次是否修改代码：无（停在 Interface-Craft **Audit** 模式）。

## 2. 评审边界与方法

- 评审范围：客户端 4 页 + 管理端 8 页（1440×900）；三主题 × 明暗矩阵（客户端 6 组合、管理端 4 组合）；390×844 移动端 7 个视图（含管理端抽屉）；客户端首页 12 步 Tab 焦点遍历；源码反模式全量计数。
- 证据来源：Playwright 实测报告与截图（临时目录 `%TEMP%/opencode/ux-audit/`，含 `report.json` 与 27 张截图，未入库）；源码逐项核对；`docs/design/README.md`、`docs/design/visual-tokens.md`、`docs/agent-handbook.md`。
- 源码扫描口径（`src/**/*.{tsx,ts}`，排除 `data/`、`types/`）：
  - `text-[10px]` 58 处 / 29 文件；`text-[11px]` 316 处 / 38 文件（合计 374 处 / 39 文件）
  - `rounded-lg` 283 处 / 36 文件；`rounded-xl` 160 处 / 34 文件；`rounded-2xl` 41 处 / 25 文件
  - `border-border`/`border border-` 590 处 / 42 文件；`fx-btn-sheen` 21 处 / 16 文件；`amber-[0-9]` 45 处 / 17 文件
  - `focus-visible` 仅 2 处 / 2 文件；`prefers-reduced-motion` 仅 `animations.css` 1 处
- 未覆盖范围（未验证）：768/1024 平板断点、320px 极窄屏、Safari/Firefox、全页面浅色模式逐页走查（仅主题矩阵截图）、弹窗/灯箱/`AgentExploreModal` 内部、对比度数值测量、读屏器实测、完整键盘遍历（仅首页 12 步）。
- 证据分级：`Verified issue`（源码+截图/实测复现）/ `High-confidence risk` / `Design consideration` / `Unknown`。

## 3. 产品定位与主线

- 界面类型：客户端 = **Editorial Portal + 预约配置**；管理端 = **Workbench / 研发工具**（试验场、模板、模型管理允许高密度技术信息）。
- 模式匹配结论：管理端骨架符合 Workbench，但层级被多层描边与等权小控件稀释；客户端结构仍偏“带摄影图的 SaaS 配置台”，与 `Editorial Atelier`（影像优先、纸感、发丝线、单一品牌）尚有明显距离。
- 主线断点（仅 UI/UX 层）：
  1. 客户主线：首屏同时出现导航实色 CTA、Hero 实色 CTA、卡片实色 CTA，3 秒内无法判断唯一主行动。
  2. 工坊主线：工单卡三层嵌套边框 + 10–11px 元数据，扫描路径被拉长；移动端单号折成 3 行。
  3. 研发主线：密度合理，但头部多个同权重按钮与每块区域独立描边，主任务（AI 探索/解析）不够突出。

## 4. 页面 / 模块体检

| 页面/模块 | 主线角色 | 判断 | 主要问题 | 证据 |
|---|---|---|---|---|
| 客户端 · 主题样册 | 发现与入口 | needs targeted improvement | H1 孤字“册”（1440 与 390 均出现）；导航/Hero/卡片三个实色 CTA；3 张等权卡片；大圆角外卡片 + 胶囊徽章 | `ExploreView.tsx:85-120,185-269`；`client-explore.png`、`mobile-explore.png` |
| 客户端 · 角色资产库 | 选角与上传 | needs fix（移动端破损） | 390 横向溢出 417>390（顶部三段切换器宽 393 且无滚动/换行）；每张卡重复 amber“商用免版权纠纷认证”胶囊；可点击 div 卡片 | `CharactersView.tsx:114-158,172-194`；`mobile-client-characters.png`；实测 `docClient=390` / `docScroll=417` |
| 客户端 · 预约拍摄定制 | 交易主任务 | sound with fixes | 信息顺序与右侧确认摘要结构好；但摘要框内再套描边行、11px 元数据、顶部 CTA 与提单 CTA 双主按钮；移动端底部 toast 遮挡内容 | `client-studio.png`、`mobile-client-studio.png` |
| 客户端 · 成片与工单 | 交付与信任 | needs targeted improvement | 进行中工单卡只占左半栏，右侧约 50% 空列；卡内再套进度框；10px 规格/证书号；顶部“预约新写真拍摄”实色 CTA | `client-deliveries.png`；`report.json` tinyFontSamples |
| 管理端 · 工单中心 | 接单与交付 | needs structural improvement | 订单卡内 3–4 层描边嵌套（订单→选定模板→角色定妆→精修要求）；大量 11px；390 下订单号折 3 行 | `admin-orders.png`、`mobile-admin-orders.png` |
| 管理端 · 主题预研 | R&D 主线 | needs targeted improvement | 头部 3 个同排操作（AI 探索/新建课题/调用记录）；4 张描边步骤卡 + 左右双大面板 + 4 张参考卡同时描边；信息密度高但焦点分散 | `admin-rd-lab.png` |
| 管理端 · 模板/试验场/模型 | 研发工具 | sound with fixes | 三栏工作台结构一致、可读；但面板内嵌描边代码区、10–11px 技术元数据、渠道行 5 个微型按钮过载 | `admin-templates.png`、`admin-sandbox.png`、`admin-models.png` |
| 管理端 · 样册/核心资产/审计 | 资产与留痕 | mixed | 样册/资产页 4 张等权统计卡 + 重描边卡片；审计页三层表格最干净，可作统一基准 | `admin-series.png`、`admin-assets.png`、`admin-audit.png` |
| 全局壳层与主题 | 系统底座 | needs structural improvement | 3 主题 × 明暗均可切换且持久化，但仅换强调色与近黑/近白背景（暗色 `#09090b/#07090e/#0c0a0a`、浅色 `#f9f8f5/#f8fafc/#fdfbf7`）；六个主题块 `--radius` 全为 `0.75rem`；默认 `darkroom-noir` + `dark` 施加给客户端 | `themes.ts:135-136`、`themes.css:60,115,...`、`AppearancePanel.tsx:48-100`、`theme-explore-*.png` |

## 5. Interface-Craft 根因表（P0 → P3）

| 编号 | 严重度 | 类别 | 位置与证据 | 观察与影响 | 最小有效修正 | 置信度 |
|---|---|---|---|---|---|---|
| F1 | P0 | 系统 / 主题 | `themes.ts:135-136` 默认 `darkroom-noir`+`dark`；`AppearancePanel.tsx:48-100` 客户端三主题卡片；`docs/design/README.md` §3 规则 1、`visual-tokens.md` §10 明确禁止客户端三主题；实测三主题背景近同构、`--radius` 均为 0.75rem | 品牌世界观交给用户调色；客户端默认暗房与“Gallery Light 客户端默认”冲突；换皮不换大面积空气感，属于 Token 源层面的根因 | 先拍板设计方向，再收敛为客户端 Gallery Light / 管理端 Darkroom；移除客户端三主题切换（保留明暗审片轴）；`--radius` 阶梯改为 0/2/4px | High（冲突为 Verified；方向本身待决策） |
| F2 | P0 | 结构 / 边框汤 | `border-border` 590 处/42 文件；`rounded-xl` 160 处、`rounded-lg` 283 处、`rounded-2xl` 41 处；`admin-orders.png` 订单卡 3–4 层嵌套描边；`ExploreView` 卡片外框+胶囊+阴影叠用 | 去掉渐变阴影后层级仍靠描边硬分；每块区域都在“喊”，扫描成本高，廉价感来自结构而非皮肤 | 每区域只留一种分组手段（留白/标题、微弱表面差或发丝线三选一）；管理端画布与抽屉去外框；圆角收敛 ≤3 档、阴影只留给浮层 | High |
| F3 | P0 | 结构 / 主次 | `Navbar.tsx:85-95` 实色 CTA；`ExploreView.tsx:117` Hero 实色 CTA、`:269` 每卡实色 CTA；`CharactersView.tsx:151` 上传主按钮；`admin-rd-lab.png` 头部三操作并列 | 同屏 2–3 个实色主 CTA 竞争，3 秒聚焦失败，违背“一个屏幕一个主 CTA” | 每个视图仅保留 1 个实色主 CTA；导航在任务页降级为次按钮/文字；卡片行动改文字链或次按钮；管理端头部只留 AI 探索为主 | High |
| F4 | P1 | 语义色 | `ClientLayout.tsx:19,28` 管理员预览条使用 `from-amber-500/15 ... via ... to` 渐变与 amber 按钮；`CharactersView.tsx:191` 每卡重复 amber 认证胶囊 | 中性“预览模式”提示被刷成警告黄；重复徽章把信任信息变成视觉噪音，语义失真 | 预览提示改中性低饱和信息条 + 单行文案；认证标识收敛为小圆点/文字或单处说明；amber 只留给主 CTA/选中/强调 | High |
| F5 | P1 | 排版 / CJK | `index.html:14` 仅加载 Cormorant Garamond + Plus Jakarta Sans；`index.css` `--font-editorial` 无 CJK 衬线；截图中文 H1 实为系统无衬线粗体；`ExploreView.tsx:92-94` 无 `text-wrap`，H1 孤字“册”；10–11px 合计 374 处/39 文件 | “编辑部衬线”身份在中文标题上完全失效；孤字与 10px 元数据损害精致度与可读性；违反 `docs/agent-handbook.md` 正文≥12px 与 `visual-tokens.md` 客户端正文≥16px/图注≥12px/后台≥13px | Display 栈补 CJK 衬线（Noto Serif SC），`text-wrap: balance/pretty` 用于标题与短描述；建立字号下限并全局清扫 10/11px；英文 mono kicker 每页压到 ≤1–2 处 | High |
| F6 | P1 | 响应式 / 溢出 | `CharactersView.tsx:115-149` 三段切换器 `whitespace-nowrap` 无 `overflow-x-auto`/换行；实测 390 视口 `documentElement.scrollWidth=417 > clientWidth=390`，切换器右缘 417；`REV-2026-11-13-05` 已记 390 角色页 417>390 仍未修复；`mobile-client-explore.png` 分类横排被裁切；`mobile-admin-orders.png` 单号折 3 行 | 移动端内容被裁切/缩放，切换项不可完整触达；同类横排容器缺一致滚动策略 | 切换器改可横滚（带边缘渐隐提示）或窄屏换行/下拉；分类条统一 `overflow-x-auto` + `scrollbar-none` 与滚动提示；管理端移动端单号缩短展示或换行保护 | High |
| F7 | P1 | 可访问性 / 卫生 | `index.html:2` `<html lang="en">`；`:6` 旧标题 “AI Photography Inspiration & Creative Assets”；无 favicon 链接且 `/favicon.ico` 实测 404（控制台唯一错误）；`focus-visible` 仅 2 处 CSS，实测焦点为浏览器默认 `outline auto 1px`；`CharactersView.tsx:174-177` 可点击 `div onClick` 无 role/tabIndex | 读屏器按英文朗读中文界面；品牌标题未更新；键盘用户焦点反馈弱且点击卡不可达 | `lang="zh-CN"`；更新标题/描述并补 favicon；全局统一 `:focus-visible` 焦点环 Token；可点击卡片改原生 button/link 或补 `role`/`tabIndex`/回车空格 | High |
| F8 | P2 | 动效 / 装饰 | `effects.css:208-229` `.fx-btn-sheen` 扫光；`fx-btn-sheen` 21 处/16 文件；`.glass-header/.glass-sidebar/.glass-popover` 模糊 + `fx-ambient-spotlight` + `texture-film-grain`；`animations.css:187` `anim-lens-zoom` 1.035 | 与 `visual-tokens.md` §6/§10 禁止项直接冲突：扫光、玻璃拟态、彩色光晕、>1.02 缩放；装饰抢占影像注意力 | 移除按钮扫光、环境聚光与胶片颗粒叠加；顶栏/侧栏改实色或 ≤92% 不透明表面；图片 hover 上限 1.02；保留 `prefers-reduced-motion` 降级 | High |
| F9 | P2 | 网格 / 壳层冗余 | `client-deliveries.png` 进行中工单卡仅占左半栏、右侧大片空列；`admin-series.png`/`admin-assets.png` 4 张等权统计卡；顶栏混合下划线 Tab + 胶囊用户菜单 + 圆角 CTA（>2 种几何）；管理端侧栏品牌 + 面包屑“工坊工作台 / 工单中心” + 页面 kicker + H1 + 侧栏当前项五处重复 | 空列与等权卡片削弱编辑感；壳层重复标签增加噪音；顶栏控件几何不统一 | 单条内容时改全宽行或收窄容器；统计信息并入页头元数据行；顶栏控件几何统一为 ≤2 种；去掉重复的“工坊工作台”前缀或页面 kicker 之一 | Medium–High |

- **结构性缺陷总结**：剥离渐变、阴影、胶囊和修饰标签后，仍存在三个结构根因——① 底层 Token 与设计方向未对齐（半径 12px、三主题换皮）；② 缺少共享 UI 原语，42 个文件手写边框/圆角/按钮，导致同源模式无法一次清扫；③ 每屏主 CTA 未做层级裁决，管理端以“套框”代替留白分组。
- **已运行良好的保持项**：客户端/管理端壳层严格分离；管理端移动抽屉可用；客户端预约页三段任务顺序与右侧确认摘要合理；审计表格是最干净的现有基准；主题切换与明暗持久化正常；`animations.css` 已有 reduced-motion 降级；焦点未被 CSS 清除；除角色页外 390 无文档级横向溢出；控制台除 favicon 404 外无报错。
- **能力表达与数据真实性**：本轮只审 UI/UX，不重开 `REV-2026-11-13-01/02/05` 的定位与履约结论。核对到一处信任表达需业务复核：`CharactersView.tsx:191` 每张商用模特卡重复“商用免版权纠纷认证”字样，卡面未展示证书编号或授权范围（`FAKE-UI-01`，未验证资质真伪，仅建议核对证据并降低重复强调）。

## 6. 审稿 7 问速查

1. **3 秒聚焦**：不清晰。客户端样册首屏三个实色 CTA 竞争；管理端预研头部三个同权重操作并列。
2. **边框剥离**：会明显更清爽。工单/模板/模型/预研均为多层描边套娃，去掉外层框后层级反而清楚。
3. **顶栏纯净**：不统一。客户端顶栏混用下划线 Tab、胶囊用户按钮与圆角 CTA；管理端面包屑/侧栏/页头重复同一标签。
4. **信息去重与微文案**：不足。认证胶囊逐卡重复；预览提示带渐变；中文 H1 孤字“册”；切换标签 6–8 字长词（“精修审核进度 (1)”）。
5. **语义诚实**：不诚实。中性管理员预览条与认证徽章使用 amber 警告色/渐变；应改中性信息表面。
6. **样张真实与动效跟手**：主题预览是双色圆点色板（`AppearancePanel.tsx:67-81`），非大面积背景样张；按钮扫光、环境聚光与 1.035 缩放属于被禁止的装饰动效。
7. **同源清扫与系统完整**：未做。`rounded-lg/xl`、`text-[10/11px]`、`fx-btn-sheen`、amber 渐变分布 16–42 个文件；390 角色页溢出为旧评审已指出仍未修复的问题。

## 7. 闭环断点 / 风险

- 设计方向 `v0.1` 未拍板，而代码已固化另一套三主题体系，双轨持续越久迁移成本越高。
- 仓库没有共享 UI 原语层（`components/common` 多为业务件），所有圆角/按钮/分段控件由页面手写，若不先建原语，Improve 必然“修一页漏一页”。
- 旧的定位、权限、演示态与履约风险仍以 `REV-2026-11-13-01/02/05` 为准，本轮不重复登记。

## 8. 行动项

| ID | 行动 | 优先级 | 负责角色 | 状态 |
|---|---|---|---|---|
| `ACT-UI-01` | 拍板设计方向并收敛 Token 源：客户端 Gallery Light、管理端 Darkroom；确定三主题去留、圆角阶梯与默认明暗 | P0 | 产品 + 设计 | 已完成（`6a1fd43`） |
| `ACT-UI-02` | 建立共享 UI 原语（Button / Card / SegmentedControl / Input / PageHeader）并接入语义 Token，禁止页面裸写圆角、阴影与边框 | P0 | 前端 | 已完成（`6a1fd43`） |
| `ACT-UI-03` | 双端主 CTA 裁决：每屏仅 1 个实色主 CTA，导航与卡片行动降级；管理端页头只留 1 个主操作 | P0 | 设计 + 前端 | 已完成（`baf6560` / `0cf9975`） |
| `ACT-UI-04` | 结构降噪：按“每区域一种分组手段”清工单/模板/模型/预研/样册的嵌套描边，阴影只留给浮层 | P0 | 前端 | 已完成（`baf6560` / `0cf9975`；研发工作台保留高密度分区） |
| `ACT-UI-05` | 排版修正：补 CJK Display 字体栈、标题 `text-wrap: balance/pretty`、字号下限（客户端正文 16/图注 12，后台 13），清扫 10–11px | P1 | 前端 | 已完成（`6a1fd43` / `baf6560` / `0cf9975`） |
| `ACT-UI-06` | 语义与响应修复：管理员预览条/认证徽章去 amber 渐变；390 角色切换器溢出修复并回归 320/390/768/1440 | P1 | 前端 | 已完成（390/1440 已验证；320/768 未验证） |
| `ACT-UI-07` | 可访问性与卫生：`lang="zh-CN"`、标题/描述、favicon、全局 focus-visible 焦点环、可点击卡片键盘化 | P1 | 前端 | 已完成（`6a1fd43` / `baf6560` / `0cf9975`） |
| `ACT-UI-08` | 装饰收敛与网格：移除 `fx-btn-sheen`/环境聚光/颗粒/玻璃；成片页空列与统计卡等权问题修正；核对其“商用免版权纠纷认证”证据 | P2 | 设计 + 前端 + 业务 | 进行中（装饰收敛与成片空列已完成；统计卡等权与认证证据转入 `REV-2026-12-24-02` 的 `ACT-UI-09/10`） |

## 9. 待决策（2 项）

1. **设计方向与主题轴** — 推荐：拍板 Editorial Atelier 单品牌双光线并收敛实现（客户端锁定 Gallery Light 纸白、管理端 Darkroom；移除客户端三主题切换，仅保留明暗审片轴）。理由：`REV-2026-11-13-03` 与 `docs/design/` 已给出方向，当前三主题只换强调色且把客户端默认置于暗房，与“摄影优先 / 纸感 / 单一品牌”冲突。取舍：需迁移现有 `visuna_studio_theme_v1` 偏好并放弃客户端换肤自由；若业务坚持保留三主题，则至少先修 Token/圆角/边框与客户端默认光线，再谈品牌统一。
2. **首轮 Improve 范围** — 推荐：先做“共享底座 + 同源清扫”（`ACT-UI-01/02/03/04` 一次提交线），再做分页面 Editorial 版式与 `ACT-UI-05/06/07` 体验修复；保留全部业务功能、路由、文案意图与测试选择器。理由：反模式横跨 16–42 个文件，先建原语可避免逐页换皮；取舍：首轮跨文件改动较大、页面级视觉变化要等底座完成后才明显。

## 10. 后续复核

- 下次复审触发条件：上述 2 项决策拍板且 P0 行动项落地后。
- 复审文件：新建 `YYYY-MM-DD-web-ux-ui-followup.md`，开头引用原评审 `REV-2026-12-24-01`，不覆盖本文件结论。
- 需要更新的索引：`docs/reviews/README.md`、`docs/change-timeline.md`。

## 11. 相关文档

- [评审索引](./README.md)
- [文档总索引](../README.md)
- [变更时间线](../change-timeline.md)
- [设计方向](../design/README.md) / [视觉 Tokens v0.1](../design/visual-tokens.md)
- [REV-2026-11-13-03 视觉方向评审](./2026-11-13-visual-direction-review.md)
- [REV-2026-11-13-05 数据 / IA / 交互评审](./2026-11-13-web-data-ia-interaction-review.md)
- [AI 协作手册](../agent-handbook.md)
