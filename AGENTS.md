# AGENTS.md

> 项目级 AI 协作入口。优先级低于平台系统/开发者指令，高于个人习惯。
> 约定：根目录 `AGENTS.md`，纯 Markdown，无必填字段；嵌套时离被改文件最近的优先。

## 项目速览

Visuna 是面向中文与全球创作者的高定 AI 摄影视觉平台，双端结构：

- **客户端**：主题样册、角色资产库、预约拍摄、成片与工单。
- **管理端**：工单流水线、主题预研（R&D Lab）、样册/模板/模型管理、试验场、审计。
- **核心链路**：参考图 → Visual DNA → 三机位（远/中/近）→ 角色替换 → 样册/成片 → 商用交付。

## 常用命令

- `npm run dev`：开发服务（Express + Vite，端口 3005；可用 `PORT` 覆盖）。
- `npm run lint`：`tsc --noEmit`。
- `npm run build`：生产构建。
- 首次或依赖缺失先 `npm install`；本机 `tsc` 版本不匹配时，以安装后的本地版本为准。

## 架构地图

- 前端：React 19 + TypeScript + Vite 8 + Tailwind v4；入口 `src/main.tsx`，状态在 `src/context/AppContext.tsx`。
- 服务端：`server/index.ts` 提供 `/api/rd/*`、`/api/ai/*` 与生产静态服务；密钥只在服务端环境变量。
- 数据：`src/data/*` 种子数据 + `localStorage`；R&D 会话与日志持久化到 `.runtime/rd-persistence.json`。
- 组件：`pages/` 只做路由壳，`components/<domain>/` 承载视图，`components/common/` 放复用件。

## 不可破坏的边界

1. **双端严格分离**：客户端不出现管理员能力；管理端不混入客户下单流程。
2. **角色一致性优先于风格数量**：未验证跨脸型稳定前，不批量新增风格/样册。
3. **参考图主体解耦**：只提取光影、构图、服装、色彩，不提取原图人物五官。
4. **反空泛护栏**：提示词必须包含可执行的光学、材质、色彩语言；禁止「高级感/电影感/8K」等空词。
5. **商用信任**：商用模特、授权、交付文案必须可验证，不夸大、不伪造资质。
6. **隐私与授权**：人脸上传、存储、删除、商用范围必须有明确说明；不得默认公开。
7. **不虚构能力**：不得把未实现的生成能力写成「已交付/已商用」。

## 变更记录（强制）

- 任何关键业务或技术调整，必须在同一次改动中更新 `docs/change-timeline.md`。
- 每条含：日期、分类、变更、影响、验证；**正文 ≤300 个中文字符**，超出拆分。
- 分类：`[业务]` `[技术]` `[体验]` `[数据]` `[运维]` `[治理]` `[评估]` `[提案]`。
- 未落地只能标 `[评估]` / `[提案]`，不得写成「已完成」。
- 日期倒序；同日按 `[治理] → [评估] → [业务] → [技术] → [体验] → [数据] → [运维] → [提案]` 排序。

## 分支规范

- `main` 是唯一可发布主线，只接受合并更新，不直接在 `main` 上提交。
- 开发一律在 feature 分支：命名 `<type>/<kebab-topic>`，`<type>` 取 `feature` / `fix` / `docs` / `refactor` / `chore` / `test`（如 `feature/autonomous-theme-exploration`）。
- **一个分支只承载一个主题**：不把不相关的功能、评审修复、重构、文档治理堆在同一分支；主题完成即合并并删除分支，再开下一个分支。
- 新分支从最新 `main` 切出：`git switch main && git pull --ff-only && git switch -c <type>/<topic>`。
- 开发期间小步提交，遵循 Conventional Commits 中文描述；提交前通过 `npm run lint`、`npm run build`。
- 同步主线用 `git rebase main`，不在 feature 分支上反向合并 `main`。
- 合并到 `main` 前先推送同名远端分支；优先 fast-forward（`git merge --ff-only <branch>`），不能 ff 或有评审意见时走 PR。
- 合并完成后删除已合并的 feature 分支（本地与远端），再开始下一个主题。
- 远端操作（push / merge / 删除分支）须用户明确确认后才执行。

## 工作流

1. 读：`AGENTS.md` → `docs/agent-handbook.md` → `docs/README.md` → `docs/change-timeline.md` → 相关代码。
2. 判：确认改动属于业务/技术/体验哪一类，是否需要更新领域文档。
3. 改：最小范围修改，沿用现有模式；不顺手重构无关代码。
4. 记：追加时间线条目，同步更新文档索引；产品/UX/架构评审按 `docs/reviews/README.md` 建档，复审新建 followup，不覆盖历史。
5. 验：`npm run lint`、`npm run build`；AI 接口补 `curl` / 页面手测。
6. 报：改了什么、为什么、影响面、验证结果、未完成风险。

## 已知风险

模拟出片链路、无支付/排期、成片未按用户隔离、下载缺陷、IA 债务、演示权限入口、`localStorage` 配额、无障碍与工具链问题，详见 `docs/agent-handbook.md` 第 4 节。

## 权威文档

- `docs/README.md`：文档总索引。
- `docs/domains/README.md`：业务模块索引（一个模块一篇）。
- `docs/tech/README.md`：工程技术索引（按主题组织）。
- `docs/agent-handbook.md`：详细设计、代码、验证与禁止事项。
- `docs/change-timeline.md`：业务与技术变更时间线。
- `docs/design/README.md`：视觉方向与设计 tokens；客户端视觉变更先对齐。
- `docs/reviews/README.md`：产品、设计、体验、架构与治理评审的索引、模板与复审规则。
