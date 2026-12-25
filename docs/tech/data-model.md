# 数据模型（Data Model）

> 域：工程 · 代码入口：`src/types/*`、`src/data/*`、`src/context/AppContext.tsx` · 状态：已实现 · 最后更新：2026-11-13

## 1. 领域实体

| 实体 | 说明 | 关键关系 |
|---|---|---|
| `User` | 用户与角色 | 1:N 订单、角色、提示词 |
| `Character` | 虚拟/定制角色 | 1:N 订单；N:M 样册兼容 |
| `PhotoshootSeries` | 独立样册模型；封面是样册字段，内页是样册子记录 | N:1 封面素材；1:N `LookbookPlate`；N:1 来源解析 |
| `LookbookPlate` | 样册内页 | N:1 `ImageAsset`；N:1 `PhotoshootSeries` |
| `PhotoshootOrder` | 拍摄工单 | N:1 样册/角色；1:N 成片 |
| `PromptAsset` | 提示词资产 | 1:N `PromptVersion`；N:M 角色/样册 |
| `ImageAsset` | 站点素材记录（当前图片为主，为视频/音频/文档预留） | 被参考版本/解析/试拍/样册引用 |
| `PromptTemplate` | AI 工序模板 | N:1 逻辑模型 |
| `ThemeRdSession` | 预研会话聚合根 | 1:N 参考版本/解析快照/试拍；N:1 关联样册 |
| `RdReferenceRevision` | 参考底片版本 | N:1 会话；N:1 素材；1:N 解析快照 |
| `RdVisualAnalysisSnapshot` | 一次视觉解析的不可变证据 | N:1 参考版本；N:1 素材；1:N 试拍 |
| `RdTrialShotRecord` | 试拍与审校记录 | N:1 解析快照；N:1 输出素材；仅当前快照记录可入册 |
| `ModelProviderSpec` | 供应商 | N:M 逻辑模型 |
| `RegisteredModelSpec` | 逻辑模型 | N:M 供应商 |
| `ModelEndpointBinding` | 供应通道 | 连接模型与供应商 |
| `AuditLogItem` | 业务审计 | N:1 用户 |
| `LlmInvocationRecord` | 模型调用日志 | N:1 会话/模板 |

## 2. 预研会话分层（已实现）

旧模型把参考图、标题、DNA、分镜、试拍、上架 ID 都塞进一个可变的 `ThemeRdSession`。切换参考图或重新解析时，字段会互相残留：图片换了 DNA 没换、DNA 换了标题没换、旧试拍继续参与新方案入册。现在分为三个边界：

1. **预研会话**：只描述当前意图与解析版本。
2. **样册**：`PhotoshootSeries` 是独立模型，封面/内页/来源解析都在样册自身。
3. **素材**：`ImageAsset` 是站点素材记录，所有业务实体只持 `asset_id` 引用，URL 是展示缓存。

```text
ThemeRdSession（预研聚合根）
├─ reference_source           当前草稿参考图（持 asset_id + URL 缓存）
├─ reference_revisions[]      参考底片版本（持 asset_id）
├─ analysis_history[]         解析快照（持 reference_asset_id）
│   └─ current_analysis_id ──▶ 当前采用的解析快照
├─ trial_shots[]              试拍记录（持 output_asset_id + analysis_id）
├─ title_source / history     课题名来源与变更历史
└─ published_series_id ──────▶ PhotoshootSeries（独立模型，仅引用）

PhotoshootSeries（独立样册）
├─ cover_asset_id + cover_image_url
├─ sample_asset_ids[] + sample_image_urls[]
├─ plates[]                  每个内页持 image_asset_id
└─ source_session_id / source_analysis_id
```

### 2.1 真相来源

| 问题 | 唯一真相 | 说明 |
|---|---|---|
| 当前想用哪张图？ | `reference_source.asset_id` + `image_url` 缓存 | 只是草稿选择，不代表已解析 |
| 当前方案基于哪张图？ | 当前 `RdVisualAnalysisSnapshot.reference_id` + `reference_asset_id` | 与草稿图不一致即 `isReferenceDirty`，锁定 Step 2–4 |
| 当前 DNA / 模板 / 分镜是什么？ | 当前解析快照 | 会话上的同名字段是读取投影，兼容旧组件，写入时同步快照 |
| 哪些试拍可以入册？ | `trial.analysis_id === current_analysis_id` | 旧解析版本记录隔离，不参与入册/上架 |
| 课题名谁说了算？ | `title_source` | `manual` 不被静默覆盖；其余来源可自动对齐 |
| 方案确认过没有？ | `RdVisualAnalysisSnapshot.confirmed_at` | DNA/模板/分镜变更后清空；Step 3 需重新确认 |
| 样册封面在哪？ | `PhotoshootSeries.cover_asset_id` + `cover_image_url` 缓存 | 封面是样册字段，不在会话上 |
| 样册由哪次解析生成？ | `PhotoshootSeries.source_analysis_id` | 会话只保留 `published_series_id` 引用 |
| 样册是草稿还是已上架？ | `PhotoshootSeries.publication_status` | 会话状态只到 `verified` / `archived_asset`，不重复存草稿/上架 |
| 素材本体在哪？ | `ImageAsset.storage_key` / `storage_url` | 业务实体只持 `asset_id`；URL 可轮换 |

### 2.2 标题对齐规则

- `manual`：保留用户命名，解析建议写入 `pending_title_suggestion`，Step 2 显示「采用建议 / 保留现名」。
- `default` / `preset` / `auto` / `suggested` / `legacy`：重新解析后自动采用 `suggested_title`，同时写 `title_history`，Step 1 可恢复上一名称。
- 旧会话没有 `title_source` 时按 `legacy` 处理：允许自动对齐，避免「故宫红墙 + 沙漠图 + 石库门 DNA」继续共存；变更可回滚。

### 2.3 为什么不是其他形式

| 方案 | 结论 | 原因 |
|---|---|---|
| 单对象就地修改 | 放弃 | 字段生命周期不同，切换必残留；无法判断哪张图/哪次解析产生了哪条试拍 |
| 完全规范化数据库 | 暂缓 | 当前是 localStorage + 单 JSON 文件，跨表事务与迁移成本高于收益 |
| 事件溯源 | 暂缓 | 需要事件回放、快照压缩与版本升级，当前团队/数据量不匹配 |
| 聚合根 + 快照 + 指针 | 采用 | 保持单会话读写简单，同时获得版本、回滚、旧数据兼容；后续可平滑迁移到关系表 |

### 2.4 迁移与剩余边界

- 旧会话补 `schema_version: 2`、`title_source: legacy`、空 `analysis_history` / `reference_revisions`，不改 DNA、试拍与标题内容。
- 旧 `draft_series` / `published_series` 会话状态归一化为 `verified`；样册状态改从 `PhotoshootSeries.publication_status` 读取。
- 首次重新解析会创建 `ref_*` 与 `ana_*`；旧试拍因缺少 `analysis_id` 自动隔离，不删除。
- 旧样册没有 `cover_asset_id` / `source_analysis_id`，继续用 `cover_image_url` / `plates[].image_url` 展示；重新封装后补引用。
- 当前实现：素材走本地路径/DataURL；OSS 上传为后续可选能力，不在本轮接线。尚未落地：参考图 consent/授权凭证、服务端写入校验。

### 2.5 素材引用模型

`ImageAsset` 是当前唯一的站点素材记录（接口名为兼容保留）：

- `asset_type`：`image` / `video` / `audio` / `document`，当前只落图片，其它类型不另建一套存储。
- `storage_provider`：当前实际只产生 `local`；`oss` / `external` 为后续扩展。
- `storage_key`：当前存本地路径；后续接 OSS 时存 object key。
- `storage_url`：本地路径或 DataURL，是当前展示地址，不是唯一真相。
- 等视频/音频/文档出现专属字段（时长、编码、页数）时，再拆 `MediaAsset` 判别联合，共用 storage 引用；现在提前复制多张资产表只会增加同步成本。

引用规则：

| 业务实体 | 引用字段 | 说明 |
|---|---|---|
| `RdReferenceRevision` | `asset_id` | 参考底片版本引用素材 |
| `RdVisualAnalysisSnapshot` | `reference_asset_id` | 解析基于哪份素材 |
| `RdTrialShotRecord` | `output_asset_id` | 试拍/审校输出素材 |
| `PhotoshootSeries` | `cover_asset_id` | 样册封面 |
| `PhotoshootSeries` | `sample_asset_ids[]` | 样册样例素材集合 |
| `LookbookPlate` | `image_asset_id` | 样册内页 |

`*_image_url` / `*_image_urls` 全部是展示缓存：用于旧数据兼容和首屏直出；换存储或 URL 轮换时，以 `asset_id` 重新解析为准。

## 3. 关系图（简化）

```text
User 1──N Character
User 1──N PhotoshootOrder
PhotoshootSeries 1──N LookbookPlate
PhotoshootSeries 1──N ShotPlanItem
PhotoshootSeries N──1 ImageAsset（cover_asset_id）
LookbookPlate N──1 ImageAsset（image_asset_id）
PhotoshootSeries N──1 RdVisualAnalysisSnapshot（source_analysis_id）
PhotoshootOrder N──1 PhotoshootSeries
PhotoshootOrder N──1 Character
PhotoshootOrder 1──N DeliveredShotPhoto
PromptAsset 1──N PromptVersion
PromptAsset N──M Character / PhotoshootSeries（AssetRelationship）
ThemeRdSession 1──N RdReferenceRevision
RdReferenceRevision N──1 ImageAsset（asset_id）
RdReferenceRevision 1──N RdVisualAnalysisSnapshot
ThemeRdSession 1──N RdVisualAnalysisSnapshot（current_analysis_id 指向当前版本）
RdVisualAnalysisSnapshot N──1 ImageAsset（reference_asset_id）
RdVisualAnalysisSnapshot 1──1 VisualDnaBlueprint / StructuredPromptTemplate
RdVisualAnalysisSnapshot 1──N DerivedShotSpec
RdVisualAnalysisSnapshot 1──N RdTrialShotRecord
RdTrialShotRecord N──1 ImageAsset（output_asset_id）
RegisteredModelSpec N──M ModelProviderSpec（ModelEndpointBinding）
```

## 4. 存储

| 存储 | 键/路径 | 内容 |
|---|---|---|
| `localStorage` | `visuna_characters_v2` | 角色 |
| `localStorage` | `visuna_series_v2` | 样册 |
| `localStorage` | `visuna_prompts_v2` | 提示词 |
| `localStorage` | `visuna_images_v2` | 影像资产 |
| `localStorage` | `visuna_deliveries_v2` | 订单/成片 |
| `localStorage` | `visuna_rd_sessions_v1` | 预研会话 |
| `localStorage` | `visuna_model_*_v2` | 模型/提供商/绑定/路由 |
| 服务端 | `.runtime/rd-persistence.json` | R&D 会话 + LLM 日志 |

## 5. 状态枚举

- `OrderStatus`：`pending_processing` / `refining` / `shooting` / `delivered`。
- `RefinementStage`：`raw_submitted` / `element_purified` / `landmark_locked` / `approved_ready`。
- `PublicationStatus`：`draft` / `published` / `archived` / `pending_review`。
- `LookbookShotScale`：`wide` / `medium` / `closeup` / `candid`。
- `BindingSupplyNature`：`official` / `cloud_managed` / `third_party`。

## 6. 数据风险

- 无数据库与迁移：字段演进靠兼容代码，容易产生脏数据。
- `localStorage` + Base64 有配额风险；当前图在 `reference_source.image_url` 与版本记录中各存一份，多张上传图会快速放大体积。当前接受该限制，后续可迁移对象存储。
- URL 不是永久真相；页面以 `*_asset_id` 重新解析。当前本地路径稳定，未来接 OSS 时再处理签名过期。
- 解析快照保存完整 DNA / 模板 / 分镜，旧会话首次解析后体积增长；需 Schema 版本号与快照压缩/清理策略。
- 多用户数据未做行级隔离；订单/成片存在越权展示。
- 资产关系靠 `AssetRelationship` 手动维护，缺级联删除与引用检查。
- 生产需补：Schema 版本、迁移脚本、服务端校验、软删除、审计不可篡改。

## 7. 相关文档

- [总体架构](./architecture-overview.md)
- [后端 API](./backend-api.md)
- [安全与隐私](./security-and-privacy.md)
