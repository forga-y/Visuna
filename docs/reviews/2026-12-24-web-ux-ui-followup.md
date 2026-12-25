# Web 双端 UX/UI 优化复核（interface-craft Followup）

> 评审编号：`REV-2026-12-24-02` · 类型：`followup` · 原评审：[`REV-2026-12-24-01`](./2026-12-24-web-ux-ui-audit.md) · 范围：客户端 + 管理端 · 状态：已验证 · 代码版本：`0cf9975`（`feature/design-ux-ui`，承接 `ee64fe6`） · 评审日期：2026-12-24
> 评审角色：设计 / 前端 · 代码改动：有（`6a1fd43` / `baf6560` / `0cf9975`；变更记录见 [`docs/change-timeline.md`](../change-timeline.md)）

## 1. 结论摘要

- 一句话结论：`REV-2026-12-24-01` 的 P0/P1 根因已按 Editorial Atelier 单一品牌双光线落地——Token/主题轴、共享原语、主 CTA、CJK 排版、390 角色页溢出与可访问性卫生均有真实浏览器证据；P2 仍剩管理端统计卡等权与「商用认证」证据核对两项待跟进。
- 红/黄/绿判断：
  - 红：无。原 P0 阻断项（主题体系冲突、Token/圆角失控、主 CTA 竞争、390 角色页溢出）均已消除。
  - 黄：① 管理端样册/核心资产页仍为 4 张等权统计卡，编辑感弱于其余页面；② 官方模特「商用/认证」措辞与交付页「认证卡」仍缺界面可核验的证书编号/授权范围（`FAKE-UI-01` 未闭环）；③ 320/768/1024 断点、Safari/Firefox、对比度数值与读屏器未验证。
  - 绿：客户端默认 Gallery Light、管理端路由锁定 Darkroom 且有「管理端固定」提示；旧三主题 key 已迁移/清理；桌面 12 个视图与 390 移动 6 个视图文档级无横向溢出、最小字号 ≥12px、按钮均有可访问名称；全局键盘焦点 `2px solid` + `2px` offset；上传弹窗 `role="dialog" aria-modal="true"` 且 Esc 可关闭；源码扫描 `outline-none`/任意圆角/任意字号/旧阴影/黑白裸色均为 0；控制台 0 错误。
- 本次是否修改代码：有（UI/Token/可访问性实现 + 文档；未改路由、业务数据与核心流程）。

## 2. 评审边界与方法

- 评审范围：
  - 桌面 1440×900：客户端 4 页（明室；另抽检暗房） + 管理端 8 页（固定暗房），共 12 个页面状态；
  - 移动 390×844：客户端 4 页 + 管理端工单/主题预研 + 导航抽屉 + 角色上传弹窗；
  - 光线场景：新用户忽略旧 `visuna_color_mode_v1=dark`；显式旧偏好 `visuna_theme_mode_pref_v1=dark` 迁移并持久化；UI 切换写入 `visuna_lighting_mode_v1=dark`；管理端在存储 `light` 时仍锁定暗房；旧 key 清理；
  - 键盘：客户端首页 15 步 Tab 焦点；上传弹窗 Esc 关闭；
  - 源码扫描：`src/**/*.tsx` 全量反模式计数与可点击非交互元素检查。
- 证据来源：Playwright 实测 `%TEMP%/opencode/ux-verify/report.json` 与 22 张截图（临时目录，未入库）；`npm run lint`；`npm run build`；`%TEMP%/opencode/audit-residual.mjs` 扫描结果。
- 未覆盖范围（未验证）：
  - 768/1024 平板断点与 320px 极窄屏未复测；
  - Safari / Firefox 未验证（仅本机 Chromium）；
  - 对比度数值测量未做（仅语义 Token 与截图走查）；
  - 读屏器实测未做；键盘仅覆盖首页 15 个焦点与上传弹窗 Esc，未做完整弹窗焦点陷阱；
  - 灯箱、正片编辑弹窗、AI 探索弹窗等内部深层流程未逐一交互回归；
  - 空态/图片加载失败/超长内容等边界态未逐一验证；
  - `npm run build` 通过，但主 JS chunk 974.75kB 仍有 Vite >500kB 告警（既有问题，未处理）。
- 证据分级：`Verified`（源码+实测）/ `High-confidence risk` / `Design consideration` / `Unknown`。

## 3. 产品定位与主线

- 当前对外定位：保持「高定 AI 摄影视觉平台」与双端严格分离；本次不改定位、路由与业务能力，仅执行已批准的 Editorial Atelier 视觉与体验收敛。
- 主线拆解：
  1. 客户主线：发现样册 → 选角/上传 → 预约确认 → 成片与工单；
  2. 工坊主线：接单 → 影棚定妆/拍摄 → 成片交付；
  3. 研发主线：参考图 → Visual DNA → 试拍验证 → 归档上架。
- 当前主线断点（仅 UI/UX 层）：
  - 已消除：客户端首屏多主 CTA 竞争；管理端预研页头多操作并列；390 角色页切换器溢出；10–11px 小字；默认暗房与三主题换肤。
  - 仍存留：管理端样册/资产页 4 张等权统计卡略分散焦点（`ACT-UI-09`）；官方模特与交付认证的业务证据不可从界面核验（`ACT-UI-10`）。

## 4. 页面 / 模块体检

| 页面/模块 | 复测判断 | 主要变化与证据 |
|---|---|---|
| 客户端 · 主题样册 | 已改善 | H1 双行无孤字；仅 Hero 保留实色主 CTA，导航与卡片行动降级；分类条横向滚动无文档溢出；`client-explore-light/dark.png`、`mobile-client-explore.png` |
| 客户端 · 角色资产库 | 已修复 | 390 文档 `scrollWidth=390`；切换器横滚；上传弹窗 `role=dialog aria-modal=true` 且 Esc 可关闭；逐卡 amber 认证胶囊改为中性标签；`client-characters-light.png`、`mobile-client-characters.png`、`mobile-characters-upload-dialog.png` |
| 客户端 · 预约拍摄定制 | 已改善 | 右侧提单按钮为唯一实色主 CTA，顶部改为次按钮；信息层级沿用原顺序；390 无文档溢出；`client-studio-light.png`、`mobile-client-studio.png` |
| 客户端 · 成片与工单 | 已改善 | 进行中工单改全宽行，消除右半空列；进度与按钮层级收敛；`client-deliveries-light.png`、`mobile-client-deliveries.png` |
| 管理端 · 工单中心 | 已改善 | 订单卡改为平面分区 + 发丝线，去除多层套框；390 单号折行不撑破文档；`admin-orders-dark.png`、`mobile-admin-orders.png` |
| 管理端 · 主题预研 | 已改善 | 页头 4 组操作收敛：主按钮「AI 探索」、次按钮「新建课题」、幽灵按钮会话/调用记录；390 文档 `scrollWidth=390`；`admin-rd-lab-dark.png`、`mobile-admin-rd-lab.png` |
| 管理端 · 模板/试验场/模型 | 已改善 | 保持工作台密度，统一语义 Token、13px 最小字号与 2px 圆角；主/次按钮层级收敛；`admin-templates-dark.png`、`admin-sandbox-dark.png`、`admin-models-dark.png` |
| 管理端 · 样册/核心资产 | 部分改善 | 封面文字移入媒体遮罩并改用 `text-on-media`；4 张等权统计卡仍在，见 `ACT-UI-09`；`admin-series-dark.png`、`admin-assets-dark.png` |
| 管理端 · 审计流水 | 保持基准 | 表格与留白保持干净，仅统一 Token 与字号；`admin-audit-dark.png` |
| 全局壳层 / 光线 | 已落地 | 客户端默认 Gallery Light；管理端锁定 Darkroom 并显示「管理端固定」；旧 key 已清理并完成显式偏好迁移；`admin-user-popover.png`、`report.json` |
| 登录 / 身份卡 / 灯箱 | 已改善 | 登录与身份卡统一实色表面、2px 圆角与焦点环；灯箱补 `role="dialog"`、`aria-modal` 与可访问关闭/翻页按钮；内部深层流程未逐一回归 |
| 排版 / 可访问性 / 动效 | 已落地 | CJK 字体栈（Noto Serif SC / Noto Sans SC）、`text-wrap`、`lang="zh-CN"`、favicon；15 步 Tab 焦点均为 `2px solid` + `2px` offset；扫光/玻璃/颗粒/无限 pulse 已移除；DOM 检查 `backdropFilterEls=0`、`boxShadowEls=0`、圆角仅 `2px` 与 1 个圆形状态元素 |

## 5. 能力表达与数据真实性

| ID | 现象 | 证据 | 影响 | 处理建议 |
|---|---|---|---|---|
| `FAKE-UI-01` | 官方模特卡由「商用免版权纠纷认证」amber 胶囊改为「官方商用模特」实色标签，但界面仍不展示证书编号/授权范围；交付页「专业光学参数认证卡」与工单「光学认证证书」文案保持原样 | `CharactersView.tsx:519`；`DeliveriesView.tsx:194`；`AdminOrdersPipeline.tsx:282`；`client-characters-light.png` | 信任表达仍缺可核验证据，样式中性化不等于资质成立 | 业务核对授权/证书证据与对外文案口径；未核实前避免「认证/免版权」绝对措辞（本次未验证资质真伪） |
| `FAKE-UI-02` | 模拟出片链路、无支付/排期等演示态未被本次改动触碰 | 本次改动限于 UI/Token/可访问性与文档 | 不得把视觉升级误读为生成或履约能力已交付 | 仍按 `REV-2026-11-13-01/02/05` 跟进，不在设计复核中关闭 |

## 6. 闭环断点

| 链路 | 断点 | 影响 | 最小修复 |
|---|---|---|---|
| 设计系统治理 | 管理端样册/核心资产仍用 4 张等权统计卡 | 首屏偏仪表盘，与编辑感目标有差距 | 将统计并入页头元数据行，或降级为单行摘要 |
| 商用信任 | 官方模特与认证卡缺证书编号/授权范围 | 商用客户难以核验资质 | 业务补证据或调整措辞（`ACT-UI-10`） |
| 验证覆盖 | 320/768/1024、Safari/Firefox、对比度数值、读屏器未验证 | 跨端/无障碍回归风险 | 发版前补断点/浏览器与自动化 a11y 检查（`ACT-UI-11`） |
| 深层弹窗流程 | 灯箱/正片/探索弹窗仅做代码级语义修复，未逐一自动化回归 | 潜在交互回归未被覆盖 | 补 Playwright 弹窗开合、Esc 与焦点回退用例 |

## 7. 行动项

### 7.1 原评审行动项状态

| ID | 行动 | 优先级 | 负责角色 | 状态 |
|---|---|---|---|---|
| `ACT-UI-01` | 拍板设计方向并收敛 Token 源 | P0 | 产品 + 设计 | 已完成（`6a1fd43`） |
| `ACT-UI-02` | 建立共享 UI 原语并接入语义 Token | P0 | 前端 | 已完成（`6a1fd43`；`src/components/ui/`） |
| `ACT-UI-03` | 双端主 CTA 裁决 | P0 | 设计 + 前端 | 已完成（`baf6560` / `0cf9975`） |
| `ACT-UI-04` | 结构降噪，清理嵌套描边 | P0 | 前端 | 已完成（`baf6560` / `0cf9975`；研发工作台保留必要高密度分区） |
| `ACT-UI-05` | 排版修正：CJK 字体栈、text-wrap、字号下限、清扫 10–11px | P1 | 前端 | 已完成（`6a1fd43` / `baf6560` / `0cf9975`；实测 `tinyFontCount=0`，源码 `text-[Npx]=0`） |
| `ACT-UI-06` | 语义与响应修复：预览条/徽章去 amber 渐变；390 角色页溢出修复并回归 320/390/768/1440 | P1 | 前端 | 已完成（390/1440 已验证；320/768 未验证） |
| `ACT-UI-07` | 可访问性与卫生：`lang="zh-CN"`、标题/描述、favicon、全局 focus-visible、可点击卡片键盘化 | P1 | 前端 | 已完成（`6a1fd43` / `baf6560` / `0cf9975`；源码可点击非交互元素 0） |
| `ACT-UI-08` | 装饰收敛与网格：移除扫光/聚光/颗粒/玻璃；成片页空列与统计卡等权修正；核对认证证据 | P2 | 设计 + 前端 + 业务 | 进行中（装饰收敛与成片空列已完成；统计卡等权与认证证据转入 `ACT-UI-09/10`） |

### 7.2 本次新增行动项

| ID | 行动 | 优先级 | 负责角色 | 状态 |
|---|---|---|---|---|
| `ACT-UI-09` | 管理端样册/核心资产统计卡等权与页头信息合并 | P2 | 设计 + 前端 | 待开始 |
| `ACT-UI-10` | 核对官方模特授权/证书与「认证卡/免版权」文案证据（承接 `FAKE-UI-01`） | P1 | 业务 | 待开始 |
| `ACT-UI-11` | 补 320/768/1024、Safari/Firefox 与深层弹窗流程回归，并补对比度/读屏器检查 | P1 | 前端 + QA | 待开始 |

## 8. 待决策

1. `ACT-UI-09` 是否另开 `refactor/admin-stat-summary` 小分支处理，避免阻塞本主题合并（建议：另开分支）。
2. 官方模特与认证卡对外口径：展示证书编号/授权范围，或改为「官方签约模特」等中性表述（建议：业务先核证据再定稿）。

## 9. 后续复核

- 下次复审触发条件：`ACT-UI-09/10/11` 任一落地，或客户端主线改版、设计 Token 再变更。
- 复审文件：新建 `YYYY-MM-DD-web-ux-ui-followup.md`（新日期），开头引用 `REV-2026-12-24-02`。
- 需要更新的索引：[`docs/reviews/README.md`](./README.md)、[`docs/change-timeline.md`](../change-timeline.md)。

## 10. 相关文档与证据锚点

- [原评审 `REV-2026-12-24-01`](./2026-12-24-web-ux-ui-audit.md)
- [评审索引](./README.md) / [文档总索引](../README.md) / [变更时间线](../change-timeline.md)
- [设计方向](../design/README.md) / [视觉 Tokens](../design/visual-tokens.md)
- 实测证据：`%TEMP%/opencode/ux-verify/report.json`（临时目录，未入库；含 12 页面指标、光线迁移、键盘与 DOM 反模式统计）；截图 22 张同名目录。
- 代码与验证：`6a1fd43`、`baf6560`、`0cf9975`；`npm run lint` 通过；`npm run build` 通过（主 JS chunk 974.75kB 告警为既有）；`audit-residual.mjs`：可点击非交互 0、任意圆角 0、任意字号 0、旧阴影 0、黑白裸色 0、`outline-none` 0。
