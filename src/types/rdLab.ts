/**
 * Visuna Theme Pre-Research (主题预研) & LLM Invocation Audit Models
 * ---------------------------------------------------------------------------
 * 遵循专业商业摄影解构层级：
 * L1 画面主次与叙事瞬间 -> L2 拍摄场景、人物动作与背景减法 -> L3 机位景别、镜头视角、光线方向与色彩关系
 * 严格杜绝堆砌「高级感、电影感、氛围感」等空泛形容词，并持久化每一次预研请求与大模型调用记录。
 */

export type RdReferenceSourceType =
  | 'local_upload'
  | 'clipboard_paste'
  | 'external_url'
  | 'studio_library'
  | 'agent_explore';

export type RdPlatformTag =
  | '小红书采集'
  | 'Instagram采集'
  | 'Pinterest画板'
  | '杂志Editorial'
  | '工坊底片库'
  | 'AI 自主探索';

export type RdShotScaleType = 'full' | 'half' | 'macro';

/**
 * 预研会话只表达研究阶段；样册是独立模型，草稿/上架状态由
 * `PhotoshootSeries.publication_status` 表达，不在会话上重复。
 */
export type RdSessionStatus =
  | 'extracting'
  | 'exploring'
  | 'verified'
  | 'archived_asset';

/**
 * 三层九维专业摄影视觉 DNA 模型 (3-Layer, 9-Dimension Visual DNA)
 */
export interface VisualDnaBlueprint {
  /** L1 · 画面主次与叙事层 */
  narrative_hierarchy: {
    /** 1. 叙事瞬间与摄影母题（具体物理动作停顿与戏剧张力，禁填泛化情绪词） */
    theme_narrative: string;
    /** 2a. 第一视觉锚点（画面最先抓住视线的焦点：如眼神光、高光切面、手部支点） */
    primary_anchor: string;
    /** 2b. 第二视觉引导（引导视线游走的几何线条：如大衣廓形折线、走廊透视收敛线） */
    secondary_guide: string;
    /** 2c. 第三环境衬底（退后交代时空关系的弱化背景层） */
    ambient_restraint: string;
  };

  /** L2 · 场面调度与背景减法层 */
  staging_subtraction: {
    /** 3. 拍摄场景与前中后景物理层次 */
    scene_layers: string;
    /** 4. 人物动作、躯干重心与微神态视线 */
    subject_action: string;
    /** 5. 背景控制与减法留白法则（景深虚化量、几何分割比、负空间占比、剔除杂物项） */
    background_control: string;
  };

  /** L3 · 机位光学、光线与色彩关系层 */
  optics_light_color: {
    /** 6. 机位高度、俯仰角与景别切分 */
    camera_framing: string;
    /** 7. 镜头视角、等效焦段透视与光圈快门特征 */
    lens_perspective: string;
    /** 8. 光线方向（时钟位）、软硬光质与明暗光比 */
    lighting_direction: string;
    /** 9. 色彩主次配比与材质物理肌理 */
    color_relationship: {
      /** 60% 主导底色 Hex */
      dominant_hex: string;
      /** 30% 辅助过渡色 Hex */
      secondary_hex: string;
      /** 10% 视觉点缀跳色 Hex */
      accent_hex: string;
      /** 人物肤色明度锚点 Hex */
      skin_anchor_hex: string;
      /** 冷暖色温对比与明度压制规则 */
      color_contrast_rule: string;
      /** 服装经纬材质与真实皮肤微肌理 */
      surface_micro_texture: string;
    };
  };

  /** 原图个体特征剥离说明（剥离野生博主五官骨相与非普适网红手势，保障工坊模特替换纯净度） */
  identity_stripping_note: string;
}

/**
 * 四槽位解耦结构化提示词模板模型 (4-Slot Decoupled Prompt Architecture)
 */
export interface StructuredPromptTemplate {
  /** Slot A · 主体骨相与解耦妆造廓形（动态绑定工坊试拍模特，不含原图人物五官） */
  slot_subject: string;
  /** Slot B · 景别机位与动作调度（随全身/半身/特写分镜动态切换） */
  slot_staging: string;
  /** Slot C · 锁定主题视觉 DNA 常量（空间层次 + 背景减法 + 光线方向光比 + 镜头色彩关系） */
  slot_theme_dna: string;
  /** Slot D · 摄影物理真实感护栏（天然皮肤微孔、真实光学景深衰减、反塑料感约束） */
  slot_guardrails: string;

  /** 编译生成的结构化中文导演执行脚本 */
  compiled_prompt_zh: string;
  /** 编译生成的英文生图执行提示词 */
  compiled_prompt_en: string;
  /** 负向抑制词 */
  negative_prompt: string;
  /** 自动拦截并剥离的空泛无效形容词列表 */
  purged_buzzwords: string[];
}

/**
 * 三机位商业套系探索推演分镜模型 (3-Shot Commercial Lookbook Derivation)
 */
export interface DerivedShotSpec {
  shot_type: RdShotScaleType;
  shot_code: string;
  title: string;
  framing_and_angle: string;
  lens_and_aperture: string;
  subject_pose_direction: string;
  background_control_note: string;
  compiled_prompt_zh: string;
  compiled_prompt_en: string;
}

/** 课题名来源：用于区分「用户命名」与「解析自动对齐」，避免重解析覆盖人工命名。 */
export type RdTitleSource =
  | 'default'
  | 'preset'
  | 'auto'
  | 'suggested'
  | 'manual'
  | 'legacy';

export interface RdTitleHistoryEntry {
  title: string;
  source: RdTitleSource;
  changed_at: string;
  reason: string;
}

export interface RdPendingTitleSuggestion {
  title: string;
  previous_title: string;
  analysis_id: string;
  suggested_at: string;
}

/**
 * 参考底片版本：同一会话可保存多张已解析过的参考图。
 * 图片本体只在此处保存一次，解析快照通过 reference_id 引用，避免 Base64 重复膨胀。
 */
export interface RdReferenceRevision {
  id: string;
  /** 素材引用；image_url 仅作展示缓存/旧数据兼容。 */
  asset_id?: string;
  source_type: RdReferenceSourceType;
  platform_tag: RdPlatformTag;
  image_url: string;
  reference_hash: string;
  captured_at: string;
}

/**
 * 视觉解析快照：一次模型解析的不可变证据。
 * 记录「用哪张图、什么模型、什么时间、建议标题、产出的 DNA / 模板 / 分镜」。
 * DNA 的人工微调会写回当前快照的 calibrated_at，但不会改动历史快照。
 */
export interface RdVisualAnalysisSnapshot {
  id: string;
  session_id: string;
  reference_id: string;
  /** 解析所依据的素材引用；reference_id 指向参考版本。 */
  reference_asset_id?: string;
  reference_hash: string;
  analyzed_at: string;
  analysis_model: string;
  suggested_title: string;
  suggested_subtitle?: string;
  /** 本次解析实际采用的课题名，便于回看当时的上下文。 */
  adopted_title: string;
  director_note: string;
  strip_original_identity: boolean;
  visual_dna: VisualDnaBlueprint;
  prompt_template: StructuredPromptTemplate;
  derived_shots: DerivedShotSpec[];
  llm_call_id?: string;
  calibrated_at?: string;
  /** 人工确认方案的时间；DNA/模板/分镜再次修改时清空，需重新确认。 */
  confirmed_at?: string;
}

/**
 * 试拍演练与光学审校记录模型 (Trial Shoot Verification Record)
 */
export interface RdTrialShotRecord {
  id: string;
  session_id: string;
  /** 归属的解析快照；不同解析版本的试拍不得混入同一入册候选池。旧记录可能缺省。 */
  analysis_id?: string;
  shot_type: RdShotScaleType;
  shot_title: string;
  stand_in_model_id: string;
  stand_in_model_name: string;
  camera_summary: string;
  prompt_snapshot: string;
  negative_prompt_snapshot: string;
  /** 试拍输出素材引用；output_image_url 仅作展示缓存/旧数据兼容。 */
  output_asset_id?: string;
  output_image_url: string;
  optical_review_note: string;
  hierarchy_check_passed: boolean;
  /** 审校来源：真实模型审校 / 结构化占位 / 异常降级。旧记录可能缺省。 */
  review_source?: 'llm' | 'structured_fallback' | 'fallback_after_error';
  selected_for_lookbook: boolean;
  llm_call_id?: string;
  created_at: string;
}

/**
 * 主题预研完整会话/请求档案模型 (Theme Pre-Research Session Record)
 */
export interface ThemeRdSession {
  id: string;
  /** 会话数据结构版本；旧会话在归一化时补为 2。 */
  schema_version?: number;
  session_code: string;
  title: string;
  subtitle: string;
  category: string;
  status: RdSessionStatus;
  /** 课题名来源与变更历史：手动命名不会被重新解析静默覆盖。 */
  title_source?: RdTitleSource;
  title_history?: RdTitleHistoryEntry[];
  pending_title_suggestion?: RdPendingTitleSuggestion | null;
  reference_source: {
    source_type: RdReferenceSourceType;
    platform_tag: RdPlatformTag;
    /** 当前草稿参考图的素材引用；image_url 仅作展示缓存。 */
    asset_id?: string;
    /** 当前草稿参考图：可能已更换但尚未解析。 */
    image_url: string;
    /** 当前解析版本实际依据的参考图；与 image_url 不同即代表待重新解析。 */
    analyzed_image_url?: string;
    /** 最近一次视觉解析的时间、模型与标题；用于识别旧方案/错配。 */
    analyzed_at?: string;
    analysis_model?: string;
    analysis_title?: string;
    /** 当前草稿图的指纹，用于找回该图的历史解析版本。 */
    draft_reference_hash?: string;
    /** 当前解析版本依据的参考图指纹。 */
    reference_hash?: string;
    director_note: string;
    strip_original_identity: boolean;
  };
  /** 已解析过的参考图版本；图片本体只保存一次。 */
  reference_revisions?: RdReferenceRevision[];
  /** 解析快照历史：每次解析追加一条，current_analysis_id 指向当前采用版本。 */
  analysis_history?: RdVisualAnalysisSnapshot[];
  current_analysis_id?: string;
  stand_in_model_id: string;
  /**
   * 以下三个字段是当前解析快照的读取投影，用于兼容既有组件。
   * 写入时必须同步 analysis_history 中 current_analysis_id 对应的快照。
   */
  visual_dna: VisualDnaBlueprint;
  prompt_template: StructuredPromptTemplate;
  derived_shots: DerivedShotSpec[];
  trial_shots: RdTrialShotRecord[];
  llm_call_ids: string[];
  archived_image_asset_id?: string;
  archived_prompt_asset_id?: string;
  /**
   * 关联样册引用（草稿或已上架均用此字段）；样册自身持有封面、内页素材、
   * source_analysis_id 与 publication_status。字段名为历史兼容保留。
   */
  published_series_id?: string;
  operator_name: string;
  created_at: string;
  updated_at: string;
}

/**
 * 大模型调用与请求全量持久化审计模型 (LLM Request & Response Invocation Record)
 */
export type LlmTaskType =
  | 'visual_dna_extract'
  | 'multi_shot_derive'
  | 'trial_shot_verify'
  | 'template_execution'
  | 'skill_execution';

export interface LlmInvocationRecord {
  id: string;
  trace_code: string;
  session_id: string | null;
  module:
    | 'theme_rd_lab'
    | 'orders_pipeline'
    | 'asset_hub'
    | 'prompt_template'
    | 'studio_skill';
  task_type: LlmTaskType;
  task_label: string;
  provider: string;
  model_name: string;
  execution_mode: 'live_api' | 'structured_fallback';
  status: 'success' | 'error';
  latency_ms: number;
  token_usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  request_payload: {
    endpoint: string;
    system_instruction: string;
    user_prompt: string;
    has_reference_image: boolean;
    reference_meta?: {
      source_type?: string;
      platform_tag?: string;
      title?: string;
      mime_type?: string;
      byte_size?: number;
      preview_url?: string;
    };
    temperature: number;
    response_mime_type: string;
    schema_fields?: string[];
  };
  response_payload: {
    raw_text: string;
    parsed_json?: Record<string, unknown> | null;
    purged_buzzwords?: string[];
    error_message?: string;
  };
  operator_name: string;
  created_at: string;
}
