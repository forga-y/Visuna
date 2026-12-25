# 主题预研 R&D Lab（Theme Research Lab）

> 域：管理端 · 代码入口：`src/components/admin/AdminPhotoshootRdLab.tsx`、`src/components/admin/rd-lab/*` · 状态：已实现 · 最后更新：2026-11-13

## 1. 模块定位

把一张参考图变成可复用的样册生产配方：提取 Visual DNA、推演三机位、用签约模特试拍验证、归档为图片/提示词资产或发布样册。它是 Visuna 最核心的差异化能力。

## 2. 目标用户与场景

- 摄影总监：拆解小红书/Pinterest/杂志参考图，形成可执行布光与构图方案。
- 视觉研发：验证某套光色方案跨脸型、跨性别的出片稳定性。
- 运营：把验证过的主题快速封装成可售卖样册。

## 3. 核心流程

1. **选定参考图**：上传/粘贴/外链/站内底片，填写分类、平台标签、导演批注。
2. **确认视觉方案**：解析主次叙事、场景减法、光学参数、60/30/10 色彩与肤色锚点。
3. **换人试拍验证**：切换签约模特，按远/中/近三机位生成并验证。
4. **归档与上架**：保存为图片/提示词资产，或发布为主题样册。

## 4. 关键对象

| 对象 | 关键字段 | 说明 |
|---|---|---|
| `ThemeRdSession` | `status`、`reference_source`、`reference_revisions`、`analysis_history`、`current_analysis_id`、`title_source`、`trial_shots`、`published_series_id` | 预研会话聚合根；只引用样册 |
| `RdReferenceRevision` | `asset_id`、`reference_hash`、`image_url` 缓存、`captured_at` | 已解析参考底片版本 |
| `RdVisualAnalysisSnapshot` | `reference_id`、`reference_asset_id`、`analysis_model`、`visual_dna`、`derived_shots`、`confirmed_at` | 一次解析的不可变证据 |
| `PhotoshootSeries` | `cover_asset_id`、`cover_image_url` 缓存、`plates`、`source_session_id`、`source_analysis_id` | 独立样册模型；封面是样册字段 |
| `ImageAsset` | `asset_type`、`storage_provider`、`storage_key`、`storage_url` 缓存 | 站点素材引用；支持图/视频/音频/文档 |
| `VisualDnaBlueprint` | `narrative_hierarchy`、`staging_subtraction`、`optics_light_color` | 三层九维方案 |
| `DerivedShotSpec` | `shot_type`、`lens_and_aperture`、`compiled_prompt_*` | 三机位提示词 |
| `StructuredPromptTemplate` | `slot_subject`、`slot_staging`、`slot_theme_dna`、`slot_guardrails` | 四槽位编译结果 |

## 5. 当前实现

- 四步工作流 + 会话抽屉 + Visual DNA 检视器 + 提示词编译器/试拍面板。
- 服务端 Gemini 视觉解析 + 强类型 JSON Schema；LLM 调用记录可追溯。
- 参考图、解析快照、试拍按版本分层：切回已解析图可恢复历史方案，旧试拍自动隔离。
- 重新解析时非手动课题名自动对齐；手动名保留并给出「采用建议 / 保留现名」。
- 主体解耦、反空泛词净化、四槽位编译、三机位推演已落地。
- 支持归档为 `ImageAsset`/`PromptAsset`，或直接发布 `PhotoshootSeries`。
- 样册独立持有封面、内页与来源解析；参考底片/试拍/内页都落为 `ImageAsset` 引用，URL 只是展示缓存。
- 会话状态只表达研究阶段（待解析/校准/已验证/已入资产库）；草稿与上架状态由 `PhotoshootSeries.publication_status` 表达。

## 6. 业务规则与边界

- Step 2 之后必须锁定场景不变量（场景、光线、光比、色彩），只允许机位/动作变化。
- 参考图人物五官必须剥离，改用签约模特骨相锚点。
- 所有提示词必须通过反空泛黑名单；被拦截词要记录。
- 试拍验证通过后才允许上架，避免「未验证风格」进入前台。

## 7. 已知问题与机会

- 只服务管理端，前台用户感知不到这套能力；可产品化为「灵感同款」。
- 步骤多、术语重，操作者需要摄影专业背景；缺新手引导与模板化预设。
- 缺批量解析、方案对比、版本回滚与团队协作。
- 缺「跨脸型稳定性」的量化评分，试拍验证仍偏主观。
- 可沉淀「配方库」：按场景/光线/色彩检索，复用到新样册。

## 8. 相关文档

- [样册管理](./lookbook-management.md)
- [模板管理](./prompt-template-management.md)
- [提示词模板架构](../tech/prompt-template-architecture.md)
- [摄影专业术语与三机位规范](./photography-domain-and-multi-camera-guide.md)
