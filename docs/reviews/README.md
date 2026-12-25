# 评审档案

> 产品、设计、体验、架构与治理类评审的统一归档。**每次评审一个文件，不覆盖历史结论**。
> 模板：[`_template.md`](./_template.md)；文档总索引：[`../README.md`](../README.md)。

## 1. 目录与命名

```text
docs/reviews/
├─ README.md                         # 本文件：索引、命名、状态与复审规则
├─ _template.md                      # 评审模板
└─ YYYY-MM-DD-<scope>-<type>.md      # 单次评审
```

- 文件名统一 `kebab-case`，英文，不使用中文文件名。
- `<scope>`：`web`、`client`、`admin`、`rd-lab`、`ia`、`security`、`delivery` 等。
- `<type>`：
  - `review`：首次评审；
  - `followup`：复审 / 复核；
  - `retro`：复盘；
  - `decision`：评审后的决策记录。
- 评审编号：`REV-YYYY-MM-DD-NN`，同日多篇按 `NN` 递增。
- 复审必须新建 `followup` 文件，并在开头引用原评审编号；**不要直接改写原评审的结论**。

## 2. 每篇必须包含

1. 评审信息：编号、日期、范围、评审角色、代码版本/分支、状态。
2. 结论摘要：一句话结论 + 红/黄/绿判断。
3. 评审边界与方法：看了什么、没看什么、哪些未验证。
4. 产品定位与主线（涉及产品/UX 时必填）。
5. 页面/模块体检。
6. 能力表达与数据真实性核查（涉及演示态时必填）。
7. 闭环断点或风险。
8. 行动项：ID、优先级、负责角色、状态。
9. 待决策事项。
10. 相关文档与证据锚点。

## 3. 状态与优先级

- 评审状态：`待决策` / `已决策` / `执行中` / `已验证` / `已关闭` / `已归档`。
- 行动项状态：`待开始` / `进行中` / `已完成` / `已取消` / `阻塞`。
- 优先级：`P0`（阻断真实使用或信任）/ `P1`（影响主线效率）/ `P2`（体验优化与规范）。

## 4. 记录规则

1. 评审结束当天建档，并更新本索引。
2. 涉及业务或技术变更的，另按根目录 `AGENTS.md` 更新 `docs/change-timeline.md`。
3. 行动项完成后，在原评审文件中更新状态；结论发生变化时新建 `followup`，不删除旧结论。
4. 结论必须能追溯到页面、代码、数据或接口证据；未验证的内容明确写「未验证」。
5. 行动项必须可执行，避免「优化体验」「提升质感」这类无法验收的表述。
6. 评审文件不放真实用户人脸、密钥、内部凭证或未脱敏数据。

## 5. 索引

| 编号 | 日期 | 范围 | 结论 | 状态 | 文档 |
|---|---|---|---|---|---|
| `REV-2026-11-13-01` | 2026-11-13 | 客户端 + 管理端 Web：定位、IA、交易、履约、能力真实性 | 主线未闭环；后台研发强于前台商业闭环；旧资产平台与新工作室两套 IA 并存 | 执行中 | [2026-11-13-web-ux-global-review.md](./2026-11-13-web-ux-global-review.md) |
| `REV-2026-11-13-02` | 2026-11-13 | 同上（逐条证据核实 followup） | 原结论基本成立；2 处偏差更正（登录态性质、成片页已隔离）、5 项遗漏补充（Agent UI 零入口、角色可见性越权等）；ACT-03 部分完成 | 执行中 | [2026-11-13-web-ux-followup.md](./2026-11-13-web-ux-followup.md) |
| `REV-2026-11-13-03` | 2026-11-13 | 客户端 + 管理端视觉方向、设计系统、影像 art direction | 当前像带摄影图片的 SaaS 演示；推荐 Editorial Atelier；影像 art direction 是最大短板 | 待决策 | [2026-11-13-visual-direction-review.md](./2026-11-13-visual-direction-review.md) |
| `REV-2026-11-13-04` | 2026-11-13 | 外部产品 OMP 人像写真入口：视觉体验、任务闭环与可复用模式 | OMP 是创作者工作台；结构/状态设计值得借，三主题与卡片皮肤不值得照搬 | 待决策 | [2026-11-13-omp-portrait-visual-review.md](./2026-11-13-omp-portrait-visual-review.md) |
| `REV-2026-11-13-05` | 2026-11-13 | 客户端 + 管理端 Web：数据模型、IA、交互与真实场景适配 | 影像强但三套叙事并存；先修定位/信任/移动端/订单最小闭环；暂缓八阶段与能力四层 | 待决策 | [2026-11-13-web-data-ia-interaction-review.md](./2026-11-13-web-data-ia-interaction-review.md) |
| `REV-2026-12-24-01` | 2026-12-24 | 客户端 + 管理端 Web 双端 UX/UI（interface-craft Audit 只读） | 根因在 Token/结构与主次：三主题与 Editorial Atelier 冲突、边框汤与圆角失控、主 CTA 竞争、CJK 衬线缺失与小字泛滥、390 角色页溢出；未改生产代码 | 已决策 | [2026-12-24-web-ux-ui-audit.md](./2026-12-24-web-ux-ui-audit.md) |
| `REV-2026-12-24-02` | 2026-12-24 | 同上（Editorial Atelier 双光线落地复核 followup） | P0/P1 根因已消除并有真实浏览器证据；P2 装饰收敛与成片空列已完成，统计卡等权、商用认证证据与跨端回归仍待跟进 | 已验证 | [2026-12-24-web-ux-ui-followup.md](./2026-12-24-web-ux-ui-followup.md) |
| `REV-2026-12-24-03` | 2026-12-24 | 客户端 + 登录页 + 管理端全部视图（Luminous Atelier / Clean Canvas → Aperture 单色展厅 followup） | 传统老牌 UI 反馈成立；演进为 Luminous Atelier / Clean Canvas 后再按「UI 廉价」反馈重做为 Aperture v0.4：中性单色画廊 `#f4f4f1`/`#0d0d0d` + 朱砂橙 `#e04324`/`#ff5a36` 单点信号、无衬线粗体标题、2px 直角发丝线、移除黄铜/衬线/玻璃/胶囊/光晕/扫光；并重做样册三层 IA（首页精选 4 套 + 1320px 容器 2→4 列目录 + 详情页渐进披露）与精简卡片、完成 Portal 客户侧全页面与 Admin 管理端工作台收敛（统一紧凑页头、角色画像卡、预约三步向导、成片筛选与折叠披露、管理端紧凑工单/样册/资产、移动端面板切换与 LLM 分页、登录文案与遗留页），并重构模型管理工作台（三 Tab 目录 + 工作台双栏、供应通道两行结构、原生 `<details>` 渐进披露与移动端自适应），同日拆出 Portal / Admin 双作用域 CSS 主题、解锁管理端明室 / 暗房 / 跟随系统切换并独立持久化，随后二次校准管理端明室（墨黑 Ink Rail 侧栏 + 明亮中性画布 + 工单台账）；登录裁切、390 撑宽、暗房页脚、导航吸顶与管理端二级页（ACT-UI-12）均修复；新素材与跨端验证为 ACT-UI-10/11/13 待跟进 | 已验证 | [2026-12-24-web-ux-ui-luminous-followup.md](./2026-12-24-web-ux-ui-luminous-followup.md) |

> 设计系统落地规范见 [`../design/README.md`](../design/README.md)，tokens 见 [`../design/visual-tokens.md`](../design/visual-tokens.md)，参考灵感见 [`../design/inspiration/omp-portrait-patterns.md`](../design/inspiration/omp-portrait-patterns.md)。

## 6. 复审机制

- 触发条件：产品定位拍板、P0 行动项完成、客户主线改版、重大演示态替换为真实能力。
- 复审文件命名：`YYYY-MM-DD-<scope>-followup.md`，开头写「原评审：`REV-...`」。
- 复审至少回答：原结论哪些仍成立、哪些已失效、行动项完成度、是否出现新风险。
- 每次复审后同步更新本索引与 `docs/change-timeline.md`。
