# 新设计点标准化沉淀规范（Pattern Capture Loop）

每当在具体项目中打磨出一个经用户认可、跨项目可复用的界面或交互设计点时，按以下 4 步回填进 `references/patterns/`：

## 1. 抽象去业务、去技术
- 剥离具体产品名、业务词条、页面名称、实现框架、代码、样式属性与工程命令（保持 100% 业务无关、技术无关）。
- 只保留可见可感的布局结构、空间比例、材质观感、交互手感、状态切换规则、失败防护与验收要点。

## 2. 写成可直接复现的提示词卡
1. 先看 [patterns/INDEX.md](INDEX.md)：归入已有领域（`01-shell-nav` / `02-workflow-inspector` / `03-catalog-reader`）或按需启用预留桶位（`04-forms-and-inputs` / `05-feedback-overlays` / `06-data-tables`）。
2. 查找当前全库最大 `Pxxx` 编号并顺延（如 `P013`），文件命名为 `P013-<kebab-case-slug>.md`。
3. 基于 [../../templates/pattern-card.template.md](../../templates/pattern-card.template.md) 填写五段结构：**何时使用 + 复现提示词 + 效果细节 + 避坑 + 验收要点**。
4. 「复现提示词」必须是**一句自包含的自然语言描述**：直接写清位置、组成、交互与感受，让任何 AI 读到这一句就能理解并复现该效果；不写“应该做到专业克制”这类空话，不引用任何站点、代码、框架、业务词或外部上下文。一句话说不清时，说明它还不是原子设计点，应先拆分。

## 3. 保持“索引极薄、正文按需”
- 在所属领域的 `INDEX.md` 只追加 **1 行精简索引**（`编号 | 模式名 | 页面区域或触发条件（≤20字） | 卡片链接`），严禁把实现细节塞进索引表。
- 同步更新 [patterns/INDEX.md](INDEX.md) 对应领域的模式数量与编号范围。
- 若该模式同时能捕获一类普遍反模式，在 [../guides/audit-and-verification.md](../guides/audit-and-verification.md) 根因表与 [../../templates/verification-checklist.template.md](../../templates/verification-checklist.template.md) 补对应核验项。

## 4. 运行树形递归自检
在本 Skill 目录运行：

```bash
node scripts/check-skill.mjs
```

确保 `SKILL.md` 字数预算、两级 `INDEX.md` 覆盖率、全局编号唯一性、五段提示词卡结构、相对链接有效性以及零业务/技术词泄漏全部通过。
