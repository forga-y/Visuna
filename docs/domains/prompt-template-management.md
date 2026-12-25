# 模板管理（Prompt Template Management）

> 域：管理端 · 代码入口：`src/components/admin/AdminTemplateManagement.tsx`、`src/context/AppContext.tsx` · 状态：已实现 · 最后更新：2026-12-24

## 1. 模块定位

统管全站 AI 工序的「规格单」：系统角色指令、输入/输出 JSON 契约、绑定模型与采样参数、版本与测试用例。它让 AI 任务从「随手写提示词」变成可审计、可复用的工程资产。

## 2. 目标用户与场景

- AI 工程师：维护反推、分镜、试拍、角色设计等模板。
- 摄影总监：调整导演指令、反空泛规则与输出结构。
- 运营/QA：用测试用例回归模板效果，避免改坏线上工序。

## 3. 核心流程

1. 选择模板或新建模板（`template_key` 唯一）。
2. 编辑系统指令、输入/输出 Schema、模型与 temperature/topP。
3. 用测试用例在「试验场」验证，携带草稿一键跳转。
4. 保存版本、启用/停用、查看更新记录。

## 4. 关键对象

| 对象 | 关键字段 | 说明 |
|---|---|---|
| `PromptTemplate` | `template_key`、`system_instructions`、`input_schema`、`output_schema` | 模板主对象 |
| `model_config` | `model`、`temperature`、`topP` | 采样参数 |
| `test_cases` | `input`、`expected_output_hint`、`sample_image_url` | 回归样例 |

## 5. 当前实现

- 模板列表、规格编辑、JSON Schema 编辑、模型选择、版本与状态。
- 与试验场双向 handoff：模板草稿可带入沙盒，沙盒结果可回写。
- 模板覆盖 R&D 反推、三机位推演、试拍验证、角色设计/规范化、提示词生成等。
- 模板持久化在 `localStorage`，默认值来自 `src/data/promptTemplates.ts`。
- 2026-12-24：页头在小屏堆叠，分类 tab 移动端使用短标签，模板目录移动端限高 280px。

## 6. 业务规则与边界

- `template_key` 是业务调用的稳定标识，不能随意改。
- 输入/输出 Schema 必须与调用方契约一致；破坏性变更需升版本。
- 生产模板必须为 `active`；`draft`/`deprecated` 不得被业务调用。
- 系统指令必须包含反空泛、主体解耦与输出格式约束。

## 7. 已知问题与机会

- 缺审批/发布流：谁能改生产模板、谁只能提草稿，未定义。
- 缺自动回归：模板改动后不会自动跑测试用例，容易线上翻车。
- 缺版本对比与一键回滚（目前有版本字段，但无可视化 diff）。
- 缺模板市场/共享：优秀模板无法在团队/创作者之间复用。
- 缺成本与延迟看板：不同模型/通道的 token、耗时、成功率未汇总。

## 8. 相关文档

- [试验场](./sandbox-testbed.md)
- [模型管理](./model-registry.md)
- [提示词模板架构](../tech/prompt-template-architecture.md)
