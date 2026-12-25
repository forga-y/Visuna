# 前端架构（Frontend Architecture）

> 域：工程 · 代码入口：`src/main.tsx`、`src/App.tsx`、`src/context/AppContext.tsx` · 状态：已实现 · 最后更新：2026-11-12

## 1. 技术栈

- React 19 + TypeScript + Vite 8。
- Tailwind CSS v4 + CSS 变量主题；`motion` 做动效；`lucide-react` 做图标。
- 无 React Router：通过 `currentView` 状态切换页面。

## 2. 入口与布局

```text
src/main.tsx
└─ App.tsx
   └─ AppProvider
      ├─ AuthLayout  → LoginPage
      ├─ ClientLayout → Navbar + Client Pages + Footer
      └─ AdminLayout  → AdminSidebar + AdminHeader + Admin Pages + StatusBar
```

- `AppRouter` 根据 `currentView` 与 `isLoggedIn` 选择布局。
- 客户端路由：`explore`、`characters`、`studio`、`deliveries`；`series`/`models` 为别名。
- 管理端路由：`admin-orders`、`admin-series`、`admin-rd-lab`、`admin-templates`、`admin-sandbox`、`admin-models`、`admin-assets`、`admin-audit`。

## 3. 状态管理

- 单一 `AppContext` 承载用户、主题、集合数据、订单、模板、模型、R&D 会话、审计、Toast。
- 持久化键集中在 `STORAGE_KEYS`，数据写入 `localStorage`。
- 主题：`studioTheme` + `surface`（`portal | admin`）+ `themeModePreference`（`light | dark | system`）+ 解析后的 `colorMode`；写入 `data-theme` / `data-surface` / `data-mode` 与 `.light/.dark`，Portal/Admin 偏好独立持久化。
- 优点：演示态改动快；风险：Context 过大、重渲染范围广、难以按域拆分。

## 4. 组件分层

| 层 | 目录 | 职责 |
|---|---|---|
| 页面壳 | `src/pages/*` | 只做路由与布局组合 |
| 领域视图 | `src/components/<domain>/*` | 业务视图与交互 |
| 通用组件 | `src/components/common/*` | SafeImage、Lightbox、Toast、Tooltip 等 |
| 布局 | `src/layouts/*` | Auth/Client/Admin 外壳 |
| 数据 | `src/data/*` | 种子数据、注册表、纯函数 |
| 类型 | `src/types/*` | 领域类型与枚举 |

## 5. 样式与设计系统

- `src/styles/themes/portal.css` 与 `admin.css` 分别定义 Portal / Admin 两作用域的 Light / Dark 语义 token（Admin 明室为 Gallery Workbench，Portal 明室为 Gallery Light，暗房共用 Darkroom）；`effects.css` 定义扁平 chrome（`.glass-*` / `.surface-*`）、发丝线与影像遮罩（无毛玻璃/光晕）；`animations.css` 定义入场与交互动效。
- 组件使用语义 token（`bg-card`、`text-foreground`、`border-border`），避免硬编码颜色与作用域判断；`index.html` 预启动脚本按身份/作用域预写属性避免明暗闪烁。
- 排版：`.font-display` / `.font-editorial`（Instrument Sans + Noto Sans SC 无衬线粗体）+ `IBM Plex Mono` 元数据。
- 静态影像统一放 `public/assets/images/`，用 `/assets/images/...` 引用，确保 dev 与生产构建路径一致。

## 6. 已知问题

- 无 URL 路由：刷新/分享无法还原页面，深链缺失。
- `AppContext` 过大，业务域耦合；后续应按域拆分或引入轻量 store。
- `prompts`、`images`、`workspace` 页面未进主导航，属于孤儿路由。
- 大量 `div` 点击卡片与 10–11px 字号，键盘/移动端可访问性不足。
- 图片多为静态资源/Base64，缺懒加载、CDN 与尺寸优化策略。

## 7. 相关文档

- [总体架构](./architecture-overview.md)
- [数据模型](./data-model.md)
- [质量与测试](./quality-and-testing.md)
