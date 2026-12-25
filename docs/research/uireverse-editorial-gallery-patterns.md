# UIReverse 摄影暗房、画廊展陈与编辑部排版模式

> 来源：`UIReverse` 设计点档案（`teepin-xianying` · `dermato-yingmu` · `hazel-chenmo` · `moremud-mudline` · `oven-yingjie` · `oven-chuyin` · `cult-folia` · `provence` · `lxl-nightbreeze`）
> 目标：提炼可直接转化为高定摄影网站质感的**空间构图、摄影微交互与纸张装帧节奏**。

---

## 1. 摄影暗房与影像对比模式

### P-G01 · 中画幅取景框 L 形角标与光圈导航（`teepin-xianying-aperture-hero-nav`）
- **原案机制**：放弃重边框与封闭卡片，仅在视口或主画幅四角放置 `14px × 14px`、1px 线宽的 L 形光学取景角标；配合精确 `right` 安全距避让文字与刻度环。
- **工程要点**：使用纯 CSS 伪元素或 `<span>` 绝对定位四组 `border-t + border-l` 等组合（`pointer-events-none`），在深色影像上用 `border-white/45`，浅色纸面上用 `border-foreground/30`。
- **Visuna 落点**：`ExploreView` 首屏右栏画幅舞台、`LookbookDetailView` 主正片预览框。强化“正在通过中画幅毛玻璃取景器观片”的仪式感。
- **反退化规则**：严禁把角标做成发光赛博霓虹线条，或让角标遮挡左下/右上摄影署名与操作按钮。

### P-G02 · RAW 原图 vs 精修定妆 `clip-path` 分割滑块（`dermato-yingmu-raw-grade-bento`）
- **原案机制**：在同一画框内叠加「Before（原图）」与「After（精修分级）」双图层，通过 CSS 自定义属性 `--split` 实时驱动 `clip-path: inset(0 calc(100% - var(--split, 50%)) 0 0)`，中间竖起 1px 精密分割线与圆形捏手。
- **工程要点**：
  - 使用 `onPointerDown` + `setPointerCapture` + `onPointerMove` 实现丝滑无卡顿拖拽（桌面鼠标 + 移动端触摸统一）；
  - 叠加透明 `<input type="range" min={5} max={95}>` 或完整 `role="slider"` 键盘支持（`ArrowLeft` / `ArrowRight` 每次步进 5%），保障无障碍合规；
  - 容器预设明确宽高比（如 `aspect-[3/4]` 或 `aspect-[4/5]`），避免布局抖动。
- **Visuna 落点**：`DeliveriesView` 中「出镜人像定妆质检记录」（对比用户上传生活原照 `raw_upload_url` 与灰底骨相定妆照 `refined_character_url`）。
- **反退化规则**：严禁只放两张 64px 并列静态小图敷衍了事；当两图 URL 相同时仍可展示原图对比提示或静默降级，不报错。

### P-G03 · 0.0 → 1.0 修图克制光谱尺（`teepin-xianying-retouch-ruler-matrix`）
- **原案机制**：将抽象参数转为消费者一眼秒懂的「修图真实度光谱尺（0.0 原片直出 → 0.5 肌理微修 → 1.0 杂志级光影重塑）」，拖动或点选刻度实时切换上方浮动读数 `DETAIL A` 与底片移交清单，下方配 `1 + 3` 纯发丝线价格/套系账本。
- **Visuna 借鉴点**：未来拓展到客户端「自定义精修强度」或「套餐服务等级对照」时，用**刻度尺 + 发丝线账本**代替传统 SaaS 三栏竖向 Pricing Cards。

### P-G04 · 四道暗房工序等轴测叠栈（`teepin-xianying-craft-layer-deck`）
- **原案机制**：1.15fr 左侧四层立体线框叠栈（天光实拍 → 手冲显影 → 肌理微修 → 纯棉装裱）联动 0.85fr 右侧 `2×2` 品控规格卡；默认首屏高亮第 01 层，避免右侧空置失衡。
- **Visuna 借鉴点**：适合放在关于工坊页或预约空态科普区，直观传达 Visuna「选主题 → 骨相定妆 → 三机位拍摄 → 光学证书交付」的四步实体暗房感。

---

## 2. 画廊作品网格与双机位浏览模式

### P-G05 · 0px 零盒框作品墙与纯正单行图注（`hazel-chenmo-borderless-era-works`）
- **原案机制**：图片外圈**零背景色块、零边框、零内边距、零图片角标**；图片正下方仅用极窄间距承接「左端粗体作品名 + 右端人文斜体分类」一行信息，悬停图片仅产生极克制的 `1.035×` 缓推镜头感。
- **Visuna 校准**：Visuna 的 `LookbookCard` 已有干净的 3:4 画框与下置图注，需继续严守“封面图内部不挂状态徽章、不压字”原则。

### P-G06 · 双机位悬停交叉显影 × 指针抓握底片滑道（`moremud-mudline-drag-lookbook`）
- **原案机制**：
  1. **双机位显影**：当画册有多张不同角度/景别内页时，卡片悬停/聚焦在 `350–500ms` 内交叉淡显第 2 机位画面（`opacity: 0 -> 1`），无需点进详情就能预览机位反差。
  2. **抓握滑道**：横向画幅列表直接支持鼠标按住抓握左右拖拽（`setPointerCapture` + `scrollLeft` 差值），并在拖拽阈值（如 `> 5px`）内抑制误触点击与浏览器原生图片拖影（`draggable={false}`）。
- **Visuna 落点**：
  - `LookbookCard`：自动检索 `resolveSeriesPlates(series)` 中首张不同于封面 URL 的正片作为悬停第二视角；
  - `LookbookDetailView`：当内页缩略条进入横向滚动模式（或作为接触印相底片条）时，支持指针按住抓握滑动与键盘切换。

### P-G07 · 非对称高宽错落杂志瀑布墙（`moremud-mudline-staggered-zine`）
- **原案机制**：打破等高正方形阵，左列采用 `上高 4:5.2 + 下宽 4:3.1`，右列整体下沉 `38px` 形成 `上宽 + 下高` 对角呼应，制造实体独立摄影杂志（Zine）的呼吸节奏。
- **Visuna 校准**：`ExploreView` 的精选画廊沙龙行已采用中列错落 `md:pt-10` 节奏；未来独立「灵感志 / 季度刊」专题页可进一步引入 4:5 与 4:3 混合比例。

---

## 3. 编辑部字体张力与纸张装帧隐喻

### P-G08 · 渐进对焦宣言 × 禁止中文假斜体（`hazel-chenmo-scroll-unblur-manifesto`）
- **原案机制**：核心宣言在进入视口时从光学虚焦（`blur(5.5px)`）顺滑对焦到清晰锐利（尊重 `prefers-reduced-motion`）；同时明确**中文禁止强行斜体**，只以纯正西文人文斜体（如 `Exhibition No. 01`、`Curated Lookbooks`、`The Cast`）承担排版节奏对比。
- **Visuna 落点**：检查并清理中文标题上的 `italic` 类名，把优雅斜体精确留给英文副标题与编目注脚；结合 `[data-reveal]` 强化「光学对焦显现」质感。

### P-G09 · SVG 矢量十字套准线 × 原棉米白极性反转账本（`oven-chuyin-ivory-bindery-ledger`）
- **原案机制**：用 SVG 绘制 1px 印刷套准十字线（crop/registration marks）分割章节或装帧账本，并在单色节奏中穿插高明度原棉纸白（`#f5f4f0` / `#f0ebe1`）与朱砂印泥焦点色，点击条目时其余行压低权重（如 `56%` 透明度）。
- **Visuna 落点**：在 `ExploreView` 章节分割区（`OPTICAL CRAFT LEDGER` 与 `ATELIER PHILOSOPHY` 边界）嵌入精密 SVG 光学十字套准标，使页面像刚印制拆封的美术馆摄影专著。

### P-G10 · 共父容器累计粘滞叠卡（`oven-yingjie-pass-ledger-stub`）
- **原案机制**：多个行元素置于**同一个高父容器**内，各自设置 `position: sticky; top: 44px` 与递增 `z-index`，外层使用 `overflow-x: clip`（绝不能用 `overflow-x: hidden`），滚动时后行顺滑物理盖过前行。
- **Visuna 备选**：可用于未来「服务承诺 / 三机位交付流程 / 季度专题展」长卷浏览，注意严控移动端粘滞区总高度占比 ≤15%。

### P-G11 · 全出血焦点海报 × 叠层切换坞（`lxl-nightbreeze-spotlight-deck`）& 色温切刊（`cult-folia-chromatic-exhibition`）
- **原案机制**：100vh 全出血摄影舞台搭配定向可阅读暗幕（保证白字对比度 ≥ 4.5:1），右下或侧边配精致紧凑的叠层切刊卡片与极细进度短条；`cult-folia` 则通过点击极小色点微调当前期刊画布色温。
- **Visuna 校准**：`ExploreView` 首屏右侧画框已有切换样册内页的缩略条，配合色板与 L 形取景角标后，视觉完成度与现代感进一步向杂志大片靠拢。
