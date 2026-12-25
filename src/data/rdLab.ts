import {
  ThemeRdSession,
  LlmInvocationRecord,
  RdPlatformTag,
  RdPendingTitleSuggestion,
  RdReferenceRevision,
  RdTitleHistoryEntry,
  RdTitleSource,
  RdTrialShotRecord,
  RdVisualAnalysisSnapshot,
  VisualDnaBlueprint,
  StructuredPromptTemplate,
  DerivedShotSpec,
} from '../types';

export interface StudioRdPresetReference {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  platformTag: RdPlatformTag;
  imageUrl: string;
  defaultDirectorNote: string;
}

/**
 * 空泛形容词黑名单（摄影反推与提示词编译阶段强制扫描拦截）
 */
export const BANNED_VAGUE_BUZZWORDS: string[] = [
  '高级感',
  '电影感',
  '氛围感',
  '大片感',
  '绝美',
  '神仙光影',
  '质感拉满',
  '超清大片',
  '宿命感',
  '破碎感拉满',
  'cinematic atmosphere',
  'cinematic vibes',
  'luxury feel',
  'breathtaking',
  'masterpiece',
  'best quality',
  '8k resolution',
  'ultra hd',
  'hyper-detailed',
  'poetic and minimalist',
];

/**
 * 扫描并剥离空泛形容词，返回净化后文本与被拦截词列表
 */
export function scanAndPurgeBuzzwords(rawText: string): {
  cleanedText: string;
  purged: string[];
} {
  let cleaned = rawText;
  const purged: string[] = [];

  for (const word of BANNED_VAGUE_BUZZWORDS) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`[,，、\\s]*${escaped}[,，、\\s]*`, 'gi');
    if (regex.test(cleaned)) {
      purged.push(word);
      cleaned = cleaned.replace(regex, (match) => {
        if (match.includes(',') || match.includes('，')) return ', ';
        return ' ';
      });
    }
  }

  cleaned = cleaned
    .replace(/\s+,/g, ',')
    .replace(/,\s*,+/g, ', ')
    .replace(/^,\s*|\s*,\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return { cleanedText: cleaned, purged };
}

/** 参考图短指纹：用于识别「方案基于哪张图」，不替代服务端哈希。 */
export function fingerprintReference(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export const RD_TITLE_SOURCE_LABELS: Record<RdTitleSource, string> = {
  default: '默认名',
  preset: '预设名',
  auto: '文件自动命名',
  suggested: '解析建议',
  manual: '手动命名',
  legacy: '历史会话',
};

/**
 * 旧会话兼容器：只补元数据，不改写 DNA / 试拍 / 标题内容。
 * - 没有 title_source 的历史会话标记为 legacy；
 * - 初始化标题历史与解析快照数组；
 * - current_analysis_id 必须能在 history 中找到，否则回退到 legacy 投影。
 */
export function normalizeRdSession(session: ThemeRdSession): ThemeRdSession {
  const inferredTitleSource: RdTitleSource =
    session.title_source ||
    (session.reference_source.analysis_title === session.title ? 'suggested' : 'legacy');
  const titleHistory =
    Array.isArray(session.title_history) && session.title_history.length > 0
      ? session.title_history
      : [
          {
            title: session.title,
            source: inferredTitleSource,
            changed_at: session.updated_at || session.created_at || '',
            reason: '载入历史会话',
          },
        ];
  const referenceRevisions = Array.isArray(session.reference_revisions)
    ? session.reference_revisions
    : [];
  // 旧快照只记 reference_id；若能找到参考版本的 asset_id，回填成素材引用。
  const analysisHistory = (
    Array.isArray(session.analysis_history) ? session.analysis_history : []
  ).map((analysis) => {
    if (analysis.reference_asset_id) return analysis;
    const revision = referenceRevisions.find(
      (item) => item.id === analysis.reference_id
    );
    return revision?.asset_id
      ? { ...analysis, reference_asset_id: revision.asset_id }
      : analysis;
  });
  const currentAnalysisId =
    session.current_analysis_id &&
    analysisHistory.some((analysis) => analysis.id === session.current_analysis_id)
      ? session.current_analysis_id
      : undefined;
  const currentAnalysis = currentAnalysisId
    ? analysisHistory.find((analysis) => analysis.id === currentAnalysisId)
    : undefined;
  const rawStatus = session.status as string;
  const normalizedStatus: ThemeRdSession['status'] =
    rawStatus === 'draft_series' || rawStatus === 'published_series'
      ? 'verified'
      : session.status;

  return {
    ...session,
    schema_version: Math.max(session.schema_version || 1, 2),
    status: normalizedStatus,
    title_source: inferredTitleSource,
    title_history: titleHistory,
    pending_title_suggestion: session.pending_title_suggestion ?? null,
    reference_source: {
      ...session.reference_source,
      // 仅当草稿图就是已解析图时才回填素材引用；
      // 草稿图已更换时保持 undefined，避免被误判为“未换图”。
      asset_id:
        session.reference_source.asset_id ||
        (session.reference_source.image_url ===
        session.reference_source.analyzed_image_url
          ? currentAnalysis?.reference_asset_id
          : undefined),
    },
    reference_revisions: referenceRevisions,
    analysis_history: analysisHistory,
    current_analysis_id: currentAnalysisId,
  };
}

export function getCurrentRdAnalysis(
  session: ThemeRdSession
): RdVisualAnalysisSnapshot | undefined {
  if (!session.current_analysis_id || !session.analysis_history) return undefined;
  return session.analysis_history.find(
    (analysis) => analysis.id === session.current_analysis_id
  );
}

/** 当前解析版本的时序编号（v1 为最早一次），与「历史总条数」区分。 */
export function getRdAnalysisVersion(session: ThemeRdSession): number {
  if (!session.current_analysis_id || !session.analysis_history) return 0;
  const chronological = [...session.analysis_history].reverse();
  const index = chronological.findIndex(
    (analysis) => analysis.id === session.current_analysis_id
  );
  return index >= 0 ? index + 1 : 0;
}

/**
 * 读取投影：有解析快照时，DNA / 模板 / 分镜以快照为准；
 * 旧会话没有快照时继续使用会话上的兼容字段。
 */
export function projectRdSession(session: ThemeRdSession): ThemeRdSession {
  const analysis = getCurrentRdAnalysis(session);
  if (!analysis) return session;
  return {
    ...session,
    visual_dna: analysis.visual_dna,
    prompt_template: analysis.prompt_template,
    derived_shots: analysis.derived_shots,
  };
}

/** 只返回当前解析版本产生的试拍；旧版本记录隔离，不参与入册与上架。 */
export function getVisibleRdTrials(session: ThemeRdSession): RdTrialShotRecord[] {
  if (!session.current_analysis_id) return session.trial_shots;
  return session.trial_shots.filter(
    (trial) => trial.analysis_id === session.current_analysis_id
  );
}

/**
 * 按参考图指纹（或图片 URL）找回历史解析版本。
 * 用于「切回已解析过的图」时直接恢复方案，避免重复调用模型。
 */
export function findRdAnalysisForReference(
  session: ThemeRdSession,
  params: { referenceHash?: string; imageUrl?: string; assetId?: string }
): RdVisualAnalysisSnapshot | undefined {
  const { referenceHash, imageUrl, assetId } = params;
  if (!referenceHash && !imageUrl && !assetId) return undefined;

  const referenceIds = new Set(
    (session.reference_revisions || [])
      .filter(
        (revision) =>
          (assetId && revision.asset_id === assetId) ||
          (referenceHash && revision.reference_hash === referenceHash) ||
          (imageUrl && revision.image_url === imageUrl)
      )
      .map((revision) => revision.id)
  );

  return [...(session.analysis_history || [])]
    .filter(
      (analysis) =>
        (assetId && analysis.reference_asset_id === assetId) ||
        (referenceHash && analysis.reference_hash === referenceHash) ||
        referenceIds.has(analysis.reference_id)
    )
    .sort((a, b) => b.analyzed_at.localeCompare(a.analyzed_at))[0];
}

export interface RdTitleReconciliation {
  title: string;
  title_source: RdTitleSource;
  title_history: RdTitleHistoryEntry[];
  pending_title_suggestion: RdPendingTitleSuggestion | null;
  adopted: boolean;
}

/**
 * 重解析后的标题对齐规则：
 * - 手动命名：保留现名，写入待确认建议，不静默覆盖；
 * - 默认 / 预设 / 解析建议 / 历史会话：自动采用新建议标题，并记录可回滚历史。
 */
export function reconcileRdTitle(params: {
  currentTitle: string;
  currentSource?: RdTitleSource;
  currentHistory?: RdTitleHistoryEntry[];
  suggestedTitle?: string;
  analysisId: string;
  now: string;
  reason: string;
  forceAdopt?: boolean;
}): RdTitleReconciliation {
  const source = params.currentSource || 'legacy';
  const history = params.currentHistory ? [...params.currentHistory] : [];
  const suggested = (params.suggestedTitle || '').trim();

  if (!suggested || suggested === params.currentTitle) {
    return {
      title: params.currentTitle,
      title_source: source,
      title_history: history,
      pending_title_suggestion: null,
      adopted: false,
    };
  }

  if (source === 'manual' && !params.forceAdopt) {
    return {
      title: params.currentTitle,
      title_source: source,
      title_history: history,
      pending_title_suggestion: {
        title: suggested,
        previous_title: params.currentTitle,
        analysis_id: params.analysisId,
        suggested_at: params.now,
      },
      adopted: false,
    };
  }

  const last = history[history.length - 1];
  const nextHistory =
    last?.title === suggested
      ? history
      : [
          ...history,
          {
            title: suggested,
            source: 'suggested' as const,
            changed_at: params.now,
            reason: params.reason,
          },
        ].slice(-20);

  return {
    title: suggested,
    title_source: 'suggested',
    title_history: nextHistory,
    pending_title_suggestion: null,
    adopted: true,
  };
}

/**
 * 根据四槽位解耦结构与试拍模特骨相实时重编译中英文提示词
 */
export function compileFourSlotPrompt(params: {
  standInModelName: string;
  standInModelProfile: string;
  slotStaging: string;
  visualDna: VisualDnaBlueprint;
  slotGuardrails: string;
}): Pick<
  StructuredPromptTemplate,
  | 'slot_subject'
  | 'slot_staging'
  | 'slot_theme_dna'
  | 'slot_guardrails'
  | 'compiled_prompt_zh'
  | 'compiled_prompt_en'
  | 'purged_buzzwords'
> {
  const { standInModelName, standInModelProfile, slotStaging, visualDna, slotGuardrails } = params;

  const slotSubject = `出镜模特锚点：${standInModelName}（${standInModelProfile}）；已剥离参考原图人物五官特征，仅保留参考造型剪裁廓形与面料垂坠关系`;
  const slotThemeDna = [
    `[主次与叙事] ${visualDna.narrative_hierarchy.theme_narrative}；第一锚点：${visualDna.narrative_hierarchy.primary_anchor}；第二引导：${visualDna.narrative_hierarchy.secondary_guide}`,
    `[空间与背景减法] ${visualDna.staging_subtraction.scene_layers}；背景控制：${visualDna.staging_subtraction.background_control}`,
    `[镜头与光线] ${visualDna.optics_light_color.lens_perspective}；光线：${visualDna.optics_light_color.lighting_direction}`,
    `[色彩与肌理] 主色 ${visualDna.optics_light_color.color_relationship.dominant_hex} / 辅色 ${visualDna.optics_light_color.color_relationship.secondary_hex} / 点缀 ${visualDna.optics_light_color.color_relationship.accent_hex}；${visualDna.optics_light_color.color_relationship.color_contrast_rule}；${visualDna.optics_light_color.color_relationship.surface_micro_texture}`,
  ].join(' | ');

  const rawZh = [
    `【主体骨相】${slotSubject}`,
    `【机位景别与动作】${slotStaging}`,
    `【锁定主题DNA】${slotThemeDna}`,
    `【真实光学护栏】${slotGuardrails}`,
  ].join('\n');

  const rawEn = [
    `Editorial commercial photography featuring studio model ${standInModelName} (${standInModelProfile}), original reference facial identity stripped`,
    `Staging & Framing: ${slotStaging}, ${visualDna.optics_light_color.camera_framing}`,
    `Visual Hierarchy: primary focal anchor on ${visualDna.narrative_hierarchy.primary_anchor}, secondary line guidance via ${visualDna.narrative_hierarchy.secondary_guide}, restrained background (${visualDna.staging_subtraction.background_control})`,
    `Scene & Optics: ${visualDna.staging_subtraction.scene_layers}, shot on ${visualDna.optics_light_color.lens_perspective}`,
    `Lighting & Color Ratio: ${visualDna.optics_light_color.lighting_direction}, palette ratio 60% ${visualDna.optics_light_color.color_relationship.dominant_hex}, 30% ${visualDna.optics_light_color.color_relationship.secondary_hex}, 10% ${visualDna.optics_light_color.color_relationship.accent_hex}, ${visualDna.optics_light_color.color_relationship.color_contrast_rule}`,
    `Micro-Texture & Guardrails: ${visualDna.optics_light_color.color_relationship.surface_micro_texture}, ${slotGuardrails}`,
  ].join('. ');

  const zhCheck = scanAndPurgeBuzzwords(rawZh);
  const enCheck = scanAndPurgeBuzzwords(rawEn);
  const mergedPurged = Array.from(new Set([...zhCheck.purged, ...enCheck.purged]));

  return {
    slot_subject: slotSubject,
    slot_staging: slotStaging,
    slot_theme_dna: slotThemeDna,
    slot_guardrails: slotGuardrails,
    compiled_prompt_zh: zhCheck.cleanedText,
    compiled_prompt_en: enCheck.cleanedText,
    purged_buzzwords: mergedPurged,
  };
}

/**
 * 为「新建预研课题（待解析状态）」生成干净的中性占位结构，严禁混入其他课题的视觉 DNA
 */
export function createPendingSessionBlueprint(
  standInModelName: string,
  standInModelProfile: string
): {
  visualDna: VisualDnaBlueprint;
  promptTemplate: StructuredPromptTemplate;
  derivedShots: DerivedShotSpec[];
} {
  const visualDna: VisualDnaBlueprint = {
    narrative_hierarchy: {
      theme_narrative: '待解析：请在步骤 1 选定或上传参考底片，点击「开始解析视觉方案」提取画面叙事瞬间。',
      primary_anchor: '待提取第一视觉焦点',
      secondary_guide: '待提取第二几何引导线',
      ambient_restraint: '待提取环境退让规则',
    },
    staging_subtraction: {
      scene_layers: '待提取前 / 中 / 后景物理空间介质',
      subject_action: '待提取躯干重心、支点动作与视线方向',
      background_control: '待提取景深虚化与负空间减法规则',
    },
    optics_light_color: {
      camera_framing: '待提取机位离地高度与景别切分',
      lens_perspective: '50mm f/1.8 标准定焦基准（待按参考图校准）',
      lighting_direction: '待提取主辅光时钟方向与明暗光比',
      color_relationship: {
        dominant_hex: '#1F242D',
        secondary_hex: '#525B6B',
        accent_hex: '#C89B54',
        skin_anchor_hex: '#D8C3B4',
        color_contrast_rule: '待提取 60 / 30 / 10 冷暖色温配比规则',
        surface_micro_texture: '保留天然皮肤微孔与服装经纬物理质感',
      },
    },
    identity_stripping_note:
      '解析时将自动剥离外部参考图中的原人物五官与网红摆拍手势，交由工坊签约模特接管。',
  };

  const slotGuardrails =
    '严格遵循物理光源衰减定律；保留天然皮肤毛孔与织物经纬肌理，严禁塑料磨皮与虚假平光';

  const derivedShots: DerivedShotSpec[] = [
    {
      shot_type: 'full',
      shot_code: 'SHOT-01 · 全景全身',
      title: '空间纵深立身 · 全身环境叙事',
      framing_and_angle: '低机位微仰 · 全身完整入画',
      lens_and_aperture: '35mm f/2.0 适度广角定焦',
      subject_pose_direction: '自然立身动态停顿，肩颈舒展',
      background_control_note: '保留 55% 以上纯净负空间，剔除环境杂物',
      compiled_prompt_zh: '',
      compiled_prompt_en: '',
    },
    {
      shot_type: 'half',
      shot_code: 'SHOT-02 · 中景半身',
      title: '三分位回眸 · 半身骨相与光比',
      framing_and_angle: '眼平机位 · 腰部以上半身切分',
      lens_and_aperture: '85mm f/1.4 肖像定焦',
      subject_pose_direction: '躯干微侧 30°，平视镜头',
      background_control_note: '浅景深纯化远景负空间，突出眼神光锚点',
      compiled_prompt_zh: '',
      compiled_prompt_en: '',
    },
    {
      shot_type: 'macro',
      shot_code: 'SHOT-03 · 微距特写',
      title: '眼神锚点与经纬 · 局部微观肌理',
      framing_and_angle: '近摄微俯 · 锁骨至眉眼紧凑特写',
      lens_and_aperture: '90mm Macro f/2.8 微距定焦',
      subject_pose_direction: '视线直视镜头，焦点锁定近端虹膜',
      background_control_note: '背景 100% 抽象为色温渐变底',
      compiled_prompt_zh: '',
      compiled_prompt_en: '',
    },
  ];

  const baseCompiled = compileFourSlotPrompt({
    standInModelName,
    standInModelProfile,
    slotStaging: `${derivedShots[1].framing_and_angle}；${derivedShots[1].subject_pose_direction}`,
    visualDna,
    slotGuardrails,
  });

  const syncedShots = derivedShots.map((s) => {
    const comp = compileFourSlotPrompt({
      standInModelName,
      standInModelProfile,
      slotStaging: `${s.framing_and_angle}；${s.subject_pose_direction}`,
      visualDna,
      slotGuardrails,
    });
    return {
      ...s,
      compiled_prompt_zh: comp.compiled_prompt_zh,
      compiled_prompt_en: comp.compiled_prompt_en,
    };
  });

  return {
    visualDna,
    promptTemplate: {
      ...baseCompiled,
      negative_prompt:
        'original reference face, plastic airbrushed skin, cluttered background trash, readable text watermark, flat front flash',
      purged_buzzwords: [],
    },
    derivedShots: syncedShots,
  };
}

/**
 * 工坊内置高质量参考底片源（全部采用本地高解析资产，杜绝外链失效）
 */
export const STUDIO_RD_REFERENCE_PRESETS: StudioRdPresetReference[] = [
  {
    id: 'ref_cyber_alley',
    title: '雨夜石库门 · 冷暖双色积水倒影',
    subtitle: 'Neo-Oriental Wet Alley Editorial',
    category: '概念时尚',
    platformTag: '小红书采集',
    imageUrl: '/assets/images/visuna_series_cyber_oriental_1792301459995.jpg',
    defaultDirectorNote:
      '保留青砖窄巷纵深收敛线、积水镜面洋红/青蓝倒影与哑光黑缎剪裁；剥离原图模特面部特征与僵硬摆拍手势。',
  },
  {
    id: 'ref_desert_ridge',
    title: '低阳沙脊 · 刀锋阴影与亚麻流体',
    subtitle: 'Low-Sun Dune Geometry & Linen Drapery',
    category: '高定时装',
    platformTag: '杂志Editorial',
    imageUrl: '/assets/images/visuna_series_desert_solitude_1792301462067.jpg',
    defaultDirectorNote:
      '提取日落前 15 分钟极低角度硬光切割出的沙脊明暗分界线，重点研究风力吹动生胚亚麻面料的动态张力与留白比例。',
  },
  {
    id: 'ref_tokyo_shutter',
    title: '慢门雨幕 · 1/30s 追随摇拍街景',
    subtitle: '1/30s Panning Rainy Crossing',
    category: '纪实街拍',
    platformTag: 'Instagram采集',
    imageUrl: '/assets/images/visuna_series_tokyo_blur_1792301462079.jpg',
    defaultDirectorNote:
      '借鉴透明雨伞作为前景半透介质与 1/30s 慢门横向车流拉丝，主体眼部必须保持清晰锐利合焦，抑制背景多余路人杂乱感。',
  },
  {
    id: 'ref_studio_clean',
    title: '高调漫射 · 建筑窗格成衣型录',
    subtitle: 'Diffused Window Architectural Lookbook',
    category: '电商Lookbook',
    platformTag: '工坊底片库',
    imageUrl: '/assets/images/visuna_ecom_model_1792313522684.jpg',
    defaultDirectorNote:
      '提取纯净中性高调漫射窗光与肩颈廓形表现手法，适合转化为成衣电商三机位标准套系。',
  },
];

const INITIAL_DNA_CYBER: VisualDnaBlueprint = {
  narrative_hierarchy: {
    theme_narrative:
      '雨歇初停的狭窄旧石库门夹弄内，人物撑身驻足于积水石板路中央，回身凝视镜头前的停顿瞬间，形成静止主体与潮湿深巷的冷峻对峙。',
    primary_anchor: '人物右侧颧骨受侧逆光勾勒出的清亮眼神光与微湿贴面碎发切面',
    secondary_guide: '不对称黑缎风衣垂坠门襟线，顺延至地面雨水积水潭的洋红/青蓝镜面反射带',
    ambient_restraint: '两侧退入焦外暗部的潮湿青砖墙面与高处失焦竖排霓虹灯箱，仅交代空间纵深不抢主体',
  },
  staging_subtraction: {
    scene_layers:
      '前景：贴近镜头下沿的失焦雨滴水雾与石板反光；中景：弄堂三分之一黄金位驻立人物；远景：向中心透视点收敛的幽暗过街楼拱券',
    subject_action:
      '躯干呈 30° 侧身背向深巷，重心落于左脚，右手轻拢风衣翻领形成三角形肘部支点，下颌微收 5° 平视镜头，神态克制松弛',
    background_control:
      'f/1.4 浅景深抹除砖缝琐碎噪点，利用左右墙体夹持保留 55% 暗调负空间，严格剔除现代杂乱电瓶车、垃圾桶与清晰文字广告牌',
  },
  optics_light_color: {
    camera_framing: '相机离地 1.15m 胸口略偏低机位，微仰 8° 拍摄七分身中全景，拉长大衣纵向比例',
    lens_perspective: '全画幅等效 50mm f/1.4 标准定焦视角，无广角边缘畸变，焦外点光源呈椭圆形柔润口径蚀光斑，快门 1/160s 凝结发梢水珠',
    lighting_direction:
      '主光：右后方 4 点钟方向洋红霓虹侧逆光勾勒肩颈发丝轮廓；辅光：左前方 10 点钟潮湿墙面青蓝色漫反射柔光回补暗部；整体明暗光比 4:1',
    color_relationship: {
      dominant_hex: '#0B0F19',
      secondary_hex: '#1F3340',
      accent_hex: '#E03B74',
      skin_anchor_hex: '#D8C3B4',
      color_contrast_rule:
        '60% 墨蓝黑冷暗基底压低环境明度，30% 青灰湿石板过渡，10% 洋红边缘高光与 4600K 中性偏冷通透肤色形成克制的冷暖分离，暗部保留细节不死黑',
      surface_micro_texture:
        '重磅哑光醋酸黑缎低漫反射折痕、潮湿青石板镜面高光、人物面部保留天然皮脂微光与真实毛孔纹理',
    },
  },
  identity_stripping_note:
    '已剥离原自媒体参考图中博主的圆脸骨相、厚重网红假睫毛妆面及比心手势；仅保留「微湿碎发 + 不对称哑光黑缎立领风衣」造型结构，安全交由工坊签约模特接管。',
};

const INITIAL_DERIVED_SHOTS_CYBER: DerivedShotSpec[] = [
  {
    shot_type: 'full',
    shot_code: 'SHOT-01 · 全景全身',
    title: '深巷纵深踱步 · 全身空间叙事',
    framing_and_angle: '低机位离地 0.9m 微仰 12° · 全身构图（头顶留白 18%，脚下完整保留积水倒影对称构图）',
    lens_and_aperture: '35mm f/2.0 适度广角定焦 · 强化两侧青砖弄堂向中心收敛的几何透视纵深',
    subject_pose_direction: '迈步瞬间的动态重心转换，风衣下摆微扬，双肩松弛下沉，视线投向巷口微光方向',
    background_control_note: '两侧墙体做暗调压暗处理（曝光 -1.3EV），仅保留地面一条连续积水反光带引导视线至人物足部与衣摆',
    compiled_prompt_zh:
      '【全景全身 35mm】出镜模特：林晓（东方清冷骨相，内双微挑凤眼，及颌黑茶短发）。低机位 0.9m 微仰 12° 全身构图，迈步穿过雨后湿滑青石板窄巷，脚下完整呈现对称积水倒影。35mm f/2.0 空间纵深收敛，右后方 4 点钟洋红侧逆轮廓光 + 左前方青蓝墙面漫反射补光（光比 4:1），60% #0B0F19 暗调基底与 10% #E03B74 点缀光，重磅哑光黑缎风衣垂坠摆动，严禁现代杂物干扰。',
    compiled_prompt_en:
      'Full-body wide environmental fashion portrait of studio model Lin Xiao (sculpted East Asian bone structure, sleek jaw-length dark tea hair), low camera height 0.9m with 12-degree upward tilt, striding through a narrow rain-slicked Shanghai cobblestone alley with full symmetrical puddle reflection below feet. Shot on 35mm f/2.0 prime lens, strong perspective convergence, 4 o-clock magenta rim backlight paired with 10 o-clock cyan wet-wall bounce fill at 4:1 lighting ratio, 60% #0B0F19 deep slate base, matte black satin trench coat in subtle motion, subtracted clean background.',
  },
  {
    shot_type: 'half',
    shot_code: 'SHOT-02 · 中景半身',
    title: '雨夜回眸凝视 · 半身骨相张力',
    framing_and_angle: '平视机位离地 1.45m · 腰部以上七分/半身切分，主体置于画面右三分之一黄金线',
    lens_and_aperture: '85mm f/1.4 肖像定焦 · 压缩弄堂远景为柔润椭圆形霓虹口径蚀散景',
    subject_pose_direction: '躯干微侧 30°，右手轻扶黑缎立领边缘形成视觉三角支点，回眸平视镜头，神态沉静疏离',
    background_control_note: '左侧预留 55% 深青灰焦外负空间，彻底虚化远景建筑细节，突出颧骨与下颌折角立体光影',
    compiled_prompt_zh:
      '【中景半身 85mm】出镜模特：林晓（利落微折角清冷脸，右眼下极细泪痣）。1.45m 平视腰上构图，主体位于右三分之一分割线，左侧留出 55% 焦外暗调负空间。85mm f/1.4 强烈空间压缩，右手轻拢立领，右后侧逆光勾勒发丝水珠与颧骨高光切面，左前柔光漫射 3.5:1 光比，真实通透冷调哑光皮肤纹理。',
    compiled_prompt_en:
      'Waist-up medium portrait of studio model Lin Xiao (sculpted jawline, subtle beauty mark under right eye), eye-level 1.45m camera height, positioned on right rule-of-thirds line with 55% dark negative space on left. Shot on 85mm f/1.4 portrait lens with creamy elliptical bokeh, torso angled 30 degrees, hand resting lightly on asymmetric matte black satin collar, 4 o-clock magenta rim light + soft cyan fill at 3.5:1 ratio, authentic skin pores and damp hair strands.',
  },
  {
    shot_type: 'macro',
    shot_code: 'SHOT-03 · 微距特写',
    title: '发梢雨珠与黑缎肌理 · 微观光影',
    framing_and_angle: '近距离微俯 6° · 锁骨至眼部紧凑局部特写，对焦平面精确锁定于右眼虹膜与睫毛水珠',
    lens_and_aperture: '90mm Macro f/2.8 微距镜头 · 极浅景深精确分离睫毛、天然毛孔与黑缎立领经纬',
    subject_pose_direction: '颈部修长微仰，下巴轻收，视线穿过微湿发缕直视镜头，无多余手部入画',
    background_control_note: '背景 100% 化为深墨蓝 #0B0F19 与微弱青红渐变色块，零具象背景线条干扰',
    compiled_prompt_zh:
      '【微距特写 90mm Macro】出镜模特：林晓。紧凑侧颜至锁骨微距特写，焦点精确锁于右眼虹膜反光与湿润发梢水珠。90mm Macro f/2.8 镜头，展现真实皮肤微孔、细微绒毛与重磅哑光黑缎立领经纬肌理，侧逆光穿透水滴产生物理折射微光，背景纯化为深墨蓝渐变色块。',
    compiled_prompt_en:
      'Intimate macro close-up from collarbone to eyes of studio model Lin Xiao, tack-sharp focus on right iris catchlight and tiny rain droplets on damp hair strands. Shot on 90mm Macro f/2.8 lens, revealing authentic skin micro-texture, natural vellus hair, and woven matte black satin collar fibers, directional rim light refracting through water droplets against a fully abstracted #0B0F19 dark background.',
  },
];

const INITIAL_COMPILED_CYBER = compileFourSlotPrompt({
  standInModelName: '林晓 (Lin Xiao)',
  standInModelProfile: '利落微折角东方清冷脸，清澈内双微挑凤眼，右眼下极细天然泪痣，及颌层次短发',
  slotStaging: INITIAL_DERIVED_SHOTS_CYBER[1].framing_and_angle + '；' + INITIAL_DERIVED_SHOTS_CYBER[1].subject_pose_direction,
  visualDna: INITIAL_DNA_CYBER,
  slotGuardrails:
    '物理光源衰减一致，霓虹色光必须对应湿滑石面或墙体反射源；保留天然皮肤毛孔与织物经纬，严禁磨皮塑料肌与无源悬浮光斑',
});

const INITIAL_CYBER_REFERENCE_URL =
  '/assets/images/visuna_series_cyber_oriental_1792301459995.jpg';
const INITIAL_CYBER_REFERENCE_HASH = fingerprintReference(INITIAL_CYBER_REFERENCE_URL);
const INITIAL_CYBER_REFERENCE_ID = 'ref_init_cyber_01';
const INITIAL_CYBER_ANALYSIS_ID = 'ana_init_cyber_01';

const INITIAL_CYBER_PROMPT_TEMPLATE: StructuredPromptTemplate = {
  ...INITIAL_COMPILED_CYBER,
  purged_buzzwords: ['电影感', 'cinematic atmosphere', '8k resolution'],
  negative_prompt:
    'original blogger face,网红比心手势, plastic airbrushed skin, cluttered street trash, electric scooters, readable neon text watermark, flat front flash, overexposed highlights',
};

const INITIAL_CYBER_REFERENCE_REVISION: RdReferenceRevision = {
  id: INITIAL_CYBER_REFERENCE_ID,
  source_type: 'studio_library',
  platform_tag: '小红书采集',
  image_url: INITIAL_CYBER_REFERENCE_URL,
  reference_hash: INITIAL_CYBER_REFERENCE_HASH,
  captured_at: '2026-10-24 14:18:00',
};

const INITIAL_CYBER_ANALYSIS: RdVisualAnalysisSnapshot = {
  id: INITIAL_CYBER_ANALYSIS_ID,
  session_id: 'rd_sess_cyber_01',
  reference_id: INITIAL_CYBER_REFERENCE_ID,
  reference_hash: INITIAL_CYBER_REFERENCE_HASH,
  analyzed_at: '2026-10-24 14:18:22',
  analysis_model: 'gemini-3.8-flash',
  suggested_title: '雨夜石库门 · 冷暖双色积水倒影',
  suggested_subtitle: 'Neo-Oriental Wet Alley & Matte Satin Editorial',
  adopted_title: '雨夜石库门 · 冷暖双色积水倒影',
  director_note:
    '保留青砖窄巷纵深收敛线、积水镜面洋红/青蓝倒影与哑光黑缎剪裁；剥离原图模特面部特征与僵硬摆拍手势。',
  strip_original_identity: true,
  visual_dna: INITIAL_DNA_CYBER,
  prompt_template: INITIAL_CYBER_PROMPT_TEMPLATE,
  derived_shots: INITIAL_DERIVED_SHOTS_CYBER,
  llm_call_id: 'llm_req_init_001',
  confirmed_at: '2026-10-24 14:19:00',
};

export const INITIAL_LLM_INVOCATION_LOGS: LlmInvocationRecord[] = [
  {
    id: 'llm_req_init_001',
    trace_code: 'LLM-20261024-801',
    session_id: 'rd_sess_cyber_01',
    module: 'theme_rd_lab',
    task_type: 'visual_dna_extract',
    task_label: '视觉 DNA 三层九维解构与四槽位模板反推',
    provider: 'google-genai',
    model_name: 'gemini-3.8-flash',
    execution_mode: 'live_api',
    status: 'success',
    latency_ms: 1840,
    token_usage: {
      prompt_tokens: 1420,
      completion_tokens: 965,
      total_tokens: 2385,
    },
    request_payload: {
      endpoint: 'POST /api/rd/extract-dna',
      system_instruction:
        '你是拥有15年商业大刊掌镜经验的摄影总监。严格按「L1 画面主次与叙事 -> L2 场景、人物动作与背景减法 -> L3 机位景别、镜头视角、光线方向与色彩关系」解构参考图，剥离原图野生人物五官，严禁输出高级感、电影感、氛围感等空泛形容词。',
      user_prompt:
        '课题：雨夜石库门 · 冷暖双色积水倒影 | 来源：小红书采集 | 总监批注：保留青砖窄巷纵深收敛线、积水镜面洋红/青蓝倒影与哑光黑缎剪裁；剥离原图模特面部特征与僵硬摆拍手势。',
      has_reference_image: true,
      reference_meta: {
        source_type: 'studio_library',
        platform_tag: '小红书采集',
        title: '雨夜石库门 · 冷暖双色积水倒影',
        mime_type: 'image/jpeg',
        preview_url: '/assets/images/visuna_series_cyber_oriental_1792301459995.jpg',
      },
      temperature: 0.35,
      response_mime_type: 'application/json',
      schema_fields: ['visual_dna', 'slot_guardrails', 'negative_prompt', 'derived_shots'],
    },
    response_payload: {
      raw_text: JSON.stringify(
        {
          visual_dna: INITIAL_DNA_CYBER,
          derived_shots_count: 3,
        },
        null,
        2
      ),
      parsed_json: {
        visual_dna: INITIAL_DNA_CYBER,
        derived_shots: INITIAL_DERIVED_SHOTS_CYBER,
      },
      purged_buzzwords: ['电影感', 'cinematic atmosphere', '8k resolution'],
    },
    operator_name: '陆沉 (工坊视觉总监)',
    created_at: '2026-10-24 14:18:22',
  },
  {
    id: 'llm_req_init_002',
    trace_code: 'LLM-20261024-802',
    session_id: 'rd_sess_cyber_01',
    module: 'theme_rd_lab',
    task_type: 'trial_shot_verify',
    task_label: '中景半身 85mm 试拍光学一致性审校',
    provider: 'google-genai',
    model_name: 'gemini-3.8-flash',
    execution_mode: 'live_api',
    status: 'success',
    latency_ms: 1120,
    token_usage: {
      prompt_tokens: 890,
      completion_tokens: 410,
      total_tokens: 1300,
    },
    request_payload: {
      endpoint: 'POST /api/rd/trial-shoot',
      system_instruction:
        '作为商业摄影审片总监，核验当前分镜提示词是否严格兑现视觉DNA的主次锚点、光比方向与背景减法，并给出可执行微调建议。',
      user_prompt: INITIAL_DERIVED_SHOTS_CYBER[1].compiled_prompt_en,
      has_reference_image: true,
      reference_meta: {
        source_type: 'studio_library',
        platform_tag: '小红书采集',
        title: 'SHOT-02 · 中景半身试拍验证',
        mime_type: 'image/jpeg',
        preview_url: '/assets/images/visuna_series_cyber_oriental_1792301459995.jpg',
      },
      temperature: 0.3,
      response_mime_type: 'application/json',
      schema_fields: ['hierarchy_check_passed', 'optical_review_note', 'refined_camera_summary'],
    },
    response_payload: {
      raw_text: JSON.stringify(
        {
          hierarchy_check_passed: true,
          optical_review_note:
            '主次锚点清晰：85mm f/1.4 有效剥离青砖背景噪点，4点钟洋红轮廓光与10点钟青蓝漫反射维持 3.5:1 戏剧反差，林晓骨相替换后无原图网红妆感残留。',
          refined_camera_summary: '85mm f/1.4 · 1/160s · ISO 400 · 光比 3.5:1',
        },
        null,
        2
      ),
      parsed_json: {
        hierarchy_check_passed: true,
        optical_review_note:
          '主次锚点清晰：85mm f/1.4 有效剥离青砖背景噪点，4点钟洋红轮廓光与10点钟青蓝漫反射维持 3.5:1 戏剧反差，林晓骨相替换后无原图网红妆感残留。',
        refined_camera_summary: '85mm f/1.4 · 1/160s · ISO 400 · 光比 3.5:1',
      },
      purged_buzzwords: [],
    },
    operator_name: '陆沉 (工坊视觉总监)',
    created_at: '2026-10-24 14:22:09',
  },
];

export const INITIAL_RD_SESSIONS: ThemeRdSession[] = [
  {
    id: 'rd_sess_cyber_01',
    schema_version: 2,
    session_code: 'RD-20261024-01',
    title: '雨夜石库门 · 冷暖双色积水倒影',
    subtitle: 'Neo-Oriental Wet Alley & Matte Satin Editorial',
    category: '概念时尚',
    status: 'verified',
    title_source: 'preset',
    title_history: [
      {
        title: '雨夜石库门 · 冷暖双色积水倒影',
        source: 'preset',
        changed_at: '2026-10-24 14:18:00',
        reason: '从精选示例创建',
      },
    ],
    pending_title_suggestion: null,
    reference_source: {
      source_type: 'studio_library',
      platform_tag: '小红书采集',
      image_url: INITIAL_CYBER_REFERENCE_URL,
      analyzed_image_url: INITIAL_CYBER_REFERENCE_URL,
      analyzed_at: '2026-10-24 14:18:22',
      analysis_model: 'gemini-3.8-flash',
      analysis_title: '雨夜石库门 · 冷暖双色积水倒影',
      draft_reference_hash: INITIAL_CYBER_REFERENCE_HASH,
      reference_hash: INITIAL_CYBER_REFERENCE_HASH,
      director_note:
        '保留青砖窄巷纵深收敛线、积水镜面洋红/青蓝倒影与哑光黑缎剪裁；剥离原图模特面部特征与僵硬摆拍手势。',
      strip_original_identity: true,
    },
    reference_revisions: [INITIAL_CYBER_REFERENCE_REVISION],
    analysis_history: [INITIAL_CYBER_ANALYSIS],
    current_analysis_id: INITIAL_CYBER_ANALYSIS_ID,
    stand_in_model_id: 'char_lin_xiao',
    visual_dna: INITIAL_DNA_CYBER,
    prompt_template: INITIAL_CYBER_PROMPT_TEMPLATE,
    derived_shots: INITIAL_DERIVED_SHOTS_CYBER,
    trial_shots: [
      {
        id: 'trial_init_01',
        session_id: 'rd_sess_cyber_01',
        analysis_id: INITIAL_CYBER_ANALYSIS_ID,
        shot_type: 'full',
        shot_title: 'SHOT-01 · 深巷纵深踱步（全景全身）',
        stand_in_model_id: 'char_lin_xiao',
        stand_in_model_name: '林晓 (Lin Xiao)',
        camera_summary: '35mm f/2.0 · 低机位微仰 12° · 对称积水倒影',
        prompt_snapshot: INITIAL_DERIVED_SHOTS_CYBER[0].compiled_prompt_en,
        negative_prompt_snapshot:
          'original blogger face, plastic airbrushed skin, cluttered street trash, flat front flash',
        output_image_url: '/assets/images/visuna_character_lin_xiao_1792301462960.jpg',
        optical_review_note:
          '35mm 透视收敛准确引导视线至林晓全身立身支点，地面水潭完整承接洋红/青蓝冷暖光比，背景墙面压暗 1.3EV 无杂物干扰。',
        hierarchy_check_passed: true,
        review_source: 'llm',
        selected_for_lookbook: true,
        llm_call_id: 'llm_req_init_001',
        created_at: '2026-10-24 14:19:05',
      },
      {
        id: 'trial_init_02',
        session_id: 'rd_sess_cyber_01',
        analysis_id: INITIAL_CYBER_ANALYSIS_ID,
        shot_type: 'half',
        shot_title: 'SHOT-02 · 雨夜回眸凝视（中景半身）',
        stand_in_model_id: 'char_lin_xiao',
        stand_in_model_name: '林晓 (Lin Xiao)',
        camera_summary: '85mm f/1.4 · 1/160s · 光比 3.5:1',
        prompt_snapshot: INITIAL_DERIVED_SHOTS_CYBER[1].compiled_prompt_en,
        negative_prompt_snapshot:
          'original blogger face, plastic airbrushed skin, cluttered street trash, flat front flash',
        output_image_url: '/assets/images/visuna_character_lin_xiao_1792301462960.jpg',
        optical_review_note:
          '主次锚点清晰：85mm f/1.4 有效剥离青砖背景噪点，4点钟洋红轮廓光与10点钟青蓝漫反射维持 3.5:1 戏剧反差，林晓骨相替换后无原图网红妆感残留。',
        hierarchy_check_passed: true,
        review_source: 'llm',
        selected_for_lookbook: true,
        llm_call_id: 'llm_req_init_002',
        created_at: '2026-10-24 14:22:09',
      },
      {
        id: 'trial_init_03',
        session_id: 'rd_sess_cyber_01',
        analysis_id: INITIAL_CYBER_ANALYSIS_ID,
        shot_type: 'macro',
        shot_title: 'SHOT-03 · 发梢雨珠与黑缎肌理（微距特写）',
        stand_in_model_id: 'char_lin_xiao',
        stand_in_model_name: '林晓 (Lin Xiao)',
        camera_summary: '90mm Macro f/2.8 · 虹膜与黑缎经纬合焦',
        prompt_snapshot: INITIAL_DERIVED_SHOTS_CYBER[2].compiled_prompt_en,
        negative_prompt_snapshot:
          'original blogger face, plastic airbrushed skin, blurry iris, oversharpened halo',
        output_image_url: '/assets/images/visuna_character_lin_xiao_1792301462960.jpg',
        optical_review_note:
          '微距景深精准分离林晓眼周天然微孔与重磅黑缎纹理，背景 100% 抽象为墨蓝暗调色块，适合作为商业样册第三张质感压轴图。',
        hierarchy_check_passed: true,
        review_source: 'llm',
        selected_for_lookbook: true,
        llm_call_id: 'llm_req_init_001',
        created_at: '2026-10-24 14:24:31',
      },
    ],
    llm_call_ids: ['llm_req_init_001', 'llm_req_init_002'],
    operator_name: '陆沉 (工坊视觉总监)',
    created_at: '2026-10-24 14:18:00',
    updated_at: '2026-10-24 14:24:31',
  },
];
