# UIReverse 高明度令牌体系与光学微动效工程指南

> 来源：`UIReverse` 系统令牌规范（`05-design-system-tokens.md`）及核心 CSS/DOM 标本提炼
> 适用范围：Visuna 双作用域样式内核（`portal.css` / `admin.css`）与 `animations.css`

---

## 1. 高明度画布亮度数学纪律（Luminance Rules）

画廊与摄影产品承担展示高色彩饱和度照片的任务，任何发灰、发绿或高饱和的背景都会让照片显得浑浊：

1. **L0 主画布亮度假定（`L ≥ 98%`，饱和度 `< 2%`）**：
   - 日间模式必须保持极高明度的极微色偏纸基（例如 Visuna 的棉纸 `#f5f4f0`、工作台纸 `#f4f4f2`，`UIReverse` 的象牙画廊白 `#fcfbf8` / 建筑冷白 `#fafbfc`）。
   - 严禁使用浑浊的中灰或暖黄大底去争夺摄影色彩表现力。
2. **L1 次级表面亮度差控制在 `3%–4%`（暗房 `≤ 12%`）**：
   - 表面层级优先依赖**大片留白 + `1px` 发丝线（`1px solid var(--border)`）**区分，而非重投影或层层嵌套的深灰底盒。
3. **4 角色品牌色阶（集中于 10% 焦点预算）**：
   - **Primary**：序号点亮（`01 / 02`）、主按钮底色、激活指示线；
   - **Hover**：日间微压暗、夜间微提亮；
   - **Soft Tint（8%–15% 透明度）**：激活行微底衬；
   - **On-Accent Ink**：严格保证在实心主色按钮上满足 WCAG AA（≥ 4.5:1）对比度。
4. **禁止全局 `filter: invert()` 假夜间模式**：
   - 暗房模式必须在独立作用域 CSS（`[data-surface="portal"][data-mode="dark"]`）内重新校准表面对比与品牌色明度，保证所有摄影图片与色板完全不受反色破坏。

---

## 2. 中西文编辑部双字体张力规范

1. **2+1 字体配额**：
   - UI 与主标题无衬线（`Plus Jakarta Sans` + `Noto Sans SC`）：负责建筑感清晰度与利落结构；
   - 编辑部衬线（`Cormorant Garamond` + `Noto Serif SC`）：负责画册诗意、副标题与引语质感；
   - 等宽字体（`IBM Plex Mono` / `JetBrains Mono` + `tabular-nums`）：严格只用于焦段规格（`35 · 50 · 90mm`）、页码索引（`Plate 01`）、工单编号与表格数值列。
2. **关键禁止项：严禁强行倾斜中文（Fake CJK Italic）**：
   - 中文字体大多没有真斜体字形，浏览器合成斜体会导致笔画发虚、阶梯锯齿并削弱高定画廊感；
   - **正确做法**（参考 `hazel-chenmo-scroll-unblur-manifesto`）：中文主标题与引用保持干净正体（upright），仅在**英文/拉丁衬线副注与编目微标**（如 *Autumn Monograph*、*Curated Lookbooks*、*The Cast*）上施加纯粹人文斜体。

---

## 3. 六大低成本高回报的光学交互配方

以下配方零第三方动画库依赖，全部基于 GPU 合成属性（`transform`、`opacity`、`filter`、`clip-path`）或原生 Pointer Events：

### 配方 A · `clip-path` 前后对比滑块（RAW vs 精修）
```css
/* After 图层铺底，Before 图层按横向百分比裁切 */
.comparison-before {
  clip-path: inset(0 calc(100% - var(--compare-pos, 52%)) 0 0);
}
.comparison-divider {
  left: var(--compare-pos, 52%);
  transform: translateX(-50%);
}
```
- **交互**：外层容器绑定 `onPointerDown` + `setPointerCapture` 实时更新百分比（夹紧 `4% ~ 96%`），内嵌语义化 `<input type="range" aria-label="调整对比分割线" />` 兼顾屏幕阅读器与键盘方向键。

### 配方 B · 双机位悬停交叉显影（Dual-Angle Crossfade）
```tsx
// 仅在存在不同于封面的第二机位图像时渲染第二层
<div className="relative aspect-[3/4] overflow-hidden bg-muted">
  <SafeImage src={coverUrl} ... className="h-full w-full object-cover anim-lens-zoom" />
  {secondaryPlateUrl && (
    <SafeImage
      src={secondaryPlateUrl}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100 group-focus-within:opacity-100"
    />
  )}
</div>
```
- **优势**：零额外按钮、零封面文字污染，桌面悬停与键盘聚焦均可即时看见第二机位构图。

### 配方 C · 指针抓握横向底片轨道（Pointer-Capture Filmstrip）
- **核心逻辑**：
  1. `onPointerDown` 记录 `startX` 与初始 `scrollLeft`，设 `dragged = false`；
  2. `onPointerMove` 若水平位移 `Math.abs(dx) > 5px`，标记 `dragged = true`，调用 `setPointerCapture`，按 `el.scrollLeft = startScrollLeft - dx` 丝滑平移；
  3. 在子按钮 `onClick` 中判断若刚发生有效拖拽则 `e.preventDefault()`，防止松手误触发切图；所有内部 `<img>` 加 `draggable={false}` 防止系统拖拽幽灵图干扰。

### 配方 D · 中画幅取景框 L 形角标（Viewfinder Corner Ticks）
- 仅由 4 个 `12px–14px` 绝对定位 `pointer-events-none` 边角刻度组成，不包裹完整外框、不产生卡片厚重感，专门衬托主推展陈摄影画面或全屏正片舞台。

### 配方 E · SVG 矢量十字套准线（Registration Crosshair）
- 禁止使用普通文本字符 `+` 或 ASCII 符号充当套准线（不同字体基线偏移严重）；
- 统一用 `12×12` 内联 SVG（两条 1px 正交线段 + 可选中心 3px 细圆环），精确对齐章节分隔线交点。

### 配方 F · 保护粘滞吸顶的横向溢出容器（`overflow-x: clip`）
- 任何需要内部元素 `position: sticky` 的祖先容器（包括 `<body>` 与长页面容器），**严禁使用 `overflow-x: hidden`**（会隐式把 `overflow-y` 变为 `auto` 从而破坏吸顶链路），必须统一采用 `overflow-x: clip`（Visuna `index.css` 第 90 行已遵循此规范）。

---

## 4. 无障碍与降低动效兜底（`prefers-reduced-motion`）

- 所有交叉显影、视口去模糊揭示（`[data-reveal]`）与滑块位移必须提供 `@media (prefers-reduced-motion: reduce)` 降级规则：
  - 取消位移、缩放与模糊滤镜，只保留 `120ms` 内极轻透明度切换或直接静止渲染；
  - 交互型控件（如 RAW 对比滑块、底片拖拽条）在降级模式下仍保留完整点选与键盘调整功能。
