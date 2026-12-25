# 样册管理（Lookbook Management）

> 域：管理端 · 代码入口：`src/components/admin/AdminSeriesManagement.tsx`、`src/components/admin/series/*` · 状态：演示态 · 最后更新：2026-12-24

## 1. 模块定位

维护可售卖的摄影主题样册：封面、内页正片、三机位分镜、视觉规格、可替换变量、角色兼容性与上下架状态。它是前台展厅的供给源头。

## 2. 目标用户与场景

- 工坊总监：创建/编辑/上架样册。
- 摄影指导：编排内页顺序、封面、分镜与光学规格。
- 运营：控制上下架、活动主题与库存式供给。

## 3. 核心流程

1. 新建样册或从预研会话归档生成草稿。
2. 编辑标题、分类、描述、封面、内页正片与分镜。
3. 配置视觉规格、可替换变量、一致性规则、角色兼容性。
4. 保存草稿 → 预览 → 上架/下架/归档。

## 4. 关键对象

| 对象 | 关键字段 | 说明 |
|---|---|---|
| `PhotoshootSeries` | `title`、`category`、`publication_status`、`author_name` | 样册主对象 |
| `LookbookPlate` | `image_url`、`shot_scale`、`camera_spec`、`is_cover`、`sort_order` | 内页正片 |
| `ShotPlanItem` | `camera_angle`、`lens_choice`、`framing`、`lighting_atmosphere` | 三机位分镜 |
| `VisualSpecification` | `lighting_design`、`camera_setup`、`color_palette` | 视觉规格 |

## 5. 当前实现

- 样册列表、详情工作台、内页正片表单弹窗。
- 支持封面设置、内页排序、上下架、归档与审计。
- 与预研室打通：预研会话可归档为图片/提示词资产，或发布为样册。
- `resolveSeriesPlates` 兼容仅有封面/样片 URL 的旧数据。
- 2026-12-24：列表改 4 格指标条 + 2→4 列精简目录卡与分段筛选；编排台移动端改双栏短标签页签、筛选条横向滚动与 2 列内页卡片。

## 6. 业务规则与边界

- 前台只展示 `published` 状态样册。
- 每本样册必须有且仅有一个封面；内页按 `sort_order` 展示。
- 分类优先使用标准 4×15 品类；自定义分类需保持命名一致。
- 上架前必须完成三机位分镜与视觉规格，不能只有一张封面图。

## 7. 已知问题与机会

- 缺版本快照与回滚：改坏封面/内页后无法一键恢复。
- 缺审批流：谁可以上架、谁可以改价/改分类，没有角色约束。
- 缺前台预览：编辑时看不到用户实际看到的卡片/详情效果。
- 缺使用数据：每本样册的浏览、收藏、预约转化、退款率未回流。
- 缺批量操作与定时上架，活动运营效率低。

## 8. 相关文档

- [主题样册展厅](./lookbook-storefront.md)
- [主题预研 R&D Lab](./theme-research-lab.md)
- [摄影专业术语与三机位规范](./photography-domain-and-multi-camera-guide.md)
