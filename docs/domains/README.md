# 业务文档索引

> 一个业务模块一篇文档，面向产品、设计、运营与研发共读。
> 统一模板：模块定位 / 目标用户 / 核心流程 / 关键对象 / 当前实现 / 业务规则 / 已知问题 / 相关文档。
> 新增模块请复制 [`_template.md`](./_template.md)。

## 客户端模块

| 文档 | 模块 | 代码入口 | 状态 |
|---|---|---|---|
| [lookbook-storefront.md](./lookbook-storefront.md) | 主题样册展厅 | `src/components/explore/ExploreView.tsx` | 演示态 |
| [character-library.md](./character-library.md) | 角色资产库 | `src/components/characters/CharactersView.tsx` | 演示态 |
| [booking-and-orders.md](./booking-and-orders.md) | 预约拍摄与下单 | `src/components/studio/PromptStudioView.tsx` | 演示态 |
| [delivery-and-licensing.md](./delivery-and-licensing.md) | 成片交付与授权 | `src/components/deliveries/DeliveriesView.tsx` | 演示态 |

## 管理端模块

| 文档 | 模块 | 代码入口 | 状态 |
|---|---|---|---|
| [order-fulfillment.md](./order-fulfillment.md) | 工单中心 | `src/components/admin/AdminOrdersPipeline.tsx` | 演示态 |
| [lookbook-management.md](./lookbook-management.md) | 样册管理 | `src/components/admin/AdminSeriesManagement.tsx` | 演示态 |
| [theme-research-lab.md](./theme-research-lab.md) | 主题预研 R&D Lab | `src/components/admin/AdminPhotoshootRdLab.tsx` | 已实现 |
| [prompt-template-management.md](./prompt-template-management.md) | 模板管理 | `src/components/admin/AdminTemplateManagement.tsx` | 已实现 |
| [model-registry.md](./model-registry.md) | 模型管理 | `src/components/admin/AdminModelManagement.tsx` | 已实现 |
| [sandbox-testbed.md](./sandbox-testbed.md) | 试验场 | `src/components/admin/AdminSandboxTestbed.tsx` | 已实现 |
| [asset-repository.md](./asset-repository.md) | 核心资产 | `src/components/admin/AdminCreativeAssetHub.tsx` | 演示态 |
| [audit-trail.md](./audit-trail.md) | 审计流水 | `src/components/admin/AdminAuditView.tsx` | 演示态 |

## 跨域模块

| 文档 | 模块 | 说明 | 状态 |
|---|---|---|---|
| [identity-and-access.md](./identity-and-access.md) | 身份与权限 | 客户端/管理端双身份、角色与边界 | 演示态 |
| [trust-and-licensing.md](./trust-and-licensing.md) | 信任与商用授权 | 人脸隐私、AI 标识、商用许可 | 规划中 |
| [pricing-and-packaging.md](./pricing-and-packaging.md) | 定价与套餐 | 试拍、单套、订阅、品牌工作台 | 规划中 |

## 历史/待接入导航模块

| 文档 | 模块 | 代码入口 | 状态 |
|---|---|---|---|
| [prompt-asset-library.md](./prompt-asset-library.md) | 提示词资产库 | `src/components/prompts/PromptLibraryView.tsx` | 演示态 |
| [image-asset-library.md](./image-asset-library.md) | 影像资产库 | `src/components/images/ImageAssetsView.tsx` | 演示态 |
| [personal-workspace.md](./personal-workspace.md) | 个人工作空间 | `src/components/workspace/PersonalWorkspaceView.tsx` | 演示态 |

> 这三个页面已有路由与实现，但尚未进入主导航，属于信息架构待收敛项。

## 领域规范

- [摄影专业术语、三机位分镜体系与全网分类规范](./photography-domain-and-multi-camera-guide.md)
- [Visuna 变更时间线](../change-timeline.md)
- [Visuna AI 协作手册](../agent-handbook.md)
