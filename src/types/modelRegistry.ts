/**
 * Decoupled Model Registry, Provider Infrastructure & N:M Supply Channel Types
 *
 * Domain Architecture Principle:
 * 1. Logical Model (`RegisteredModelSpec`): Defines WHAT the model is
 *    (origin creator, modality, capabilities, context window, recommended sampling).
 *    Completely independent of who hosts or serves its API.
 * 2. Model Provider (`ModelProviderSpec`): Defines WHO serves inference/rendering
 *    (Official 1P direct, Cloud-managed SLA, 3P Aggregator like OpenRouter,
 *    3P Visual Compute Cloud like FAL.ai/Replicate, or Private VPC cluster).
 * 3. Supply Channel Binding (`ModelEndpointBinding`): Explicit N:M junction
 *    mapping a Logical Model to one or more Providers, each with its own
 *    provider-specific `upstream_model_slug`, priority (P1/P2/P3), rate limit,
 *    and enablement state.
 */

export type ModelModalityType =
  | 'vision'      // 视觉理解多模态模型 (Image + Text -> Text / JSON)
  | 'text'        // 文本推理模型 (Text -> Text / JSON)
  | 'image_gen'   // 图像生成模型 (Prompt / Ref -> Image)
  | 'embedding';  // 向量表征模型 (Text / Image -> Vector)

export type ProviderSupplyCategory =
  | 'official_direct'        // 官方直连平台 (1P Official API)
  | 'cloud_hosted'           // 云厂商企业托管 (Vertex AI / Bedrock / Azure)
  | 'third_party_aggregator' // 第三方多模型聚合网关 (OpenRouter / SiliconFlow)
  | 'third_party_compute'    // 第三方高性能算力云 (FAL.ai / Replicate / 商业渲染节点)
  | 'private_vpc';           // 企业私有化推理集群 (vLLM / SGLang 专有集群)

export type ModelProviderVendor =
  | 'google'
  | 'vertex_cloud'
  | 'openrouter'
  | 'fal_cloud'
  | 'bfl'
  | 'midjourney'
  | 'stability'
  | 'private_vpc';

export type ProviderGatewayProtocol =
  | 'google_genai_sdk'
  | 'vertex_ai_gateway'
  | 'openai_compat_rest'
  | 'fal_queue_rest'
  | 'bfl_native_rest'
  | 'mj_relay_proxy';

export type ProviderHealthStatus = 'online' | 'degraded' | 'disabled';

export type ModelLifecycleStatus = 'enabled' | 'standby' | 'deprecated';

export type BindingSupplyNature =
  | 'official'       // 官方原生直供
  | 'cloud_managed'  // 云厂商托管契约
  | 'third_party';   // 第三方平台供应

export type ProviderDispatchStrategy =
  | 'priority_failover' // 按通道优先级自动故障转移 (P1 -> P2 -> P3)
  | 'official_first'    // 官方直连优先，第三方兜底
  | 'lowest_latency';   // 最低延迟通道优先

export type ModelInputFormat =
  | 'text'
  | 'image_inline'
  | 'image_url'
  | 'json_schema';

export type ModelOutputFormat =
  | 'text'
  | 'json_schema'
  | 'image'
  | 'float_vector';

export interface ModelCapabilities {
  vision_input: boolean;
  structured_output: boolean;
  system_instruction: boolean;
  streaming: boolean;
  negative_prompt: boolean;
}

/**
 * Entity 1: Independent Model Provider (供应商 / 算力网关基础设施)
 */
export interface ModelProviderSpec {
  id: string;
  vendor: ModelProviderVendor;
  category: ProviderSupplyCategory;
  name: string;
  name_zh: string;
  protocol: ProviderGatewayProtocol;
  /** Architectural upstream endpoint pattern (display only, called via server proxy) */
  upstream_host_hint: string;
  proxy_endpoint: string;
  /** Read-only server-side environment variable identifier (never stores raw secrets on client) */
  env_credential_key: string;
  supported_modalities: ModelModalityType[];
  region: string;
  status: ProviderHealthStatus;
  description: string;
  updated_at: string;
}

/**
 * Entity 2: Independent Logical Model Specification (逻辑模型规格本体，不绑死单一提供商)
 */
export interface RegisteredModelSpec {
  id: string;
  /** Canonical logical model identifier referenced by templates & prompt recipes */
  model_id: string;
  display_name: string;
  /** Original R&D Lab / Creator of the model weights/architecture (e.g. Google DeepMind, Black Forest Labs) */
  vendor_family: string;
  modality: ModelModalityType;
  input_formats: ModelInputFormat[];
  output_formats: ModelOutputFormat[];
  context_window: number;
  max_output_tokens: number;
  capabilities: ModelCapabilities;
  recommended_temperature: number;
  recommended_top_p: number;
  latency_tier: 'low' | 'medium' | 'high';
  status: ModelLifecycleStatus;
  description: string;
  tags: string[];
  updated_at: string;
}

/**
 * Entity 3: Explicit N:M Supply Channel Binding (模型 × 提供商 供应通道映射关系)
 * Allows one logical model to be served by Official API + Cloud SLA + multiple 3P Providers,
 * and one Provider (e.g. OpenRouter, FAL.ai) to serve many different logical models.
 */
export interface ModelEndpointBinding {
  id: string;
  /** Foreign key -> RegisteredModelSpec.model_id */
  model_id: string;
  /** Foreign key -> ModelProviderSpec.id */
  provider_id: string;
  /** Provider-specific upstream model code (e.g. 'google/gemini-3.8-flash' on OpenRouter, 'fal-ai/flux-pro/v1.1' on FAL) */
  upstream_model_slug: string;
  supply_nature: BindingSupplyNature;
  /** Dispatch order: 1 = Primary (P1), 2 = Secondary Backup (P2), 3+ = Overflow (P3) */
  priority: number;
  rpm_limit: number;
  billing_note: string;
  enabled: boolean;
  updated_at: string;
}

/**
 * Resolved runtime channel combining a binding with its live provider & logical model metadata
 */
export interface ResolvedModelChannel {
  binding: ModelEndpointBinding;
  provider: ModelProviderSpec;
  is_usable: boolean;
}

export interface DefaultModelRoutingConfig {
  default_vision_model_id: string;
  default_text_model_id: string;
  default_image_gen_model_id: string;
  fallback_inference_model_id: string;
  dispatch_strategy: ProviderDispatchStrategy;
}

export interface ModelConnectivityProbeResult {
  probe_key: string; // `${model_id}::${provider_id}`
  model_id: string;
  provider_id: string;
  provider_name: string;
  upstream_model_slug: string;
  reachable: boolean;
  execution_mode: 'live_api' | 'gateway_simulated';
  latency_ms: number;
  checked_at: string;
  server_env_key: string;
  message: string;
}
