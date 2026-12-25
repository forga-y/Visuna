# 影像资产库（Image Asset Library）

> 域：客户端/历史模块 · 代码入口：`src/components/images/ImageAssetsView.tsx` · 状态：演示态 · 最后更新：2026-11-12

## 1. 模块定位

把影像作为独立实体管理：上传参考图、查看尺寸/格式/标签、执行反向解析、维护与角色/提示词/样册的显式关系。

## 2. 目标用户与场景

- 摄影总监：收集参考图并反推光学法则。
- 创作者：管理自己的灵感底片与关联资产。
- 运营：复用高价值参考图，追踪来源。

## 3. 核心流程

1. 上传参考图（当前支持标题 + 直链 URL + 标签）。
2. 浏览影像卡片，查看来源、尺寸、格式、标签。
3. 执行「反向解析」，提取相机/布光/可迁移规则。
4. 查看资产拓扑关系，进入大图检视。

## 4. 关键对象

| 对象 | 关键字段 | 说明 |
|---|---|---|
| `ImageAsset` | `storage_url`、`source_type`、`width/height`、`mime_type`、`tags` | 影像主对象 |
| `reverse_analysis` | `cameraSetup`、`transferableRule` | 反向解析结果 |
| `AssetRelationship` | `relationship_type`、`description` | 资产关系 |

## 5. 当前实现

- 影像网格、来源徽标、尺寸/格式、标签、Lightbox。
- 支持反向解析并展示相机设置与可迁移规则。
- 支持显式资产关系展示（reference / inspired_by / reverse_analyzed_from / showcase）。
- 上传弹窗支持标题、URL、标签。

## 6. 业务规则与边界

- 影像资产独立存在，不应被样册/提示词删除级联清掉。
- 反向解析只提取光学与构图规则，不提取人物身份。
- 公开影像需确认版权与肖像权；用户上传默认私有。
- 关系类型需统一枚举，避免自由文本。

## 7. 已知问题与机会

- 页面未进入主导航，属于孤儿路由。
- 上传只支持 URL，不支持本地文件/拖拽/剪贴板；体验落后于 R&D Lab。
- 缺搜索、筛选、去重、批量操作与 CDN 优化。
- 反向解析结果是文本，未结构化到 Visual DNA 字段。
- 缺版权/授权状态与来源追踪。

## 8. 相关文档

- [主题预研 R&D Lab](./theme-research-lab.md)
- [核心资产](./asset-repository.md)
- [数据模型](../tech/data-model.md)
