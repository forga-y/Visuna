/**
 * Visuna 商业摄影与主题预研全链路专业术语词典（供全局悬浮 HelpTooltip 与 docs 文档联动使用）
 */

export type StudioGlossaryKey =
  | 'rd_session_concept'
  | 'reference_donor_concept'
  | 'director_intent_note'
  | 'intake_metadata_config'
  | 'photography_taxonomy'
  | 'identity_stripping'
  | 'visual_dna_blueprint'
  | 'three_camera_coverage'
  | 'color_ratio_60_30_10'
  | 'skin_tone_anchor'
  | 'narrative_hierarchy'
  | 'primary_visual_anchor'
  | 'secondary_leading_line'
  | 'ambient_restraint_layer'
  | 'staging_and_subtraction'
  | 'spatial_layers_fg_mg_bg'
  | 'subject_pose_fulcrum'
  | 'background_subtraction'
  | 'optics_lighting_texture'
  | 'camera_height_framing'
  | 'focal_aperture_shutter'
  | 'clock_lighting_ratio'
  | 'color_temp_micro_texture'
  | 'stand_in_model_test'
  | 'shot_scale_depth'
  | 'color_cast_simulation'
  | 'optical_audit_verdict'
  | 'lookbook_candidate_pool'
  | 'four_slot_compiler'
  | 'negative_prompt_guard'
  | 'cover_source_strategy'
  | 'dual_track_series_package'
  | 'dual_track_core_asset'
  | 'llm_audit_trace'
  | 'contact_sheet_plates'
  | 'task_prompt_contract'
  | 'sandbox_testbed_spec'
  | 'model_registry_hub'
  | 'model_provider_gateway'
  | 'model_default_routing'
  | 'system_instruction_role'
  | 'schema_io_contract'
  | 'llm_temperature_sampling'
  | 'image_recipe_asset'
  | 'shooting_rule_blueprint'
  | 'replaceable_variables_spec';

export interface StudioGlossaryEntry {
  key: StudioGlossaryKey;
  title: string;
  subtitleEn: string;
  summary: string;
  bullets?: { label: string; detail: string }[];
  specHint?: string;
}

export const STUDIO_GLOSSARY: Record<StudioGlossaryKey, StudioGlossaryEntry> = {
  rd_session_concept: {
    key: 'rd_session_concept',
    title: '预研课题档案（R&D Session）',
    subtitleEn: 'Isolated Theme R&D Workspace',
    summary:
      '每一个「预研课题」相当于一个独立的摄影研发档案袋，完整保存该主题的参考原图、三层视觉方案、三机位提示词与模特试拍样张，可随时切换回溯而互不干扰。',
    bullets: [
      { label: '待解析 / 方案校准中', detail: '刚导入参考图或正在微调光色构图参数。' },
      { label: '试拍已验证', detail: '已完成签约模特换人试拍并通过光学审校。' },
      { label: '已上架 / 已入资产库', detail: '已转化为前台在售样册或存入内部资产库。' },
    ],
  },

  reference_donor_concept: {
    key: 'reference_donor_concept',
    title: '灵感参考图（光影与构图母本）',
    subtitleEn: 'Optical & Compositional Donor Image',
    summary:
      '参考图仅作为「光影、色彩、空间与穿搭廓形」的提取母本，并非直接复制原图。系统会从中提纯可复用的摄影技法，以便套用到不同模特与客户身上。',
    bullets: [
      { label: '精选示例', detail: '工坊内置的高代表性商业样片，便于快速体验完整预研链路。' },
      { label: '上传 / 粘贴链接', detail: '支持本地上传或 Ctrl+V 直接粘贴小红书、杂志灵感截图。' },
    ],
  },

  director_intent_note: {
    key: 'director_intent_note',
    title: '参考重点说明（导演采编批注）',
    subtitleEn: 'Director Extraction Brief (Optional)',
    summary:
      '以摄影总监视角给多模态大模型下达“抓大放小”的解析指令——告诉模型这张参考图里最值得保留的灵魂是什么，哪些偶然杂物必须丢弃。',
    bullets: [
      {
        label: '正向强调示例',
        detail: '“重点提取雨夜地面洋红/青蓝倒影与低角度拉长风衣廓形”',
      },
      {
        label: '负向排除示例',
        detail: '“忽略原图路人、电瓶车、清晰店铺文字与网红比心手势”',
      },
      {
        label: '留空默认行为',
        detail: '不填时系统将按所选「摄影分类」的标准光学规范自动全量提纯。',
      },
    ],
  },

  intake_metadata_config: {
    key: 'intake_metadata_config',
    title: '采编归属设置',
    subtitleEn: 'Taxonomy, Source Channel & Identity Guard',
    summary:
      '设定当前课题的业务归档标签（课题名、所属摄影流派、灵感采集渠道）以及是否自动剥离原图野生人物五官。点击右侧「修改」即可展开调整。',
  },

  photography_taxonomy: {
    key: 'photography_taxonomy',
    title: '全网商业摄影 4 大板块 · 15 核心分类',
    subtitleEn: 'Standard Studio Photography Taxonomy',
    summary:
      '涵盖「时尚与艺术大片、主流写真馆美学（新中式/韩系/港风/法式）、纪实外景与婚旅、商业品牌与职场」四大板块。选定分类会引导大模型匹配对应流派的经典焦段与布光比。',
  },

  identity_stripping: {
    key: 'identity_stripping',
    title: '主体五官解耦（剥离原图野生人物骨相）',
    subtitleEn: 'Identity Decoupling & Bone-Structure Lock',
    summary:
      '外部找来的参考图通常带有原博主或路人的长相与妆造。开启剥离后，系统只提纯“光影、构图、色彩与服饰结构”，严禁把原图人脸写进提示词，确保后续无缝换上签约模特或客户本人面孔且不侵犯肖像权。',
  },

  visual_dna_blueprint: {
    key: 'visual_dna_blueprint',
    title: '摄影视觉方案总览（结构化图片反推）',
    subtitleEn: '3-Layer 9-Dimension Visual DNA Schema',
    summary:
      '系统并非让模型自由“看图说话”，而是套用商业摄影总监预设的强类型 JSON 模板，按「一、主次叙事 → 二、场景动作与减法 → 三、机位光色与肌理」三层九维提纯可执行参数。',
    bullets: [
      {
        label: '微调实时联动',
        detail: '点击各模块「微调」修改任意文字或色值，三机位底层提示词将毫秒级自动重编译。',
      },
    ],
    specHint: '关联预设指令：模板管理 → 视觉方案三层九维提取指令',
  },

  three_camera_coverage: {
    key: 'three_camera_coverage',
    title: '三机位（同一场戏的远·中·近成套分镜）',
    subtitleEn: 'Three-Camera / Multi-Shot Coverage',
    summary:
      '源自影视导演与专业写真馆掌镜标准：锁死同一场戏的场景、光线光比与 60/30/10 色彩，分别架设三种不同焦段与景深的机位，把单张参考图裂变为一整本有翻阅节奏的样册正片。',
    bullets: [
      {
        label: '全景全身 (28–35mm)',
        detail: '较深景深，交代空间环境尺度、地面光影与全身穿搭廓形。',
      },
      {
        label: '中景半身 (50–85mm)',
        detail: 'f/1.4 浅景深虚化杂物，聚焦人物面部骨相、眼神与主次光比。',
      },
      {
        label: '微距特写 (90–100mm)',
        detail: '极浅景深贴近捕捉眼神光、皮肤微孔与真丝/亚麻织物经纬肌理。',
      },
    ],
    specHint: '关联预设指令：模板管理 → 三机位样册分镜推演指令',
  },

  color_ratio_60_30_10: {
    key: 'color_ratio_60_30_10',
    title: '色彩配比（60 / 30 / 10 黄金控色法则）',
    subtitleEn: '60/30/10 Color Proportion Rule',
    summary:
      '商业摄影与电影美术通用控色铁律：通过严格约束主色、辅色与高饱和跳色的画面占比，避免色彩打架或廉价浓艳感。',
    bullets: [
      { label: '主导色 60%', detail: '决定大面积环境背景与暗部冷暖基调。' },
      { label: '辅助色 30%', detail: '承载主体服装或核心建筑材质结构色。' },
      { label: '点缀色 10%', detail: '小面积高光跳色（如霓虹灯牌、夕阳金边），瞬间锁住视线。' },
    ],
  },

  skin_tone_anchor: {
    key: 'skin_tone_anchor',
    title: '肤色锚点（Skin Tone Anchor）',
    subtitleEn: 'Clean Facial Skin-Tone Protection',
    summary:
      '为什么在 60/30/10 之外单独设一个「肤色锚点」？在雨夜霓虹、冷青暗调或浓郁港风等强环境色场景下，若不单独锚定健康人像肤色明度，模特的脸极易被环境光染成病态灰绿、死白或蜡黄。',
  },

  narrative_hierarchy: {
    key: 'narrative_hierarchy',
    title: '一、画面主次与叙事瞬间',
    subtitleEn: 'Layer 1 · Visual Hierarchy & Decisive Moment',
    summary:
      '摄影的第一步不是调参数，而是决定“拍什么瞬间、让观众先看哪里”。明确视觉第一落点、视线引导线与退让背景，画面才会有故事张力而非呆板游客照。',
  },

  primary_visual_anchor: {
    key: 'primary_visual_anchor',
    title: '第一视觉焦点（Primary Anchor）',
    subtitleEn: 'Highest Contrast & Sharpness Lock',
    summary:
      '观众睁眼 0.5 秒内视线必须锁定的绝对主角区域（通常是受光侧颧骨高光、清亮眼神光或核心造型切面），全图最高锐度与最强光比必须集中于此。',
  },

  secondary_leading_line: {
    key: 'secondary_leading_line',
    title: '第二引导线条（Secondary Guide）',
    subtitleEn: 'Geometric Leading Lines',
    summary:
      '承接第一焦点、牵引观众目光在画面中自然游走的几何结构线——例如风衣门襟垂线、地面雨水反光带、楼梯扶手或竹帘斜影。',
  },

  ambient_restraint_layer: {
    key: 'ambient_restraint_layer',
    title: '第三环境衬底（Ambient Restraint）',
    subtitleEn: 'Receding Atmosphere & Context',
    summary:
      '交代故事发生地（如石库门砖墙、远处失焦霓虹、茶室竹影）但必须“主动退让”至暗部或焦外散景的衬底元素，绝不允许抢夺人物主体的视觉权重。',
  },

  staging_and_subtraction: {
    key: 'staging_and_subtraction',
    title: '二、拍摄场景、人物动作与背景减法',
    subtitleEn: 'Layer 2 · Spatial Staging, Pose & Subtraction',
    summary:
      '解决“人在空间里怎么站、杂乱背景怎么去”的现场美术与导演调度层：把平面的图拆解为前/中/远三层空间纵深，用自然重心支点替代僵硬摆拍，并用减法清理干扰物。',
    bullets: [
      { label: '空间层次', detail: '构建前景遮挡/反光、中景人物、远景纵深的立体空气感。' },
      { label: '动作支点', detail: '明确重心落在哪只脚、手部搭靠支点，消除 AI 悬空假动作。' },
      { label: '背景减法', detail: '规定留白比例与必须剔除的现代杂物（如垃圾桶、文字店招）。' },
    ],
  },

  spatial_layers_fg_mg_bg: {
    key: 'spatial_layers_fg_mg_bg',
    title: '空间层次（前 / 中 / 远景物理介质）',
    subtitleEn: 'Foreground · Midground · Background Depth',
    summary:
      '告别像贴在背景纸上的“扁平抠图感”：通过前景失焦水雾/门框遮挡、中景黄金位人物伫立、远景透视收敛，在二维照片里营造真实的三维空间纵深。',
  },

  subject_pose_fulcrum: {
    key: 'subject_pose_fulcrum',
    title: '动作支点（躯干朝向与重心调度）',
    subtitleEn: 'Body Weight & Pose Fulcrum',
    summary:
      '专业人像引导不喊“笑一笑”，而是给身体找支点：规定躯干侧转角度（如侧身 30° 显薄）、重心落脚点、手部轻拢衣领构成三角支点，姿态自然松弛且可跨模特复现。',
  },

  background_subtraction: {
    key: 'background_subtraction',
    title: '背景减法（Background Subtraction）',
    subtitleEn: 'Negative Space & Clutter Elimination',
    summary:
      '“绘画是做加法，摄影是做减法。”明确规定画面负空间留白占比（如 ≥55% 暗调留白），利用大光圈虚化抹除琐碎砖缝，并硬性剔除电瓶车、垃圾桶与清晰可读的广告文字。',
  },

  optics_lighting_texture: {
    key: 'optics_lighting_texture',
    title: '三、机位视角、光线方向与材质影调',
    subtitleEn: 'Layer 3 · Camera Optics, Clock Lighting & Micro-Texture',
    summary:
      '摄影师在影棚与外景直接执行的物理光学参数层：精确量化相机离地高度、镜头焦段光圈、时钟位布光方向与明暗光比，以及抗 AI 塑料感的皮肤与面料微观肌理。',
  },

  camera_height_framing: {
    key: 'camera_height_framing',
    title: '机位与景别（离地高度与俯仰角）',
    subtitleEn: 'Camera Elevation, Tilt & Framing',
    summary:
      '相机架多高直接决定人物气场与身材比例：例如离地 1.15m（胸腹位）微仰 8° 拍摄全身可自然拉长腿部与风衣纵向线条；而眼平高度（1.55m）平视最适合真诚克制的半身肖像。',
  },

  focal_aperture_shutter: {
    key: 'focal_aperture_shutter',
    title: '焦段与视角（焦距、光圈景深与口径蚀）',
    subtitleEn: 'Focal Length, Aperture Bokeh & Shutter',
    summary:
      '决定透视压缩感与焦外光斑形态的核心镜头参数。',
    bullets: [
      { label: '焦段 (如 50mm / 85mm)', detail: '焦距越长空间压缩感越强，越不易产生面部近大远小畸变。' },
      { label: '光圈 (如 f/1.4)', detail: '数字越小光圈越大，背景虚化越浅，点光源化为柔润光斑（口径蚀）。' },
      { label: '快门 (如 1/160s / 1/30s)', detail: '高速快门凝结发梢水珠，慢速快门制造王家卫式动态流光拖影。' },
    ],
  },

  clock_lighting_ratio: {
    key: 'clock_lighting_ratio',
    title: '光线与光比（时钟位布光法与明暗比）',
    subtitleEn: 'Clock-Face Lighting Position & Contrast Ratio',
    summary:
      '商业影棚标准布光语言：把被摄人物看作表盘中心，相机正对人物的位置永远是「6 点钟」，人物正后方是「12 点钟」。',
    bullets: [
      {
        label: '时钟方向示例',
        detail: '“右后方 4 点钟侧逆光”即灯光在人物右肩偏后方勾勒发丝金边；“左前方 10 点钟辅光”即从左前侧柔光补亮暗部。',
      },
      {
        label: '明暗光比 (如 4:1)',
        detail: '受光面与阴影面的亮度倍数比。2:1 清透柔和（韩系/电商）；4:1 立体戏剧感（伦勃朗肖像/复古大片）。',
      },
    ],
  },

  color_temp_micro_texture: {
    key: 'color_temp_micro_texture',
    title: '冷暖与肌理（色温对冲与微观质感）',
    subtitleEn: 'Kelvin Color Contrast & Anti-Plastic Micro-Texture',
    summary:
      '明确画面冷暖色温分离关系（如冷蓝暗部衬托 4600K 通透肤色），并强制要求保留重磅丝绸漫反射折痕、天然皮脂微光与真实毛孔，根治 AI 生图常见的“硅胶磨皮塑料感”。',
  },

  stand_in_model_test: {
    key: 'stand_in_model_test',
    title: '出镜模特（签约替身模特试拍定标）',
    subtitleEn: 'Stand-In Studio Model Stress Test',
    summary:
      '在专业写真馆正式向客群推出新样册前，摄影总监会先请不同骨相气质的签约模特（如清冷骨相林晓、温婉商用裴羽、棱角男模 Alex）进行替身试拍，检验这套光影方案换人后是否依然稳定出片、不挑脸型。',
  },

  shot_scale_depth: {
    key: 'shot_scale_depth',
    title: '机位景别切换（远·中·近三镜联动）',
    subtitleEn: 'Camera Position, Focal Length & Depth of Field',
    summary:
      '切换机位时，现场的光线光比、60/30/10 色彩与环境材质保持 100% 锁定，仅切换镜头焦段、构图景别与背景虚化（景深）程度。已通过审校的机位会亮起绿色对勾。',
    bullets: [
      { label: '全景全身 35mm', detail: '广角纳景，重点检验人物全身比例与大环境融合度。' },
      { label: '中景半身 85mm', detail: '黄金人像，重点检验面部光比立体感与眼神刻画。' },
      { label: '微距特写 90mm', detail: '极浅景深，重点检验皮肤微孔与服装面料微观真实度。' },
    ],
  },

  color_cast_simulation: {
    key: 'color_cast_simulation',
    title: '环境光色映射模拟（光色映射开 / 原片直出）',
    subtitleEn: '60/30/10 Optical Cast Viewfinder Preview',
    summary:
      '取景器辅助检视开关：开启后将当前主题提取的「主导色 + 点缀色」以光学柔光模式叠加在预览画面上，帮助导演直观预判该冷暖色调投射在当前模特肤色上的融合效果。',
  },

  optical_audit_verdict: {
    key: 'optical_audit_verdict',
    title: '审片结论与光学一致性核验',
    subtitleEn: 'Automated Optical & Hierarchy Review',
    summary:
      '每次点击试拍时，系统自动调用「试拍光学一致性审校指令」检查三件事：① 背景是否喧宾夺主抢了人物焦点；② 焦段与景别是否物理自洽（杜绝特写镜出现全身广角词）；③ 原图野生人脸是否已彻底剥离干净。',
    specHint: '关联预设指令：模板管理 → 试拍光学一致性审校指令',
  },

  lookbook_candidate_pool: {
    key: 'lookbook_candidate_pool',
    title: '入册候选样张（勾选即入样册正片）',
    subtitleEn: 'Verified Trial Rack → Lookbook Plates',
    summary:
      '所有试拍记录都会暂存在此候选池中。右侧勾选框选中的样张，将在下一步「归档与上架」封装样册时，自动编排为该主题样册的内页正片（Contact Sheet Plates）展示给客户。',
  },

  four_slot_compiler: {
    key: 'four_slot_compiler',
    title: '底层提示词与四槽位解耦编译器',
    subtitleEn: 'Four-Slot Prompt Compiler & Anti-Slop Guardrail',
    summary:
      '为什么换模特或换机位不会把光影搞乱？因为底层提示词被严格拆成四个互不污染的独立槽位拼装，并实时扫描剥离“高级感、绝美、8k”等无效空泛词。',
    bullets: [
      { label: 'Slot A · 模特骨相槽', detail: '仅存放当前签约模特或客户的固定五官体态锚点。' },
      { label: 'Slot B · 机位调度槽', detail: '随全景/半身/特写自动切换焦段、构图与动作支点。' },
      { label: 'Slot C · 主题光色槽', detail: '死死锁住第 2 步校准的场景、时钟位光比与色彩配比。' },
      { label: 'Slot D · 纯净护栏槽', detail: '全局注入真实毛孔、织物肌理与反塑料感物理约束。' },
    ],
  },

  negative_prompt_guard: {
    key: 'negative_prompt_guard',
    title: 'Negative Prompt（负向干扰抑制词）',
    subtitleEn: 'Negative Optical & Anatomy Guardrails',
    summary:
      '明确告诉生图模型“绝对不允许出现什么”——如原图野生博主脸特征、多余手指肢体畸变、廉价赛博紫绿滤镜、过度磨皮蜡像感、可读水印路牌等。',
  },

  cover_source_strategy: {
    key: 'cover_source_strategy',
    title: '样册封面图来源选择策略',
    subtitleEn: 'Commercial Copyright & Brand Consistency',
    summary:
      '强烈推荐使用「签约模特试拍首图」作为上架样册封面：① 彻底规避外部社交媒体参考原图的肖像与版权风险；② 确保客户在展厅看到的封面模特与工坊可选签约模特保持高度一致。',
  },

  dual_track_series_package: {
    key: 'dual_track_series_package',
    title: '路径一：封装为商业拍摄样册',
    subtitleEn: 'Package as Client-Facing Lookbook Series',
    summary:
      '将当前预研成果打包成一本完整的「主题样册」（含封面、三层光色规格书、三机位分镜脚本及已勾选的内页正片）。',
    bullets: [
      { label: '存为草稿', detail: '进入「样册管理」内部草稿箱，方便继续补充内页正片，客户前台暂不可见。' },
      { label: '正式上架样册', detail: '立即发布至客户端「样册展厅」与「预约拍摄」，客户可直接选册下单。' },
    ],
  },

  dual_track_core_asset: {
    key: 'dual_track_core_asset',
    title: '路径二：仅沉淀至核心资产库',
    subtitleEn: 'Archive to Internal Assets & Prompt Recipes',
    summary:
      '适用于“光影技法很有价值、但暂不打算单独开设客户样册”的实验课题：将参考底片与反推参数存入「核心资产」，并将四槽位提示词配方同步沉淀到「模板管理 → 成片提示词配方」供日后调取复用。',
  },

  llm_audit_trace: {
    key: 'llm_audit_trace',
    title: '大模型调用记录与废词净化审计',
    subtitleEn: 'Full Multimodal Payload & Sanitizer Trace',
    summary:
      '完整记录每一次视觉 DNA 提取、三机位推演与试拍审校的底层 System 指令、输入原图摘要、结构化 JSON 返回值、Token 耗时以及被自动剥离的空泛形容词数量，方便研发复盘调优。',
  },

  contact_sheet_plates: {
    key: 'contact_sheet_plates',
    title: '样册正片编排（Contact Sheet / Plates）',
    subtitleEn: 'Editorial Lookbook Plates & Sequencing',
    summary:
      '对齐专业写真馆标准：一本主题样册不仅包含单张封面（Cover），更由全景立身、半身肖像、情绪特写与动态抓拍等多张「套系内页正片（Plates）」共同构成完整的客户交付画册。',
  },

  task_prompt_contract: {
    key: 'task_prompt_contract',
    title: '提示词模板（系统指令 + 输入/输出契约 + 模型参数）',
    subtitleEn: 'Structured Prompt Template',
    summary:
      '针对单一推理任务定义的结构化提示词模板。一份完整模板同时内聚「系统角色与规则指令 + 输入数据结构 + 强制输出 JSON 格式契约 + 默认模型采样参数」，保存后对应工序立即生效。',
    bullets: [
      { label: '静态规格定义', detail: '在模板管理页一页式对照编写系统指令、输入/输出 JSON 槽位与绑定逻辑模型。' },
      { label: '沙盒测试跳转', detail: '点击右上角「沙盒测试」即可携带当前模板草稿跳转至独立的「试验场」验证效果。' },
    ],
  },

  sandbox_testbed_spec: {
    key: 'sandbox_testbed_spec',
    title: '试验场（独立于业务的通用多模态调试环境）',
    subtitleEn: 'Domain-Agnostic Multimodal Testbed',
    summary:
      '严格遵循与具体业务单据解耦的设计原则：不包含任何业务工序流转概念，直接联动「模型管理」中启用的视觉多模态模型与文本推理模型，实时检验输入样本、系统指令、调用接口入参与结构化返回报文。',
  },

  model_registry_hub: {
    key: 'model_registry_hub',
    title: '逻辑模型规格库（与供应商解耦的模型本体）',
    subtitleEn: 'Vendor-Agnostic Logical Model Specification',
    summary:
      '将「模型本身的能力规格」与「谁提供算力接口」彻底解耦：模型规格库只定义模型的研发源厂（如 Google DeepMind、Black Forest Labs、Stability AI）、模态分类（视觉 / 文本 / 生图 / 向量）、上下文窗口与推荐采样参数；同一款逻辑模型可同时挂载官方直连、云厂商托管与多家第三方算力供应商。',
  },

  model_provider_gateway: {
    key: 'model_provider_gateway',
    title: '独立模型提供商与多通道挂载（1P 官方 / 云托管 / 3P 聚合）',
    subtitleEn: 'Independent Providers & Multi-Channel Endpoint Mapping',
    summary:
      '提供商是独立于模型之外的算力与网关基础设施（如 Google 官方直连、Vertex AI 云托管、OpenRouter 多模型聚合网关、FAL.ai 视觉算力云、企业私有化集群）。通过多对多（N:M）通道挂载表，为每条通道独立配置上游模型标识（Upstream Slug）、优先级（P1 首选 / P2 热备 / P3 溢出）与限流策略，且凭证全部由服务端环境变量安全托管。',
  },

  model_default_routing: {
    key: 'model_default_routing',
    title: '全局默认模型路由与跨供应商容灾切换',
    subtitleEn: 'Default Modality Routing & Multi-Provider Failover',
    summary:
      '上层业务模板与生图配方仅绑定「逻辑模型」，无需关心底层具体走哪家供应商；运行时网关按通道优先级（或官方直连优先策略）自动调度，当首选提供商限流或降级时自动无缝切往备选第三方提供商。',
  },

  system_instruction_role: {
    key: 'system_instruction_role',
    title: '预设指令正文（System Instruction）',
    subtitleEn: 'Role Persona, Analysis Sequence & Guardrails',
    summary:
      '传递给多模态大模型的系统级指令：明确规定模型扮演的专业身份、分析输入样本的先后逻辑顺序，以及输出质量约束。',
  },

  schema_io_contract: {
    key: 'schema_io_contract',
    title: '输入与输出格式契约（Input / Output JSON Schema）',
    subtitleEn: 'Typed Payload & Structured Response Contract',
    summary:
      '与上方指令正文配套组成同一个任务模板：左侧声明传入模型的输入变量结构，右侧锁死模型必须按表填空的 JSON 输出字段，杜绝返回无法解析的散乱自由文本。',
  },

  llm_temperature_sampling: {
    key: 'llm_temperature_sampling',
    title: '采样温度（Temperature）与核采样（Top P）',
    subtitleEn: 'Determinism vs. Creative Divergence',
    summary:
      '控制大模型遵循格式契约的严谨度与发散空间：',
    bullets: [
      { label: '低温 (0.20–0.40)', detail: '适合结构化图片反推、光学审校与特征提取，字段命中稳定不跑偏。' },
      { label: '中高温 (0.60–0.80)', detail: '适合多方向创意企划与发散推演，提供更丰富的方案变化。' },
    ],
  },

  image_recipe_asset: {
    key: 'image_recipe_asset',
    title: '生图提示词配方（Image Generation Recipes）',
    subtitleEn: 'Versioned Positive & Negative Image Prompts',
    summary:
      '与「提示词模板（供视觉/文本大模型做解析推演用）」区分，此处沉淀直接投喂给图像生成模型（Midjourney / Flux / Imagen 3）的正/负向生图词配方，支持多版本留痕与一键回滚。',
  },

  shooting_rule_blueprint: {
    key: 'shooting_rule_blueprint',
    title: '拍摄规则母版与禁词护栏（Studio Blueprints & Anti-Slop）',
    subtitleEn: 'Reusable Optical Rules & Global Banned Buzzwords',
    summary:
      '沉淀跨样册复用的流派布光基准法则、预约阶段开放给客户切换的动态定制变量，以及全站双端强制剥离的无效空泛形容词黑名单。',
  },

  replaceable_variables_spec: {
    key: 'replaceable_variables_spec',
    title: '可替换定制变量（Replaceable Variables）',
    subtitleEn: 'Controlled Client Customization Slots',
    summary:
      '在不破坏样册核心光比与构图的前提下，开放给预约客户或摄影师按需切换的受控选项（例如：细雨/浓雾天气、5500K 柔光/4200K 夕阳斜光），选中值将自动注入编译阶段。',
  },
};
