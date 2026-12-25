# 外部设计研究库（UIReverse 灵感沉淀）

> 定位：`docs/research/` · 来源参考：`UIReverse` 策展库（25+ 风格站点 · 177 个逆向/发散设计点）
> 核心原则：**借模式、不借皮肤；重结构与光学交互物理，守 Visuna 摄影画廊边界。**

---

## 1. 为什么沉淀这份研究库

Visuna 是双端摄影工作室系统（客户端画廊展厅 Portal + 管理端暗房控制台 Admin）。本目录将 `UIReverse` 中经实际 DOM/CSS 验证、具备**艺术张力、物理触感与工程可落地性**的设计模式系统化沉淀下来，区分为：

1. **已采纳落地（Adopted）**：直接提升 Visuna 摄影质感与交互现代性的模式。
2. **高价值备选池（Deferred Candidates）**：暂未在本轮引入但契合未来迭代（如定价谱系、R&D 审校流、季度回顾特刊）的高质量模式。
3. **明确拒绝项（Rejected Anti-Patterns）**：与 Visuna 的 `Aperture` 单色展厅、无遮挡影像纪律或双端职责边界冲突的做法。

---

## 2. 研究专题索引

| 文档 | 覆盖范围 | 核心收获 |
| :--- | :--- | :--- |
| [`uireverse-editorial-gallery-patterns.md`](./uireverse-editorial-gallery-patterns.md) | 摄影暗房、画廊展陈、出版装帧与杂志流（9 组典型模式） | L 形取景角标、RAW/成片分割滑块、双机位悬停显影、指针抓握底片滑道、SVG 十字套准线 |
| [`uireverse-studio-workbench-patterns.md`](./uireverse-studio-workbench-patterns.md) | AI 创作台、配方透视、红线审校与实时令牌面板（6 组典型模式） | 实时画幅比例预览井、红笔批注一键采纳闭环、CMF 令牌联动与文本选区智能体标识 |
| [`uireverse-tokens-and-motion-craft.md`](./uireverse-tokens-and-motion-craft.md) | 高明度画廊色彩纪律、排版张力与光学微动效配方 | `L ≥ 98%` 画布亮度规则、禁止中文假斜体、6 类纯 CSS/指针交互工程配方 |

---

## 3. Visuna 页面映射与落地矩阵

| 设计点 / 模式 | 来源参考 | 适配 Visuna 模块 | 当前状态 | 约束与边界 |
| :--- | :--- | :--- | :--- | :--- |
| **双机位悬停交叉显影** | `moremud-mudline-drag-lookbook` | `LookbookCard`（样册网格） | **已落地** | 仅在拥有不同机位内页时交叉淡显第 2 机位；封面零文字遮挡、零角标贴纸 |
| **指针抓握横向底片滑道** | `moremud-mudline-drag-lookbook` | `LookbookDetailView`（内页缩略条） | **已落地** | 支持按住左右抓握滑动并防图片原生拖拽；保留点击切图与键盘方向选择 |
| **RAW 原图 / 定妆 `clip-path` 对比滑块** | `dermato-yingmu-raw-grade-bento` | `DeliveriesView`（定妆质检记录） | **已落地** | 替代并列小图，支持指针拖拽 + `range` 键盘微调（`ArrowLeft`/`Right`） |
| **中画幅取景 L 角标 & SVG 十字套准线** | `teepin-xianying-aperture-hero-nav` / `oven-chuyin-ivory-bindery-ledger` | `ExploreView` / `LookbookDetailView` | **已落地** | 仅作 1px 精密摄影边角刻度，禁止演变为重框盒或机械 `//` 代码前缀 |
| **禁止中文假斜体 × 西文人文斜体对比** | `hazel-chenmo-scroll-unblur-manifesto` | `ExploreView` 主视觉标题与副注 | **已落地** | 中文大标题保持正体利落字重；英文副注 `Cormorant Garamond` 保留自然人文斜体 |
| **0.0–1.0 修图克制光谱尺** | `teepin-xianying-retouch-ruler-matrix` | 预约定制台 / 套餐体系页 | 备选（P1） | 若引入定价与修图档位，优先用发丝线刻度尺而非传统三栏价格卡 |
| **四道暗房工序叠栈 + 点阵质检格** | `teepin-xianying-craft-layer-deck` | 品牌工艺介绍 / 新手引导 | 备选（P2） | 须与实际「接单→定妆→三机位→交付」一致，严禁堆砌虚构传感器数值 |
| **共父容器 `overflow-x: clip` 累计粘滞叠卡** | `oven-yingjie-pass-ledger-stub` | 季刊精选 / 套系权益账本 | 备选（P2） | 严禁被 `overflow-x: hidden` 打断吸顶；严格控制移动端粘滞占高 ≤15% |
| **红笔批注与一键采纳校核台** | `heron-banchi-pattern-audit` | 管理端 R&D 审校 / 工单返修 | 备选（P1） | 仅用于后台专业校核工作台，不将审核工具密度带入客户端 |
| **词条芯片 × 动态画幅预览井** | `illustrious-celestia-live-studio` | 预约台 Step 3 / R&D 试验场 | 备选（P1） | 必须与真实参数和 `aspectRatio` 联动，禁止退化为装饰性假芯片 |

---

## 4. 明确拒绝引入的视觉反模式（Anti-Patterns）

1. **禁止在摄影封面叠放胶囊徽章、锯齿贴纸或折扣角标**（如 `moremud` 钴蓝锯齿贴、`dermato` 浮层邮戳仅作概念借鉴，不贴入 Visuna 成片/样册封面）。
2. **禁止在中文衬线/无衬线文本上强行 `italic` 倾斜**，造成笔画锯齿与排版廉价感；斜体张力只留给拉丁文衬线副注与编号引注。
3. **禁止整屏劫持滚动或添加全站 `filter: invert()` 假暗房**，保持明室（棉纸白）与暗房（银盐黑）独立的语义色彩变量表。
4. **禁止在客户端展示后台工程词汇与幻觉评分**（如 `92/100 SCORE`、`SYNTHEX v4.8` 或伪造流水线延迟）。
