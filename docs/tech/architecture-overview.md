# 总体架构（Architecture Overview）

> 域：工程 · 代码入口：`server.ts`、`src/App.tsx`、`src/context/AppContext.tsx` · 状态：已实现 · 最后更新：2026-11-12

## 1. 目标与范围

说明 Visuna 的双端前端、Express 服务端、Gemini AI 流水线与数据持久化的整体关系，帮助研发快速定位改动边界。

## 2. 架构图

```text
Browser
├─ AuthLayout  → LoginPage
├─ ClientLayout → Explore / Characters / Studio / Deliveries
└─ AdminLayout  → Orders / Series / R&D Lab / Templates / Sandbox / Models / Assets / Audit
        │
        │ fetch /api/*
        ▼
Express server.ts (port 3005, override with PORT)
├─ /api/health
├─ /api/rd/*        → 视觉解析、分镜推演、试拍验证、会话持久化
├─ /api/ai/*        → 模板执行、模型连通性探测
├─ static dist/     → 生产前端
└─ .runtime/rd-persistence.json
        │
        ▼
External AI Providers
├─ Google Gemini / Vertex AI
├─ OpenRouter / FAL / BFL / Midjourney relay
└─ Private VPC (optional)
```

## 3. 关键设计

- **双端分离**：客户端与管理端共用 `AppContext`，但布局、导航与能力边界分离。
- **服务端代理**：所有 AI 调用走 `/api/*`，客户端不持有密钥；提供商差异由 `modelRegistry` 抽象。
- **结构化输出**：视觉解析与试拍验证使用强类型 JSON Schema，避免自由文本漂移。
- **演示态数据**：前端以 `src/data/*` + `localStorage` 为主；R&D 会话与 LLM 日志落 `.runtime`。
- **主题系统**：三套影棚主题 × 明暗模式，通过 CSS 变量与 `data-theme` / `data-mode` 切换。

## 4. 数据流

1. 用户在客户端选样册/角色 → 提交订单 → `photoshootDeliveries`。
2. 管理端工单中心精修/出片 → 更新订单 → 客户端成片页读取。
3. 管理端预研室上传参考图 → `/api/rd/extract-dna` → Visual DNA → 三机位 → 试拍 → 归档/上架。
4. 模板/模型变更 → 试验场验证 → 回写模板 → 业务调用生效。

## 5. 约束与失败模式

- 无数据库：刷新/清缓存可能丢失数据；多设备不同步。
- 无真实鉴权：演示身份可切换，不能直接上线。
- 无真实生图：出片复用样册封面，属于演示逻辑。
- 无队列/重试：长任务失败后只能手动重试。
- 无 API 限流/预算护栏：生产前必须补。

## 6. 相关文档

- [前端架构](./frontend-architecture.md)
- [后端 API](./backend-api.md)
- [AI 流水线](./ai-pipeline.md)
- [数据模型](./data-model.md)
