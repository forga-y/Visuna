# AI 流水线（AI Pipeline）

> 域：工程 · 代码入口：`server.ts`、`src/data/rdLab.ts`、`src/context/AppContext.tsx` · 状态：已实现 · 最后更新：2026-11-12

## 1. 目标与范围

描述从一张参考图到一套可交付三机位样册的完整 AI 链路：参考图解析 → Visual DNA → 分镜推演 → 试拍验证 → 归档/上架。

## 2. 流水线

```text
参考图 + 分类 + 导演批注
        │
        ▼
/api/rd/extract-dna
  ├─ Gemini 视觉理解
  ├─ System Instructions（摄影总监角色）
  ├─ Response JSON Schema（三层九维）
  └─ 主体解耦 + 反空泛净化
        │
        ▼
VisualDnaBlueprint + DerivedShotSpec × 3
        │
        ├─ /api/rd/derive-shots（重推机位）
        └─ /api/rd/trial-shoot（试拍验证）
                │
                ▼
        归档 ImageAsset / PromptAsset
        或发布 PhotoshootSeries
```

## 3. 关键契约

| 阶段 | 输入 | 输出 | Schema |
|---|---|---|---|
| 视觉解析 | 图片、分类、批注、模特锚点 | `VisualDnaBlueprint` + 3 shots | `VISUAL_DNA_EXTRACT_SCHEMA` |
| 分镜推演 | Visual DNA、模特、护栏 | 3 × `DerivedShotSpec` | `DERIVE_ONLY_SCHEMA` |
| 试拍验证 | 机位、编译提示词、模特、DNA | `hierarchy_check_passed`、光学评语 | `TRIAL_VERIFY_SCHEMA` |

## 4. 核心机制

- **三层九维**：叙事主次、场景减法、光学光色；强制按顺序填空。
- **主体解耦**：只提取光影/构图/服装/色彩，不提取原图人物五官。
- **四槽位编译**：主体骨相、场景动作、机位光色、光学护栏；中英文双版。
- **反空泛**：`sanitizeObjectBuzzwords` 服务端净化 + `scanAndPurgeBuzzwords` 客户端实时净化。
- **降级**：无 API Key 或调用失败时返回结构化 fallback，保证演示链路不断。

## 5. 约束与失败模式

- 输出必须是合法 JSON；Schema 不命中时调用方需容错。
- 参考图人物身份必须被替换为签约模特锚点，不能“换脸”原图人物。
- 三机位必须共享同一套场景/光色不变量，只允许景别、焦段、景深、动作变化。
- 试拍未通过不得上架；当前校验偏主观，缺量化评分。
- 长任务缺队列、重试、超时与成本护栏。

## 6. 验证方式

- 用固定参考图跑解析，检查字段完整性、空泛词为 0、三机位齐全。
- 用不同脸型/性别模特跑试拍，检查身份一致性与光学稳定性。
- 检查 LLM 日志的模型、Token、耗时与 fallback 标记。
- 对比 `compiled_prompt_zh/en` 是否包含可执行的光学参数。

## 7. 相关文档

- [提示词模板架构](./prompt-template-architecture.md)
- [模型路由](./model-routing.md)
- [主题预研 R&D Lab](../domains/theme-research-lab.md)
