import {
  BindingSupplyNature,
  DefaultModelRoutingConfig,
  ModelEndpointBinding,
  ModelLifecycleStatus,
  ModelModalityType,
  ModelProviderSpec,
  ProviderDispatchStrategy,
  ProviderGatewayProtocol,
  ProviderHealthStatus,
  ProviderSupplyCategory,
  RegisteredModelSpec,
  ResolvedModelChannel,
} from '../types';

export const MODEL_MODALITY_LABELS: Record<ModelModalityType, string> = {
  vision: '视觉多模态模型',
  text: '文本推理模型',
  image_gen: '图像生成模型',
  embedding: '向量表征模型',
};

export const MODEL_MODALITY_SHORT_LABELS: Record<ModelModalityType, string> = {
  vision: '视觉理解',
  text: '文本推理',
  image_gen: '图像生成',
  embedding: '向量表征',
};

export const PROVIDER_CATEGORY_LABELS: Record<ProviderSupplyCategory, string> = {
  official_direct: '官方直连平台',
  cloud_hosted: '云厂商托管网关',
  third_party_aggregator: '第三方聚合网关',
  third_party_compute: '第三方推理算力云',
  private_vpc: '私有化专有集群',
};

export const PROVIDER_CATEGORY_SHORT_LABELS: Record<ProviderSupplyCategory, string> = {
  official_direct: '官方直连',
  cloud_hosted: '云托管',
  third_party_aggregator: '第三方聚合',
  third_party_compute: '第三方算力',
  private_vpc: '私有集群',
};

export const BINDING_SUPPLY_LABELS: Record<BindingSupplyNature, string> = {
  official: '官方原生直供',
  cloud_managed: '云厂商托管',
  third_party: '第三方供应商',
};

export const PROVIDER_PROTOCOL_LABELS: Record<ProviderGatewayProtocol, string> = {
  google_genai_sdk: '@google/genai 官方 SDK',
  vertex_ai_gateway: 'Google Vertex AI 企业协议',
  openai_compat_rest: 'OpenAI 兼容 Chat/Vision 协议',
  fal_queue_rest: 'FAL / Replicate 异步队列协议',
  bfl_native_rest: 'BFL 官方图像生成 REST',
  mj_relay_proxy: 'Midjourney 商业渲染网关协议',
};

export const PROVIDER_STATUS_LABELS: Record<ProviderHealthStatus, string> = {
  online: '在线服务',
  degraded: '降级备选',
  disabled: '已停用',
};

export const MODEL_STATUS_LABELS: Record<ModelLifecycleStatus, string> = {
  enabled: '已启用',
  standby: '待命备用',
  deprecated: '已归档停用',
};

export const DISPATCH_STRATEGY_LABELS: Record<ProviderDispatchStrategy, string> = {
  priority_failover: '按通道优先级自动容灾切换 (P1 → P2 → P3)',
  official_first: '官方直连优先，第三方通道兜底',
  lowest_latency: '最低实测延迟通道优先调度',
};

/**
 * 1. Independent Model Providers (官方直连 + 云厂商托管 + 第三方多模型聚合网关 + 第三方算力云 + 私有集群)
 */
export const INITIAL_MODEL_PROVIDERS: ModelProviderSpec[] = [
  {
    id: 'prov_google_direct',
    vendor: 'google',
    category: 'official_direct',
    name: 'Google AI Studio Direct',
    name_zh: 'Google AI Studio 官方直连',
    protocol: 'google_genai_sdk',
    upstream_host_hint: 'https://generativelanguage.googleapis.com',
    proxy_endpoint: 'POST /api/ai/template-run',
    env_credential_key: 'GEMINI_API_KEY',
    supported_modalities: ['vision', 'text', 'image_gen', 'embedding'],
    region: 'global / us-west2',
    status: 'online',
    description:
      'Google 官方第一方原生接口通道，通过服务端 @google/genai SDK 零中转直连，第一时间支持原生多模态 inlineData 与 JSON Schema 强约束。',
    updated_at: '2026-10-26',
  },
  {
    id: 'prov_vertex_cloud',
    vendor: 'vertex_cloud',
    category: 'cloud_hosted',
    name: 'Google Cloud Vertex AI',
    name_zh: 'Google Cloud Vertex AI 企业网关',
    protocol: 'vertex_ai_gateway',
    upstream_host_hint: 'https://us-central1-aiplatform.googleapis.com',
    proxy_endpoint: 'POST /api/ai/template-run',
    env_credential_key: 'VERTEX_CLOUD_SERVICE_AUTH',
    supported_modalities: ['vision', 'text', 'image_gen', 'embedding'],
    region: 'us-central1 / asia-east1',
    status: 'online',
    description:
      '面向企业生产环境的云厂商托管网关，提供高并发配额保障、多区域容灾与数据零留存合规承诺，常作为 Gemini 与 Imagen 模型的生产级并列或备选通道。',
    updated_at: '2026-10-26',
  },
  {
    id: 'prov_openrouter',
    vendor: 'openrouter',
    category: 'third_party_aggregator',
    name: 'OpenRouter Aggregator',
    name_zh: 'OpenRouter 第三方多模型聚合网关',
    protocol: 'openai_compat_rest',
    upstream_host_hint: 'https://openrouter.ai/api/v1',
    proxy_endpoint: 'POST /api/ai/template-run',
    env_credential_key: 'OPENROUTER_SERVER_KEY',
    supported_modalities: ['vision', 'text', 'image_gen'],
    region: 'global-edge',
    status: 'online',
    description:
      '主流第三方多模型统一路由与聚合供应商：用一套标准 OpenAI 兼容协议同时供应 Gemini、Flux、Stable Diffusion 等多家厂商模型，适合跨厂商弹性溢出与比价备份。',
    updated_at: '2026-10-26',
  },
  {
    id: 'prov_fal_cloud',
    vendor: 'fal_cloud',
    category: 'third_party_compute',
    name: 'FAL.ai Visual Compute Cloud',
    name_zh: 'FAL.ai 第三方视觉推理算力云',
    protocol: 'fal_queue_rest',
    upstream_host_hint: 'https://fal.run',
    proxy_endpoint: 'POST /api/ai/image-dispatch',
    env_credential_key: 'FAL_CLOUD_SERVER_KEY',
    supported_modalities: ['image_gen', 'vision'],
    region: 'us-east / eu-west',
    status: 'online',
    description:
      '专业第三方高性能视觉生成算力供应商，为 Flux 1.1 Pro、Stable Diffusion 3.5 等商业生图模型提供亚秒级冷启动与高并发 GPU 队列加速。',
    updated_at: '2026-10-26',
  },
  {
    id: 'prov_bfl_official',
    vendor: 'bfl',
    category: 'official_direct',
    name: 'Black Forest Labs Official',
    name_zh: 'Black Forest Labs 官方直连',
    protocol: 'bfl_native_rest',
    upstream_host_hint: 'https://api.bfl.ml/v1',
    proxy_endpoint: 'POST /api/ai/image-dispatch',
    env_credential_key: 'BFL_FLUX_SERVER_PROXY',
    supported_modalities: ['image_gen'],
    region: 'eu-central-1',
    status: 'online',
    description:
      'Flux 系列生图模型的研发原厂直连 API，具备首发模型版本与原厂参数控制能力。',
    updated_at: '2026-10-26',
  },
  {
    id: 'prov_midjourney_relay',
    vendor: 'midjourney',
    category: 'third_party_compute',
    name: 'Midjourney Studio Relay',
    name_zh: 'Midjourney 商业渲染调度网关',
    protocol: 'mj_relay_proxy',
    upstream_host_hint: 'https://mj-enterprise-relay.internal',
    proxy_endpoint: 'POST /api/ai/image-dispatch',
    env_credential_key: 'MJ_RELAY_SERVER_PROXY',
    supported_modalities: ['image_gen'],
    region: 'us-east / global',
    status: 'online',
    description:
      '承载 Midjourney v6.1 商业出片集群调度（支持 --ar / --style raw / --v 参数透传与队列回调）。',
    updated_at: '2026-10-26',
  },
  {
    id: 'prov_private_vpc',
    vendor: 'private_vpc',
    category: 'private_vpc',
    name: 'Studio Private VPC Cluster',
    name_zh: '工坊私有化推理集群 (vLLM / Comfy)',
    protocol: 'openai_compat_rest',
    upstream_host_hint: 'http://inference.vpc.internal:8000/v1',
    proxy_endpoint: 'POST /api/ai/template-run',
    env_credential_key: 'OPENAI_COMPAT_SERVER_URL',
    supported_modalities: ['text', 'vision', 'image_gen'],
    region: 'cn-shanghai-vpc',
    status: 'degraded',
    description:
      '企业内网自建 GPU 推理集群，支持挂载开源权重模型（如 SD 3.5 私有节点或内网视觉推理模型）实现完全内网闭环。',
    updated_at: '2026-10-26',
  },
];

/**
 * 2. Independent Logical Models (与具体供应商解耦的逻辑模型规格库)
 */
export const INITIAL_REGISTERED_MODELS: RegisteredModelSpec[] = [
  {
    id: 'mdl_gemini_3_8_flash',
    model_id: 'gemini-3.8-flash',
    display_name: 'Gemini 3.8 Flash',
    vendor_family: 'Google DeepMind',
    modality: 'vision',
    input_formats: ['image_inline', 'image_url', 'text', 'json_schema'],
    output_formats: ['json_schema', 'text'],
    context_window: 1048576,
    max_output_tokens: 65536,
    capabilities: {
      vision_input: true,
      structured_output: true,
      system_instruction: true,
      streaming: true,
      negative_prompt: false,
    },
    recommended_temperature: 0.35,
    recommended_top_p: 0.9,
    latency_tier: 'low',
    status: 'enabled',
    description:
      '主力原生视觉多模态理解与结构化反推模型，支持高分辨率图片 inlineData 直接拆解光比、焦段、色彩配比与 JSON Schema 强约束输出。',
    tags: ['视觉反推主力', 'JSON Schema 强约束', '1M 上下文'],
    updated_at: '2026-10-26',
  },
  {
    id: 'mdl_gemini_3_1_flash_lite',
    model_id: 'gemini-3.1-flash-lite',
    display_name: 'Gemini 3.1 Flash Lite',
    vendor_family: 'Google DeepMind',
    modality: 'text',
    input_formats: ['text', 'json_schema'],
    output_formats: ['json_schema', 'text'],
    context_window: 1048576,
    max_output_tokens: 32768,
    capabilities: {
      vision_input: false,
      structured_output: true,
      system_instruction: true,
      streaming: true,
      negative_prompt: false,
    },
    recommended_temperature: 0.3,
    recommended_top_p: 0.9,
    latency_tier: 'low',
    status: 'enabled',
    description:
      '超低延迟文本推理与结构化转换模型，适用于三机位参数衍生、光学一致性规则审校、跨引擎提示词转译等高频纯文本任务。',
    tags: ['极速低延迟', '结构化文本推演', '高吞吐备用'],
    updated_at: '2026-10-26',
  },
  {
    id: 'mdl_flux_1_1_pro',
    model_id: 'Flux 1.1 Pro',
    display_name: 'Flux 1.1 Pro',
    vendor_family: 'Black Forest Labs',
    modality: 'image_gen',
    input_formats: ['text'],
    output_formats: ['image'],
    context_window: 4096,
    max_output_tokens: 0,
    capabilities: {
      vision_input: false,
      structured_output: false,
      system_instruction: false,
      streaming: false,
      negative_prompt: false,
    },
    recommended_temperature: 0.45,
    recommended_top_p: 1.0,
    latency_tier: 'low',
    status: 'enabled',
    description:
      '具备极强长句空间方位理解力与建筑几何稳定性的商业生图模型，支持同时挂载 BFL 官方直连及 FAL.ai / OpenRouter 等第三方算力通道。',
    tags: ['空间几何精准', '多供应商热备', '长提示词遵循'],
    updated_at: '2026-10-26',
  },
  {
    id: 'mdl_midjourney_v6_1',
    model_id: 'Midjourney v6.1',
    display_name: 'Midjourney v6.1',
    vendor_family: 'Midjourney',
    modality: 'image_gen',
    input_formats: ['text', 'image_url'],
    output_formats: ['image'],
    context_window: 4096,
    max_output_tokens: 0,
    capabilities: {
      vision_input: true,
      structured_output: false,
      system_instruction: false,
      streaming: false,
      negative_prompt: true,
    },
    recommended_temperature: 0.5,
    recommended_top_p: 1.0,
    latency_tier: 'medium',
    status: 'enabled',
    description:
      '商业人像与时装画册核心生图模型，擅长表现自然皮肤微孔纹理、胶片色温层次与大光圈浅景深光斑。',
    tags: ['商业时装成片', '支持 --style raw', '皮肤质感'],
    updated_at: '2026-10-26',
  },
  {
    id: 'mdl_imagen_3',
    model_id: 'Imagen 3',
    display_name: 'Imagen 3',
    vendor_family: 'Google DeepMind',
    modality: 'image_gen',
    input_formats: ['text'],
    output_formats: ['image'],
    context_window: 4096,
    max_output_tokens: 0,
    capabilities: {
      vision_input: false,
      structured_output: false,
      system_instruction: false,
      streaming: false,
      negative_prompt: true,
    },
    recommended_temperature: 0.4,
    recommended_top_p: 0.95,
    latency_tier: 'low',
    status: 'enabled',
    description:
      '光学写实生图模型，色彩还原纯净度高，适合影棚标准定妆与电商干净留白场景，可通过 Google 直连或 Vertex AI 企业通道供应。',
    tags: ['光学色彩还原', '影棚纯净背景'],
    updated_at: '2026-10-26',
  },
  {
    id: 'mdl_gemini_nano_banana_2_1',
    model_id: 'gemini-nano-banana-2.1',
    display_name: 'Gemini Nano Banana 2.1',
    vendor_family: 'Google DeepMind',
    modality: 'image_gen',
    input_formats: ['text', 'image_inline'],
    output_formats: ['image'],
    context_window: 32768,
    max_output_tokens: 0,
    capabilities: {
      vision_input: true,
      structured_output: false,
      system_instruction: true,
      streaming: false,
      negative_prompt: true,
    },
    recommended_temperature: 0.4,
    recommended_top_p: 0.95,
    latency_tier: 'medium',
    status: 'enabled',
    description:
      '支持 1K/2K/4K 多档分辨率与参考图编辑的高质量原生多模态图像生成模型。',
    tags: ['原生多模态生图', '支持 4K 超清', '图生图编辑'],
    updated_at: '2026-10-26',
  },
  {
    id: 'mdl_sd_3_5',
    model_id: 'Stable Diffusion 3.5',
    display_name: 'Stable Diffusion 3.5 Large',
    vendor_family: 'Stability AI',
    modality: 'image_gen',
    input_formats: ['text', 'image_url'],
    output_formats: ['image'],
    context_window: 2048,
    max_output_tokens: 0,
    capabilities: {
      vision_input: true,
      structured_output: false,
      system_instruction: false,
      streaming: false,
      negative_prompt: true,
    },
    recommended_temperature: 0.5,
    recommended_top_p: 1.0,
    latency_tier: 'medium',
    status: 'enabled',
    description:
      '开源权重生态主力商业生图模型，支持完整 Negative Prompt 抑制词，可灵活部署于 FAL.ai、OpenRouter 或工坊私有化 GPU 集群。',
    tags: ['负向词强控制', '支持第三方云与私有部署'],
    updated_at: '2026-10-26',
  },
  {
    id: 'mdl_gemini_3_1_flash_image',
    model_id: 'gemini-3.1-flash-lite-image',
    display_name: 'Gemini 3.1 Flash Image',
    vendor_family: 'Google DeepMind',
    modality: 'image_gen',
    input_formats: ['text', 'image_inline'],
    output_formats: ['image'],
    context_window: 32768,
    max_output_tokens: 0,
    capabilities: {
      vision_input: true,
      structured_output: false,
      system_instruction: true,
      streaming: false,
      negative_prompt: false,
    },
    recommended_temperature: 0.45,
    recommended_top_p: 0.95,
    latency_tier: 'low',
    status: 'standby',
    description:
      '轻量高速图像生成与局部重绘模型，适合预研阶段快速概念验证草图。',
    tags: ['轻量快速试拍', '多模态重绘'],
    updated_at: '2026-10-26',
  },
  {
    id: 'mdl_gemini_embedding_2',
    model_id: 'gemini-embedding-2-preview',
    display_name: 'Gemini Embedding 2',
    vendor_family: 'Google DeepMind',
    modality: 'embedding',
    input_formats: ['text', 'image_inline'],
    output_formats: ['float_vector'],
    context_window: 8192,
    max_output_tokens: 3072,
    capabilities: {
      vision_input: true,
      structured_output: false,
      system_instruction: false,
      streaming: false,
      negative_prompt: false,
    },
    recommended_temperature: 0,
    recommended_top_p: 1.0,
    latency_tier: 'low',
    status: 'enabled',
    description:
      '支持文本与图像联合特征空间映射的跨模态向量模型，用于视觉风格查重与相似提示词资产检索。',
    tags: ['跨模态检索', '特征向量化'],
    updated_at: '2026-10-26',
  },
];

/**
 * 3. Explicit N:M Model × Provider Supply Channel Bindings (真实多供应商映射关系)
 * Demonstrates how a single Logical Model is served simultaneously by Official Direct,
 * Cloud Managed, and Third-Party Providers with distinct upstream model slugs & priorities.
 */
export const INITIAL_MODEL_BINDINGS: ModelEndpointBinding[] = [
  // Gemini 3.8 Flash -> Supplied by 1) Google Direct, 2) Vertex AI Cloud, 3) OpenRouter 3P
  {
    id: 'bind_g38_google_direct',
    model_id: 'gemini-3.8-flash',
    provider_id: 'prov_google_direct',
    upstream_model_slug: 'gemini-3.8-flash',
    supply_nature: 'official',
    priority: 1,
    rpm_limit: 1000,
    billing_note: '官方标准计费 · 零中转延迟',
    enabled: true,
    updated_at: '2026-10-26',
  },
  {
    id: 'bind_g38_vertex',
    model_id: 'gemini-3.8-flash',
    provider_id: 'prov_vertex_cloud',
    upstream_model_slug: 'publishers/google/models/gemini-3.8-flash',
    supply_nature: 'cloud_managed',
    priority: 2,
    rpm_limit: 2000,
    billing_note: 'GCP 企业预留吞吐 SLA',
    enabled: true,
    updated_at: '2026-10-26',
  },
  {
    id: 'bind_g38_openrouter',
    model_id: 'gemini-3.8-flash',
    provider_id: 'prov_openrouter',
    upstream_model_slug: 'google/gemini-3.8-flash',
    supply_nature: 'third_party',
    priority: 3,
    rpm_limit: 500,
    billing_note: '第三方聚合弹性溢出备份',
    enabled: true,
    updated_at: '2026-10-26',
  },

  // Gemini 3.1 Flash Lite -> Supplied by 1) Google Direct, 2) Vertex AI Cloud, 3) OpenRouter 3P
  {
    id: 'bind_g31lite_google_direct',
    model_id: 'gemini-3.1-flash-lite',
    provider_id: 'prov_google_direct',
    upstream_model_slug: 'gemini-3.1-flash-lite',
    supply_nature: 'official',
    priority: 1,
    rpm_limit: 2000,
    billing_note: '官方极速通道',
    enabled: true,
    updated_at: '2026-10-26',
  },
  {
    id: 'bind_g31lite_vertex',
    model_id: 'gemini-3.1-flash-lite',
    provider_id: 'prov_vertex_cloud',
    upstream_model_slug: 'publishers/google/models/gemini-3.1-flash-lite',
    supply_nature: 'cloud_managed',
    priority: 2,
    rpm_limit: 3000,
    billing_note: '企业高并发托管备选',
    enabled: true,
    updated_at: '2026-10-26',
  },
  {
    id: 'bind_g31lite_openrouter',
    model_id: 'gemini-3.1-flash-lite',
    provider_id: 'prov_openrouter',
    upstream_model_slug: 'google/gemini-3.1-flash-lite',
    supply_nature: 'third_party',
    priority: 3,
    rpm_limit: 600,
    billing_note: '第三方 OpenAI 兼容转发',
    enabled: true,
    updated_at: '2026-10-26',
  },

  // Flux 1.1 Pro -> Supplied by 1) FAL.ai 3P Compute (Fastest queue), 2) BFL Official, 3) OpenRouter 3P
  {
    id: 'bind_flux_bfl_official',
    model_id: 'Flux 1.1 Pro',
    provider_id: 'prov_bfl_official',
    upstream_model_slug: 'flux-pro-1.1',
    supply_nature: 'official',
    priority: 1,
    rpm_limit: 300,
    billing_note: 'BFL 原厂直供 ($0.04 / 张)',
    enabled: true,
    updated_at: '2026-10-26',
  },
  {
    id: 'bind_flux_fal_cloud',
    model_id: 'Flux 1.1 Pro',
    provider_id: 'prov_fal_cloud',
    upstream_model_slug: 'fal-ai/flux-pro/v1.1',
    supply_nature: 'third_party',
    priority: 2,
    rpm_limit: 800,
    billing_note: '第三方 GPU 算力云低延迟热备',
    enabled: true,
    updated_at: '2026-10-26',
  },
  {
    id: 'bind_flux_openrouter',
    model_id: 'Flux 1.1 Pro',
    provider_id: 'prov_openrouter',
    upstream_model_slug: 'black-forest-labs/flux-1.1-pro',
    supply_nature: 'third_party',
    priority: 3,
    rpm_limit: 240,
    billing_note: '第三方统一账单聚合通道',
    enabled: true,
    updated_at: '2026-10-26',
  },

  // Midjourney v6.1 -> Supplied by Midjourney Commercial Relay
  {
    id: 'bind_mj61_relay',
    model_id: 'Midjourney v6.1',
    provider_id: 'prov_midjourney_relay',
    upstream_model_slug: 'midjourney-v6.1-fast',
    supply_nature: 'third_party',
    priority: 1,
    rpm_limit: 180,
    billing_note: '商业 Fast 并发池',
    enabled: true,
    updated_at: '2026-10-26',
  },

  // Imagen 3 -> Supplied by 1) Vertex AI Cloud, 2) Google Direct
  {
    id: 'bind_imagen3_vertex',
    model_id: 'Imagen 3',
    provider_id: 'prov_vertex_cloud',
    upstream_model_slug: 'publishers/google/models/imagen-3.0-generate-002',
    supply_nature: 'cloud_managed',
    priority: 1,
    rpm_limit: 400,
    billing_note: 'Vertex AI 企业级图像渲染',
    enabled: true,
    updated_at: '2026-10-26',
  },
  {
    id: 'bind_imagen3_google_direct',
    model_id: 'Imagen 3',
    provider_id: 'prov_google_direct',
    upstream_model_slug: 'imagen-3.0-generate-002',
    supply_nature: 'official',
    priority: 2,
    rpm_limit: 200,
    billing_note: '官方 SDK 直连备选',
    enabled: true,
    updated_at: '2026-10-26',
  },

  // Gemini Nano Banana 2.1 -> Supplied by 1) Google Direct, 2) Vertex AI
  {
    id: 'bind_nanobanana_google_direct',
    model_id: 'gemini-nano-banana-2.1',
    provider_id: 'prov_google_direct',
    upstream_model_slug: 'gemini-nano-banana-2.1',
    supply_nature: 'official',
    priority: 1,
    rpm_limit: 300,
    billing_note: '官方 4K 多模态直连',
    enabled: true,
    updated_at: '2026-10-26',
  },
  {
    id: 'bind_nanobanana_vertex',
    model_id: 'gemini-nano-banana-2.1',
    provider_id: 'prov_vertex_cloud',
    upstream_model_slug: 'publishers/google/models/gemini-nano-banana-2.1',
    supply_nature: 'cloud_managed',
    priority: 2,
    rpm_limit: 500,
    billing_note: '云厂商托管热备',
    enabled: true,
    updated_at: '2026-10-26',
  },

  // Stable Diffusion 3.5 Large -> Supplied by 1) FAL.ai 3P Compute, 2) OpenRouter 3P, 3) Private VPC
  {
    id: 'bind_sd35_fal',
    model_id: 'Stable Diffusion 3.5',
    provider_id: 'prov_fal_cloud',
    upstream_model_slug: 'fal-ai/stable-diffusion-v35-large',
    supply_nature: 'third_party',
    priority: 1,
    rpm_limit: 600,
    billing_note: 'FAL 高速推理云 ($0.035 / 张)',
    enabled: true,
    updated_at: '2026-10-26',
  },
  {
    id: 'bind_sd35_openrouter',
    model_id: 'Stable Diffusion 3.5',
    provider_id: 'prov_openrouter',
    upstream_model_slug: 'stabilityai/stable-diffusion-3.5-large',
    supply_nature: 'third_party',
    priority: 2,
    rpm_limit: 240,
    billing_note: '第三方聚合备选通道',
    enabled: true,
    updated_at: '2026-10-26',
  },
  {
    id: 'bind_sd35_vpc',
    model_id: 'Stable Diffusion 3.5',
    provider_id: 'prov_private_vpc',
    upstream_model_slug: 'sd3.5-large-fp16-comfy',
    supply_nature: 'third_party',
    priority: 3,
    rpm_limit: 120,
    billing_note: '内网自建 GPU 节点零外网出境',
    enabled: true,
    updated_at: '2026-10-26',
  },

  // Gemini 3.1 Flash Image -> Google Direct
  {
    id: 'bind_g31img_google_direct',
    model_id: 'gemini-3.1-flash-lite-image',
    provider_id: 'prov_google_direct',
    upstream_model_slug: 'gemini-3.1-flash-lite-image',
    supply_nature: 'official',
    priority: 1,
    rpm_limit: 600,
    billing_note: '官方轻量生图通道',
    enabled: true,
    updated_at: '2026-10-26',
  },

  // Gemini Embedding 2 -> Google Direct & Vertex AI
  {
    id: 'bind_emb2_google_direct',
    model_id: 'gemini-embedding-2-preview',
    provider_id: 'prov_google_direct',
    upstream_model_slug: 'gemini-embedding-2-preview',
    supply_nature: 'official',
    priority: 1,
    rpm_limit: 1500,
    billing_note: '官方向量接口',
    enabled: true,
    updated_at: '2026-10-26',
  },
  {
    id: 'bind_emb2_vertex',
    model_id: 'gemini-embedding-2-preview',
    provider_id: 'prov_vertex_cloud',
    upstream_model_slug: 'publishers/google/models/gemini-embedding-2-preview',
    supply_nature: 'cloud_managed',
    priority: 2,
    rpm_limit: 3000,
    billing_note: 'Vertex 批量向量索引通道',
    enabled: true,
    updated_at: '2026-10-26',
  },
];

export const INITIAL_DEFAULT_MODEL_ROUTING: DefaultModelRoutingConfig = {
  default_vision_model_id: 'gemini-3.8-flash',
  default_text_model_id: 'gemini-3.8-flash',
  default_image_gen_model_id: 'Midjourney v6.1',
  fallback_inference_model_id: 'gemini-3.1-flash-lite',
  dispatch_strategy: 'priority_failover',
};

// ============================================================================
// Pure Relational Query & Resolution Selectors
// ============================================================================

export function findRegisteredModelByModelId(
  models: RegisteredModelSpec[],
  modelId: string
): RegisteredModelSpec | undefined {
  return models.find((m) => m.model_id === modelId);
}

export function findProviderById(
  providers: ModelProviderSpec[],
  providerId: string
): ModelProviderSpec | undefined {
  return providers.find((p) => p.id === providerId);
}

/**
 * Returns all supply channels bound to a given logical `model_id`, sorted by priority ascending,
 * enriched with their live `ModelProviderSpec` and usability flag.
 */
export function resolveChannelsForModel(
  modelId: string,
  bindings: ModelEndpointBinding[],
  providers: ModelProviderSpec[]
): ResolvedModelChannel[] {
  const providerMap = new Map<string, ModelProviderSpec>();
  for (const p of providers) providerMap.set(p.id, p);

  const result: ResolvedModelChannel[] = [];
  for (const b of bindings) {
    if (b.model_id !== modelId) continue;
    const prov = providerMap.get(b.provider_id);
    if (!prov) continue;
    result.push({
      binding: b,
      provider: prov,
      is_usable: b.enabled && prov.status !== 'disabled',
    });
  }

  return result.sort((a, b) => a.binding.priority - b.binding.priority);
}

/**
 * Resolves the effective channel to execute a request for `modelId`:
 * - If `preferredProviderId` is explicitly specified (and not 'auto'), picks that channel;
 * - Otherwise picks according to `strategy` (preferring 'online' over 'degraded' providers).
 */
export function resolveActiveChannelForModel(
  modelId: string,
  bindings: ModelEndpointBinding[],
  providers: ModelProviderSpec[],
  preferredProviderId?: string | null,
  strategy: ProviderDispatchStrategy = 'priority_failover'
): ResolvedModelChannel | undefined {
  const channels = resolveChannelsForModel(modelId, bindings, providers);
  const usable = channels.filter((c) => c.is_usable);
  if (usable.length === 0) return channels[0];

  if (preferredProviderId && preferredProviderId !== 'auto') {
    const explicit = usable.find((c) => c.provider.id === preferredProviderId);
    if (explicit) return explicit;
  }

  // Prefer 'online' providers before 'degraded' ones
  const onlinePool = usable.filter((c) => c.provider.status === 'online');
  const pool = onlinePool.length > 0 ? onlinePool : usable;

  if (strategy === 'official_first') {
    const official = pool.find((c) => c.binding.supply_nature === 'official');
    if (official) return official;
  }

  return pool[0];
}

/**
 * Suggests a realistic upstream model slug when mounting a logical model onto a provider
 */
export function suggestUpstreamSlug(
  model: RegisteredModelSpec,
  provider: ModelProviderSpec
): string {
  const cleanId = model.model_id.toLowerCase().replace(/\s+/g, '-');
  const vendorPrefix = model.vendor_family.toLowerCase().includes('google')
    ? 'google'
    : model.vendor_family.toLowerCase().includes('black forest')
    ? 'black-forest-labs'
    : model.vendor_family.toLowerCase().includes('stability')
    ? 'stabilityai'
    : 'custom';

  if (provider.vendor === 'vertex_cloud') {
    return `publishers/${vendorPrefix}/models/${cleanId}`;
  }
  if (provider.vendor === 'openrouter') {
    return `${vendorPrefix}/${cleanId}`;
  }
  if (provider.vendor === 'fal_cloud') {
    return `fal-ai/${cleanId}`;
  }
  return model.model_id;
}

/**
 * Returns enabled logical inference models (vision | text) that have at least one usable provider channel
 */
export function selectEnabledInferenceModels(
  models: RegisteredModelSpec[],
  providers: ModelProviderSpec[],
  bindings?: ModelEndpointBinding[]
): RegisteredModelSpec[] {
  return models.filter((m) => {
    if ((m.modality !== 'vision' && m.modality !== 'text') || m.status !== 'enabled') {
      return false;
    }
    if (!bindings) return true;
    const channels = resolveChannelsForModel(m.model_id, bindings, providers);
    return channels.some((c) => c.is_usable);
  });
}

/**
 * Returns enabled logical image generation models that have at least one usable provider channel
 */
export function selectEnabledImageGenModels(
  models: RegisteredModelSpec[],
  providers: ModelProviderSpec[],
  bindings?: ModelEndpointBinding[]
): RegisteredModelSpec[] {
  return models.filter((m) => {
    if (m.modality !== 'image_gen' || m.status !== 'enabled') {
      return false;
    }
    if (!bindings) return true;
    const channels = resolveChannelsForModel(m.model_id, bindings, providers);
    return channels.some((c) => c.is_usable);
  });
}
