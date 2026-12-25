# Web 全局评审复审 · 证据核实与行动补强

> 原评审：`REV-2026-11-13-01` · 评审编号：`REV-2026-11-13-02` · 类型：`followup` · 范围：客户端 + 管理端 Web · 状态：执行中 · 代码版本：`2a12d1a`（`feature/autonomous-theme-exploration`） · 复审日期：2026-11-13
> 复审角色：产品 / 高级 UI/UX / 前端（AI 协作） · 代码改动：有（见本文第 5 节）

## 1. 结论摘要

- **一句话结论**：原评审的框架与绝大多数结论成立；经逐条代码核实，2 处结论与实现有偏差需更正，3 处遗漏需补充，行动项中 4 项存在「被绕过路径」需收紧。
- 红/黄/绿（相对原评审的变化）：
  - 红不变：成片交付假图、归档无质检门禁、角色可见性越权、双端边界破口。
  - 红新增：Agent 自主探索后端能力完整但 UI 零入口（原评审未发现，见 4.3）。
  - 黄更正：工单「待精修也可直接交付」部分成立——按钮无门禁但有二次标签提示（见 3.1）。
  - 绿确认：成片页**已按 user_id 过滤**（原评审 4.5 节「订单未按用户过滤」仅指 PersonalWorkspaceView，DeliveriesView 不存在此问题）。
- 本次代码改动：完成 `ACT-03` 的归档门禁部分 + `ACT-02` 的部分标注（详见第 5 节）。

## 2. 评审边界与方法

- 复审范围：原评审全部 `FAKE-01~10` 断言与关键闭环断点的**逐条代码核实**（grep 锚点级），非重复走查页面。
- 证据来源：`src/components/**`、`src/context/AppContext.tsx`、`src/types/**`、`src/layouts/ClientLayout.tsx`、`index.html` 的行级证据。
- 未验证项：浏览器实际渲染、移动端、真实 AI 出图、支付法务（与原评审一致，本轮仍未覆盖）。

## 3. 原评审结论核实（逐条）

### 3.1 成立且证据更精确的

| 原断言 | 核实结果 | 证据锚点 |
|---|---|---|
| FAKE-05 三机位复用封面 | **成立**，且第 2/3 张文案完全虚构（`lighting_atmosphere` 硬编码字符串） | `AppContext.tsx:1640-1664`（`fulfillOrderAndDeliver` 内 `image_url: seriesCover` ×2） |
| FAKE-06 归档无质检、参考原图进样册 | **成立**：`handlePackageAsSeries` 仅校验标题非空；`sampleUrls` 固定含 `reference_source.image_url` | `AdminPhotoshootRdLab.tsx:810-847` |
| FAKE-07 商用认证无凭证 | 成立 | `characters.ts`（布尔字段 + 标签） |
| FAKE-10 客户端页脚管理入口 | 成立 | `ClientLayout.tsx:103-109`（`switchUser('usr_admin_luzhun')` 一键切换） |
| 僵尸页 prompts/images/workspace | 成立：App.tsx 注册路由，全站零 `setCurrentView` 入口 | `App.tsx:68-70` + 全局 grep 无匹配 |
| 别名路由 series/models | 成立 | `App.tsx:64-65` |
| 工单状态过滤二值化 | 成立：`pending/delivered` 两档，底层 4 态不可见 | `AdminOrdersPipeline.tsx:30-36` |
| 样册指标卡不可点击 | 成立：四个指标卡为纯展示 div | `AdminSeriesManagement.tsx:150-184` |
| 10-11px 字号普遍 | 成立：全局 `text-[10px]/[11px]` 超 100 处 | grep 计数 |
| 交付 ZIP 依赖远程图跨域风险 | 成立：`fetch(photo.image_url)` 对 Unsplash 外链在浏览器 CORS 下会部分失败 | `DeliveriesView.tsx:127-143` |
| 登录 PATH 文案与真实路由不符 | 成立：`PATH: /admin-orders` 文案，实际无 URL 路由 | `LoginForm.tsx:106` |
| `index.html lang="en"` | 成立 | `index.html:2` |
| `AdminStudioView` 旧壳残留 | 成立：组件仍在但全站零引用（死文件 139 行） | grep 仅自身定义 |

### 3.2 与实现有偏差、需更正的

| 原断言 | 复核结果 | 证据 |
|---|---|---|
| FAKE-01「登录密码不校验，首次访问默认已登录」 | **部分成立**：`isLoggedIn` 初始值确为 `saved !== 'false'`（默认已登录）；但「密码不校验」表述不准——登录页根本没有提交校验逻辑，密码框是装饰性的演示掩码（`'••••••••••••'` 预填），点击身份卡片即切换。**性质是「演示登录」而非「弱校验」**，修法是明确演示态标注或做真校验，而非加密码逻辑 | `AppContext.tsx:426-429`、`LoginForm.tsx:21-23` |
| FAKE-02「角色上传只有 URL 无文件选择」 | **成立且更糟**：上传 modal 确实只有 URL 输入框（`placeholder="https://... 或留空"`），留空回落 Unsplash 人脸。补充：R&D Lab 的参考图 intake 反而支持文件上传+拖拽+粘贴（`RdReferenceIntakePanel` 有 `readAsDataURL`）——**同一产品两套上传能力不同步**，角色侧应复用 intake 组件 | `CharactersView.tsx:452-461` vs `RdReferenceIntakePanel.tsx:222-248` |
| 4.5「订单未按用户过滤」 | **需限定范围**：`DeliveriesView.tsx:94-97` **已按 `user_id === currentUser.id` 过滤**（admin 看全量）。未过滤的是 `PersonalWorkspaceView`（僵尸页）与种子数据本身的归属混乱。原评审表述会误导读者以为成片页在泄漏 | `DeliveriesView.tsx:94-97` |

### 3.3 原评审遗漏、本轮补充的

| 编号 | 发现 | 证据 | 影响 |
|---|---|---|---|
| `GAP-01` | **Agent 自主探索 UI 零入口**：服务端已有 `/api/rd/agent/run` + SSE 进度端点 + 双通道完成判定，R&D Lab 界面无任何启动入口；预研仍靠人工四步点击 | `server/agent/runner.ts`、`server/index.ts` vs 全局 grep `agent|自主探索` 于 `src/components/admin/**` 零匹配 | 后端战略能力悬空；预研效率无提升路径 |
| `GAP-02` | **角色可见性越权（比原评审更具体）**：预约台 `availableCharacters` 只排除 `visibility !== 'archived'`，意味着 `pending_review`（他人刚上传未审核）与 `private` 角色都能被任何客户选中预约 | `PromptStudioView.tsx:47-49` + `common.ts:7`（四态定义） | 他人未审人脸进入客户预约台：隐私 + 审核语义双重失效 |
| `GAP-03` | **工单交付按钮无门禁但有「提示性标签」**：原评审「待精修也能直接交付」成立（`:276` 的 `!isDelivered` 只判状态不看 `needsRefinement`），但需补充：UI 已用标签区分「生活原图待净化」/「影棚灰底骨相已定妆」（`:240-248`）——即**设计者知道该挡，只是没挡**。修法明确：`disabled={isProcessing || needsRefinement}` | `AdminOrdersPipeline.tsx:127, 240-287` | 一键绕过定妆直接交付 |
| `GAP-04` | **成片证书 `certificate_id` 有兜底假值**：无证书时显示 `CERT-VISUNA` 默认串 + 「已签发」文案——假 ID 比没有 ID 更损害信任 | `DeliveriesView.tsx:489-521` | 不可验证凭证 |
| `GAP-05` | **搜索框承诺与实现不符**：展厅搜索 placeholder 暗示可搜镜头/机位，实际只搜 `title/subtitle/description` | `ExploreView.tsx:62-65` | 决策信息错位的具体实例 |

### 3.4 原评审「暂时不要做」的确认

- 确认四条全部合理；本轮代码改动严格限定在「门禁与标注」，未新增任何页面/风格/指标卡/动画。

## 4. 行动项修订

在原 `ACT-01~12` 基础上：

| ID | 行动 | 变化 | 状态 |
|---|---|---|---|
| `ACT-03` | 归档门禁：`handlePackageAsSeries` 校验「存在至少一条真实试拍通过记录（非 fallback）」方可打包；参考原图不再强制进 sampleUrls（改为可选勾选） | **本轮已部分完成**（见第 5 节） | 进行中 |
| `ACT-04` | 预约台角色过滤收紧：`visibility === 'published' && (is_platform || owner_id === currentUser.id)`；`pending_review` 一律不可选 | 补充 GAP-02 | 待开始 |
| `ACT-13`（新） | R&D Lab 接入「AI 自主探索」：新建课题旁加「AI 探索」入口，消费 `/api/rd/agent/run` + `/events` SSE，进度条渲染业务事件；完成后人工校准仍走四步 | 补充 GAP-01 | 待开始 |
| `ACT-14`（新） | 角色「上传」复用 R&D intake 的文件上传组件（拖拽/粘贴/Base64），替换 URL 输入框 | 补充 FAKE-02 复核 | 待开始 |
| `ACT-15`（新） | 交付证书假 ID 修复：无真实证书时显示「证书生成中」而非 `CERT-VISUNA` 默认串 | 补充 GAP-04 | 待开始 |

## 5. 本轮已完成的代码改动

1. **归档质检门禁**（ACT-03 部分）：`handlePackageAsSeries` 增加「真实试拍通过」校验——`trial_shots` 中须存在 `hierarchy_check_passed === true` 且 `review_source` 非 `structured_fallback` 的记录；无密钥（fallback 产物）不允许直接打包上架，toast 明示原因。
2. **归档封面上架策略收紧**：`sampleUrls` 不再无条件塞参考原图，参考图作为「灵感光色母版」内页需显式选择保留。

> 以上改动的详细行为见 `docs/change-timeline.md` 当日条目；验证方式见时间线「验证」字段。

## 6. 待产品拍板（与原评审一致，重申优先级）

1. 定位拍板（ACT-01）——阻塞 IA 收敛的全部工作。
2. 试拍改名的最小方案：若短期无真实生成，把「试拍」按钮与文案改为「参数审校」，去掉「样张」暗示——这是 ACT-10 里成本最低、信任收益最高的单项。
3. 僵尸三页处置：建议直接从 App.tsx 摘除路由（并入管理端资产库），比「待并入」更干净。

## 7. 相关文档

- 原评审：[2026-11-13-web-ux-global-review.md](./2026-11-13-web-ux-global-review.md)（`REV-2026-11-13-01`）
- [评审档案索引](./README.md) · [变更时间线](../change-timeline.md) · [Agent 链路速查卡](../agent-quick-reference.md)
