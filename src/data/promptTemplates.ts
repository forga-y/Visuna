import { PromptTemplate } from '../types';

export const INITIAL_PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    id: 'tmpl_rd_dna_extractor',
    template_key: 'rd-visual-dna-extractor',
    name: 'Visual DNA Extractor',
    name_zh: '视觉方案三层九维提取模板',
    module_scope: 'rd_pipeline',
    input_modality: 'vision_and_text',
    api_endpoint: 'POST /api/rd/extract-dna',
    invocation_point: '主题预研 · 步骤 1 多模态参考图解析',
    description:
      '接收真实参考底片（Base64/本地图）与导演批注，按预设摄影契约反推为「主次叙事、场景减法、光学色彩」三层 JSON 参数，并剥离原图野生人物长相。',
    system_instructions: `你是拥有 15 年商业时装大刊掌镜经验的摄影总监与光学视觉架构师。
你的核心职责是将外部参考图解构为可复用的「三层九维视觉 DNA」与「三机位商业分镜提示词」。
严格遵循摄影分析先后次序：
1. 先明确画面主次与叙事瞬间（具体物理动作停顿、第一视觉锚点、第二几何引导线、第三环境退让）；
2. 再落实拍摄场景（前中后景物理介质）、人物动作（躯干角度、重心、手部支点、视线）与背景控制减法（虚化量、负空间占比、剔除杂物）；
3. 最后精确量化机位高度与景别、镜头焦段透视与光圈快门、光线时钟位方向与光比（如 3.5:1）、60/30/10 主辅点缀 Hex 色彩关系及表面物理肌理。
【反空泛铁律】：严禁出现“高级感、电影感、氛围感、大片感、绝美、cinematic、luxury、masterpiece、8k”等空泛无效形容词！所有描述必须是摄影师在影棚或外景可直接执行的物理与光学语言。
【主体解耦铁律】：必须剥离参考原图中人物的具体五官骨相与网红摆拍手势，在生成的三机位分镜提示词中统一绑定工坊选定的签约试拍模特。`,
    input_schema: JSON.stringify(
      {
        referenceImage: 'image/jpeg | image/png (Multimodal inlineData)',
        category: 'string (15 标准商业摄影流派之一)',
        platformTag: 'string (灵感来源渠道)',
        directorNote: 'string (导演采编重点批注，可选)',
        stripOriginalIdentity: true,
        standInModelProfile: 'string (签约试拍模特骨相锚点)',
      },
      null,
      2
    ),
    output_schema: JSON.stringify(
      {
        suggested_title: 'string',
        suggested_subtitle: 'string',
        visual_dna: {
          narrative_hierarchy: {
            theme_narrative: 'string',
            primary_anchor: 'string',
            secondary_guide: 'string',
            ambient_restraint: 'string',
          },
          staging_subtraction: {
            scene_layers: 'string',
            subject_action: 'string',
            background_control: 'string',
          },
          optics_light_color: {
            camera_framing: 'string',
            lens_perspective: 'string',
            lighting_direction: 'string',
            color_relationship: 'object (60/30/10 Hex & Skin Anchor)',
          },
          identity_stripping_note: 'string',
        },
        slot_guardrails: 'string',
        negative_prompt: 'string',
        derived_shots: [
          {
            shot_type: 'full | half | macro',
            compiled_prompt_en: 'string',
          },
        ],
      },
      null,
      2
    ),
    model_config: {
      model: 'gemini-3.8-flash',
      temperature: 0.35,
      topP: 0.9,
    },
    version: '2.1.0',
    status: 'active',
    test_cases: [
      {
        title: '样本 1 · 雨夜石库门原图反推',
        sample_image_url: '/assets/images/visuna_series_cyber_oriental_1792301459995.jpg',
        sample_image_label: '雨夜石库门 · 冷暖积水倒影原片',
        input:
          '摄影分类：概念与先锋时尚；导演批注：重点提取积水镜面洋红/青蓝倒影与哑光黑缎剪裁，剥离原图模特面部特征与摆拍手势，绑定签约模特林晓。',
        expected_output_hint:
          '从实拍原图中提取主次焦点、积水引导线、60/30/10 色彩 Hex 及全景/半身/特写三机位分镜',
      },
      {
        title: '样本 2 · 低阳沙脊高定原图反推',
        sample_image_url: '/assets/images/visuna_series_desert_solitude_1792301462067.jpg',
        sample_image_label: '低阳沙脊 · 刀锋阴影与亚麻原片',
        input:
          '摄影分类：高定时装与杂志大片；导演批注：提取日落前 15 分钟低角度硬光切割出的沙脊明暗交界线与亚麻受风弧度，保留 65% 纯净负空间。',
        expected_output_hint:
          '准确输出 9 点钟低阳硬光 5:1 光比、暖金沙色 Hex 配比与 100mm 长焦压缩参数',
      },
      {
        title: '样本 3 · 慢门雨幕街拍原图反推',
        sample_image_url: '/assets/images/visuna_series_tokyo_blur_1792301462079.jpg',
        sample_image_label: '慢门雨幕 · 1/30s 追随街景原片',
        input:
          '摄影分类：都市纪实与人文街拍；导演批注：借鉴透明雨伞前景介质与 1/30s 慢门横向车流拉丝，主体眼部保持清晰合焦。',
        expected_output_hint:
          '提取前景透明伞水痕、35mm 1/30s 动静分离摇拍参数与冷绿/朱红撞色配比',
      },
    ],
    updated_at: '2026-10-25',
  },
  {
    id: 'tmpl_rd_shot_deriver',
    template_key: 'rd-multi-shot-deriver',
    name: 'Multi-Shot Lookbook Deriver',
    name_zh: '三机位样册分镜推演模板',
    module_scope: 'rd_pipeline',
    input_modality: 'structured_text',
    api_endpoint: 'POST /api/rd/derive-shots',
    invocation_point: '主题预研 · 步骤 2 基于已提取 DNA 裂变三机位',
    description:
      '上游已完成看图反推后，本任务接收校准后的「视觉 DNA JSON 参数 + 签约模特骨相」，纯逻辑裂变出全景全身、中景半身、微距特写三页分镜。',
    system_instructions: `你是商业摄影套系分镜导演。根据摄影总监校准后的「三层九维视觉 DNA」与「出镜签约模特骨相」，推演套系化的三机位商业分镜：
1. full 全景全身（28–35mm 广角纳景，较深景深交代环境尺度与全身廓形）；
2. half 中景半身（50–85mm 黄金人像焦段，f/1.4 浅景深聚焦面部骨相与主辅光比）；
3. macro 微距特写（90–100mm 微距镜头，极浅景深捕捉眼神光、毛孔与织物经纬肌理）。
确保三张分镜共享 100% 一致的光线时钟方向、明暗光比、60/30/10 色彩配比与空间物理材质，同时在景别与肢体支点上拉开翻阅节奏。
严禁使用“高级感、电影感、氛围感、大片感、cinematic、luxury、8k”等空泛形容词。`,
    input_schema: JSON.stringify(
      {
        stand_in_model: 'string (签约模特骨相与体态描述)',
        calibrated_visual_dna: 'object (步骤 1 产出的三层九维视觉方案 JSON)',
        guardrails: 'string (光学纯净护栏)',
      },
      null,
      2
    ),
    output_schema: JSON.stringify(
      {
        derived_shots: [
          {
            shot_type: 'full | half | macro',
            shot_code: 'string',
            title: 'string',
            framing_and_angle: 'string',
            lens_and_aperture: 'string',
            subject_pose_direction: 'string',
            background_control_note: 'string',
            compiled_prompt_zh: 'string',
            compiled_prompt_en: 'string',
          },
        ],
      },
      null,
      2
    ),
    model_config: {
      model: 'gemini-3.8-flash',
      temperature: 0.35,
      topP: 0.9,
    },
    version: '1.4.0',
    status: 'active',
    test_cases: [
      {
        title: '林晓三机位光色锁定推演',
        input:
          '出镜模特：林晓（利落微折角东方清冷脸，及颌黑茶短发）；已校准视觉 DNA：右后 4 点钟洋红侧逆光 + 左前 10 点钟青蓝漫射辅光（光比 4:1），主导色 #0B0F19 / 点缀色 #E03B74，潮湿石库门青砖窄巷。',
        expected_output_hint: '输出 35mm 全身、85mm 半身、90mm 微距三组物理参数自洽的中英文提示词',
      },
    ],
    updated_at: '2026-10-25',
  },
  {
    id: 'tmpl_rd_trial_verifier',
    template_key: 'rd-trial-optical-verifier',
    name: 'Trial Shoot Optical Verifier',
    name_zh: '试拍光学一致性审校模板',
    module_scope: 'rd_pipeline',
    input_modality: 'structured_text',
    api_endpoint: 'POST /api/rd/trial-shoot',
    invocation_point: '主题预研 · 步骤 3 试拍参数与光学自洽审校',
    description:
      '对提交试拍的分镜编译提示词执行主次锚点、焦段景别物理自洽性与模特骨相纯净度核验，出具审片结论与曝光摘要。',
    system_instructions: `你是商业摄影工坊审片总监。对当前提交的试拍分镜提示词进行光学与构图审校：
1. 核验是否明确区分了主次视觉锚点，未出现喧宾夺主的背景干扰；
2. 核验机位景别、镜头焦段透视与光线方向光比是否物理自洽（例如微距特写绝不允许混入全身广角透视词）；
3. 确认已彻底剥离外部野生博主特征，准确锚定工坊签约模特骨相。
返回精炼专业的中文审片批注与曝光参数摘要，严禁空泛赞美词。`,
    input_schema: JSON.stringify(
      {
        shotType: 'full | half | macro',
        standInModelName: 'string',
        compiledPromptEn: 'string',
        negativePrompt: 'string',
        lightingDirection: 'string',
      },
      null,
      2
    ),
    output_schema: JSON.stringify(
      {
        hierarchy_check_passed: 'boolean',
        optical_review_note: 'string',
        refined_camera_summary: 'string',
      },
      null,
      2
    ),
    model_config: {
      model: 'gemini-3.8-flash',
      temperature: 0.3,
      topP: 0.9,
    },
    version: '1.2.0',
    status: 'active',
    test_cases: [
      {
        title: '85mm 中景半身光学自洽核验',
        input:
          '机位：half（中景半身）；出镜模特：林晓；Compiled Prompt：Waist-up medium portrait of studio model Lin Xiao, 85mm f/1.4 portrait lens, 3.5:1 rim lighting, 55% clean negative space.',
        expected_output_hint:
          '核验通过，返回 85mm f/1.4 · 1/160s · 光比 3.5:1 曝光摘要与主次审片结论',
      },
    ],
    updated_at: '2026-10-25',
  },
  {
    id: 'tmpl_char_normalizer',
    template_key: 'character-normalizer',
    name: 'Character Normalizer',
    name_zh: '客户来图定妆特征清洗模板',
    module_scope: 'order_character',
    input_modality: 'vision_and_text',
    api_endpoint: 'POST /api/ai/template-run',
    invocation_point: '工单中心 · 客户上传人像图灰底清洗与骨相锁定',
    description:
      '接收客户上传的人像照片与定妆备注，剥离杂乱生活背景并提纯为跨光影稳定的固定五官骨相锚点词。',
    system_instructions: `你是影棚角色定妆与骨相特征标准化引擎。
1. 观察输入的人像参考图与补充描述，严格区分「可复现的客观骨相特征（脸型折角、眼型、鼻梁、发质发色、原生肤质特征如雀斑/泪痣）」与「偶然环境干扰（居家杂物背景、手机广角畸变、美颜磨皮滤镜）」。
2. 剔除所有临时环境杂光干扰，提炼出在 Midjourney 与 Flux 中跨场景依然能锁死同一张面孔的英文骨相 Token 短语（promptIdentityTokens），并给出最适配该骨相的影棚主光角度建议。`,
    input_schema: JSON.stringify(
      {
        portraitImage: 'image/jpeg | image/png (客户上传人像原图)',
        rawInput: 'string (客户定妆备注与预约套系)',
      },
      null,
      2
    ),
    output_schema: JSON.stringify(
      {
        normalizedName: 'string',
        confidenceScore: 'number (0-1)',
        verifiedTraits: ['string'],
        promptIdentityTokens: 'string (English identity anchor tokens)',
        recommendedLighting: 'string',
      },
      null,
      2
    ),
    model_config: {
      model: 'gemini-3.8-flash',
      temperature: 0.3,
      topP: 0.9,
    },
    version: '1.0.4',
    status: 'active',
    test_cases: [
      {
        title: '样本 1 · 女性清冷骨相来图清洗',
        sample_image_url: '/assets/images/visuna_character_lin_xiao_1792301462960.jpg',
        sample_image_label: '客户人像样图 · 东方清冷短发',
        input: '客户申请预约「雨夜石库门」系列，希望保留眼下细小泪痣与及颌短发轮廓，去除原图环境色偏。',
        expected_output_hint: '提取下颌折角、内双凤眼与泪痣英文骨相锚点词，推荐 45° 柔光箱侧主光',
      },
      {
        title: '样本 2 · 棱角男模骨相来图清洗',
        sample_image_url: '/assets/images/visuna_character_alex_chen_1792301462785.jpg',
        sample_image_label: '客户人像样图 · 棱角轮廓男装',
        input: '客户预约「高定商业肖像」，需锁定立体眉弓与利落下颌线特征。',
        expected_output_hint: '输出高辨识度男性眉弓鼻梁锚点 Token 与硬朗伦勃朗布光建议',
      },
    ],
    updated_at: '2026-03-12',
  },
  {
    id: 'tmpl_char_designer',
    template_key: 'character-designer',
    name: 'Character Designer',
    name_zh: '签约虚拟模特骨相建档模板',
    module_scope: 'order_character',
    input_modality: 'structured_text',
    api_endpoint: 'POST /api/ai/template-run',
    invocation_point: '核心资产 · 从零企划新建签约虚拟模特档案',
    description:
      '根据文字概念企划描述，生成具备真实时装超模头身比与多机位一致性的结构化签约模特档案。',
    system_instructions: `你是商业摄影工坊签约虚拟模特建档架构师。
根据输入的模特气质企划、性别与目标摄影风格，构建具备高度真实感与多机位一致性的结构化骨相档案：
1. 明确骨相原型（archetype）、颌面轮廓（faceShape）、标志性发型（hairStyle）、原生肤色明度（skinTone）与眼神张力（signatureGaze）；
2. 规划 4 组适配服装色彩（stylingPalette）与 4 个主打流派标签（compatibilityTags）；
3. 提炼在全景、半身、微距三机位切换时绝对不可漂移的物理辨识度特征（observedTraits），保持真实商业模特比例，严禁二次元或网红整容脸套路。`,
    input_schema: JSON.stringify(
      {
        concept: 'string',
        referenceNotes: 'string',
        gender: 'female | male | neutral',
        targetAesthetic: 'string',
      },
      null,
      2
    ),
    output_schema: JSON.stringify(
      {
        archetype: 'string',
        faceShape: 'string',
        hairStyle: 'string',
        skinTone: 'string',
        signatureGaze: 'string',
        stylingPalette: ['string'],
        compatibilityTags: ['string'],
        observedTraits: ['string'],
      },
      null,
      2
    ),
    model_config: {
      model: 'gemini-3.8-flash',
      temperature: 0.6,
      topP: 0.95,
    },
    version: '1.2.0',
    status: 'active',
    test_cases: [
      {
        title: '冷艳东方骨相超模建档测试',
        input: '设计一位具有先锋气质的中国女性超模，内双凤眼，利落短发，适合高定秀场与都市夜拍',
        expected_output_hint:
          '输出含利落微折角骨相、内双凤眼、及颌黑茶色短发与四项多角度不变特征的 JSON 档案',
      },
    ],
    updated_at: '2026-03-15',
  },
  {
    id: 'tmpl_reference_analyzer',
    template_key: 'visual-reference-analyzer',
    name: 'Visual Reference Analyzer',
    name_zh: '单张灵感底片快速反推模板',
    module_scope: 'studio_synthesis',
    input_modality: 'vision_and_text',
    api_endpoint: 'POST /api/ai/template-run',
    invocation_point: '核心资产 / 影像库 · 单张底片轻量级反向解析',
    description:
      '接收单张图库底片图像，快速反推其影调分级、布光光比、镜头参数、材质表现及一句可迁移摄影铁律。',
    system_instructions: `你是资深摄影指导（DP）与数字暗房调色师。
观察输入的参考底片图像与补充说明，执行轻量级光学反推，精准输出以下 5 项 JSON 字段：
1. colorGrading：暗部、中间调与高光的冷暖偏移及胶片颗粒曲线；
2. lightingType：主光、辅光、轮廓光的时钟方向与明暗光比；
3. cameraSetup：等效焦段、光圈景深与快门凝结方式；
4. materials：服装面料反光特性与空间介质肌理；
5. transferableRule：浓缩为一句可直接指导影棚复刻的「可迁移摄影铁律」。`,
    input_schema: JSON.stringify(
      {
        referenceImage: 'image/jpeg | image/png (Multimodal inlineData)',
        imageDescription: 'string (可选补充说明)',
      },
      null,
      2
    ),
    output_schema: JSON.stringify(
      {
        colorGrading: 'string',
        lightingType: 'string',
        cameraSetup: 'string',
        materials: 'string',
        transferableRule: 'string',
      },
      null,
      2
    ),
    model_config: {
      model: 'gemini-3.8-flash',
      temperature: 0.4,
      topP: 0.9,
    },
    version: '1.0.8',
    status: 'active',
    test_cases: [
      {
        title: '样本 1 · 建筑窗格成衣型录反推',
        sample_image_url: '/assets/images/visuna_ecom_model_1792313522684.jpg',
        sample_image_label: '高调漫射窗光 · 成衣型录底片',
        input: '分析该成衣电商底片的漫射窗光光比、背景留白控制与面料质感还原方式。',
        expected_output_hint: '输出 2.5:1 窗光柔比、85mm 浅景深与粗纺原麻漫反射肌理铁律',
      },
    ],
    updated_at: '2026-03-11',
  },
  {
    id: 'tmpl_prompt_generator',
    template_key: 'photography-prompt-generator',
    name: 'Photography Prompt Generator',
    name_zh: '多引擎成片提示词转译模板',
    module_scope: 'studio_synthesis',
    input_modality: 'structured_text',
    api_endpoint: 'POST /api/ai/template-run',
    invocation_point: '定制工作台 · 角色骨相 + 样册规格 + 目标引擎转译',
    description:
      '融合角色骨相锚点、样册视觉规则、客户定制变量与目标引擎语法（Midjourney / Flux / SD3.5），合成终版执行提示词。',
    system_instructions: `你是商业摄影提示词多引擎转译编译器。
将「角色固定骨相锚点、样册光色规则、客户定制变量、目标生图模型语法」无损合成为终版商业摄影提示词：
1. 目标引擎语法适配：
   - Midjourney v6.1：使用自然光学短语，明确机身与定焦镜头（如 Hasselblad / Leica 85mm f/1.4），末尾附带画幅与原生质感后缀（--ar 3:4 --style raw --v 6.1）；
   - Flux 1.1 Pro / Imagen 3：采用层次严密的自然语言长句，重点刻画光线在皮肤微孔与织物经纬上的物理漫反射行为。
2. 冲突裁决优先级：角色五官骨相一致性 > 样册主光与色温比 > 客户附加修饰语。
3. 严格按输出 JSON 槽位返回中英文结果与布光构图拆解说明。`,
    input_schema: JSON.stringify(
      {
        characterProfile: 'object (角色骨相档案)',
        photoshootSeries: 'object (样册光学规格书)',
        targetModel: 'Midjourney v6.1 | Flux 1.1 Pro | Stable Diffusion 3.5 | Imagen 3',
        userBrief: 'string',
        customVariables: 'object (客户选定的动态变量)',
      },
      null,
      2
    ),
    output_schema: JSON.stringify(
      {
        title: 'string',
        englishPrompt: 'string',
        negativePrompt: 'string',
        targetModel: 'string',
        compositionNotes: 'string',
        lightingSetup: 'string',
        stylisticKeyphrases: ['string'],
      },
      null,
      2
    ),
    model_config: {
      model: 'gemini-3.8-flash',
      temperature: 0.65,
      topP: 0.95,
    },
    version: '2.0.1',
    status: 'active',
    test_cases: [
      {
        title: '林晓 + 赛博弄堂完整合成',
        input:
          '角色为林晓（内双凤眼，及颌短发），样册系列为雨夜石库门，定制变量：细雨积水倒影，目标模型 Midjourney v6.1',
        expected_output_hint:
          '提示词精确包含 Lin Xiao 的骨相锚点，以及 50mm f/1.4 与 --ar 3:4 --style raw 参数',
      },
    ],
    updated_at: '2026-03-16',
  },
  {
    id: 'tmpl_photoshoot_explorer',
    template_key: 'photoshoot-explorer',
    name: 'Photoshoot Explorer',
    name_zh: '摄影企划多方向比稿模板',
    module_scope: 'studio_synthesis',
    input_modality: 'structured_text',
    api_endpoint: 'POST /api/ai/template-run',
    invocation_point: '样册企划 · 跨流派光影与选址对比提案',
    description:
      '围绕初步企划命题，对比生成选址、布光光比、焦段与穿搭风格截然不同的候选拍摄提案供导演比稿。',
    system_instructions: `你是国际一线时装刊物（Vogue / Dazed）创意视觉总监。
围绕输入的初步拍摄命题与目标流派，构思具有鲜明差异度的商业拍摄执行提案：明确选址空间介质（locationIdea）、时钟位布光与光比方案（lightingDesign）、材质造型建议（recommendedWardrobe）以及不同机位角度的变化组合（shotVariations），输出供团队内部比稿评审，杜绝空洞形容词。`,
    input_schema: JSON.stringify(
      {
        topic: 'string',
        category: 'string',
        mood: 'string',
      },
      null,
      2
    ),
    output_schema: JSON.stringify(
      {
        conceptName: 'string',
        aestheticMood: 'string',
        locationIdea: 'string',
        lightingDesign: 'string',
        recommendedWardrobe: 'string',
        shotVariations: [
          {
            angle: 'string',
            focus: 'string',
          },
        ],
      },
      null,
      2
    ),
    model_config: {
      model: 'gemini-3.8-flash',
      temperature: 0.75,
      topP: 0.95,
    },
    version: '1.1.0',
    status: 'active',
    test_cases: [
      {
        title: '雨夜中式街景多方案对比',
        input: '探索以雨夜江南石板街景为载体的新中式高定时装摄影方向',
        expected_output_hint:
          '产出屋檐灯笼暖调侧逆光、青石板冷色倒影及 1/30s 慢门油纸伞动态等可执行方案',
      },
    ],
    updated_at: '2026-03-14',
  },
  {
    id: 'tmpl_series_designer',
    template_key: 'photoshoot-series-designer',
    name: 'Photoshoot Series Designer',
    name_zh: '商业样册规格书封装模板',
    module_scope: 'studio_synthesis',
    input_modality: 'structured_text',
    api_endpoint: 'POST /api/ai/template-run',
    invocation_point: '样册管理 · 概念扩展为标准分镜与可替换变量规格',
    description:
      '将通过评审的摄影企划扩展为包含三机位分镜表、客户可替换定制变量及一致性硬约束的正式样册规格书。',
    system_instructions: `你是商业摄影产品化主编。将已过审的拍摄企划案扩展为可标准化售卖与复用的「主题样册规格书」：
1. 输出完整的空间与光线视觉规范（visualSpecification）；
2. 制定远景全身、中景半身、特写肌理三阶段分镜执行表（shotPlan）；
3. 设计预约环节允许客户在不破坏光影主基调前提下自由切换的动态变量（replaceableVariables，含默认值与候选项）；
4. 列出不可违背的光学一致性硬约束（consistencyRules）。`,
    input_schema: JSON.stringify(
      {
        conceptName: 'string',
        selectedDirection: 'string',
        category: 'string',
      },
      null,
      2
    ),
    output_schema: JSON.stringify(
      {
        title: 'string',
        subtitle: 'string',
        description: 'string',
        visualSpecification: 'object',
        shotPlan: ['object (framing, angle, lens, lighting)'],
        replaceableVariables: ['object (key, label, default_value, options)'],
        consistencyRules: ['string'],
      },
      null,
      2
    ),
    model_config: {
      model: 'gemini-3.8-flash',
      temperature: 0.5,
      topP: 0.9,
    },
    version: '1.3.0',
    status: 'active',
    test_cases: [
      {
        title: '沙丘极简高定样册封装',
        input: '将荒漠沙丘黄昏低角度侧逆光大片转化为标准三机位商业样册规格',
        expected_output_hint:
          '输出含 35mm 全景沙脊引导线、85mm 半身剪影光比、90mm 羊绒肌理特写及日落色温可替换变量的完整规格书',
      },
    ],
    updated_at: '2026-03-13',
  },
];
