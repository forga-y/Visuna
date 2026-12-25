import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  BindingSupplyNature,
  ModelConnectivityProbeResult,
  ModelLifecycleStatus,
  ModelModalityType,
  ModelProviderSpec,
  ModelProviderVendor,
  ProviderDispatchStrategy,
  ProviderGatewayProtocol,
  ProviderHealthStatus,
  ProviderSupplyCategory,
  RegisteredModelSpec,
} from '../../types';
import {
  DISPATCH_STRATEGY_LABELS,
  INITIAL_MODEL_PROVIDERS,
  INITIAL_REGISTERED_MODELS,
  MODEL_MODALITY_LABELS,
  MODEL_MODALITY_SHORT_LABELS,
  MODEL_STATUS_LABELS,
  PROVIDER_CATEGORY_LABELS,
  PROVIDER_CATEGORY_SHORT_LABELS,
  PROVIDER_PROTOCOL_LABELS,
  PROVIDER_STATUS_LABELS,
  resolveActiveChannelForModel,
  resolveChannelsForModel,
  suggestUpstreamSlug,
} from '../../data';
import { AdminPageHeader } from './AdminPageHeader';
import { SegmentedControl } from '../ui';
import { HelpTooltip } from '../common/HelpTooltip';
import {
  Cpu,
  Server,
  GitBranch,
  Search,
  Plus,
  Save,
  RotateCcw,
  Activity,
  FlaskConical,
  Trash2,
  ArrowUp,
  Unlink,
  ChevronRight,
  ShieldCheck,
  Pause,
  Play,
  Pencil,
  Check,
} from 'lucide-react';

type ModelManagementTab = 'models' | 'providers' | 'routing';
type ModalityFilter = 'all' | ModelModalityType;
type ProviderCategoryFilter =
  | 'all'
  | 'official_direct'
  | 'cloud_hosted'
  | 'third_party'
  | 'private_vpc';

function formatTokenCount(tokens: number): string {
  if (!tokens || tokens <= 0) return 'N/A';
  if (tokens >= 1000000) return `${(tokens / 1048576).toFixed(0)}M`;
  if (tokens >= 1000) return `${Math.round(tokens / 1024)}K`;
  return String(tokens);
}

const PROTOCOL_SHORT_LABELS: Record<ProviderGatewayProtocol, string> = {
  google_genai_sdk: 'GenAI SDK',
  vertex_ai_gateway: 'Vertex API',
  openai_compat_rest: 'OpenAI REST',
  fal_queue_rest: 'FAL Queue',
  bfl_native_rest: 'BFL REST',
  mj_relay_proxy: 'MJ Relay',
};

const MODALITY_FILTER_OPTIONS: { id: ModalityFilter; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'vision', label: '视觉' },
  { id: 'text', label: '文本' },
  { id: 'image_gen', label: '生图' },
  { id: 'embedding', label: '向量' },
];

const PROVIDER_CATEGORY_FILTER_OPTIONS: {
  id: ProviderCategoryFilter;
  label: string;
}[] = [
  { id: 'all', label: '全部' },
  { id: 'official_direct', label: '官方' },
  { id: 'cloud_hosted', label: '云托管' },
  { id: 'third_party', label: '第三方' },
  { id: 'private_vpc', label: '私有' },
];

// Aperture 表单与控件常量：2px 直角 + 1px 发丝线 + 无投影
const FIELD_INPUT_CLASS =
  'h-9 w-full rounded-[2px] border border-border bg-background px-3 text-xs text-foreground transition-colors placeholder:text-muted-foreground hover:border-foreground/30 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10';
const FIELD_INPUT_CARD_CLASS =
  'h-9 w-full rounded-[2px] border border-border bg-card px-3 text-xs text-foreground transition-colors placeholder:text-muted-foreground hover:border-foreground/30 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10';
const COMPACT_FIELD_CLASS =
  'h-8 w-full rounded-[2px] border border-border bg-background px-2.5 text-xs text-foreground transition-colors placeholder:text-muted-foreground hover:border-foreground/30 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10';
const TEXTAREA_CLASS =
  'w-full resize-y rounded-[2px] border border-border bg-card p-2.5 text-xs leading-relaxed text-foreground transition-colors placeholder:text-muted-foreground hover:border-foreground/30 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10';
const BTN_SECONDARY_CLASS =
  'inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:border-foreground/40 hover:bg-secondary anim-press disabled:pointer-events-none disabled:opacity-50';
const BTN_PRIMARY_CLASS =
  'inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover anim-press disabled:pointer-events-none disabled:opacity-50';
const BTN_ICON_CLASS =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-border bg-card text-muted-foreground transition-colors hover:border-foreground/40 hover:bg-secondary hover:text-foreground anim-press disabled:pointer-events-none disabled:opacity-50';
const BTN_ICON_DANGER_CLASS =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-border bg-card text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive anim-press disabled:pointer-events-none disabled:opacity-50';

export const AdminModelManagement: React.FC = () => {
  const {
    modelProviders,
    registeredModels,
    modelBindings,
    defaultModelRouting,
    promptTemplates,
    promptAssets,
    addRegisteredModel,
    updateRegisteredModel,
    deleteRegisteredModel,
    addModelProvider,
    updateModelProvider,
    deleteModelProvider,
    addModelBinding,
    updateModelBinding,
    deleteModelBinding,
    promoteModelBindingPrimary,
    updateDefaultModelRouting,
    resetModelRegistryToDefault,
    probeModelConnectivity,
    openSandboxTestbed,
  } = useApp();

  const [activeTab, setActiveTab] = useState<ModelManagementTab>('models');

  // Connectivity Probe State keyed by `${model_id}::${provider_id}`
  const [probingKey, setProbingKey] = useState<string | null>(null);
  const [probeResults, setProbeResults] = useState<
    Record<string, ModelConnectivityProbeResult>
  >({});

  const handleProbeChannel = async (modelId: string, providerId: string) => {
    const key = `${modelId}::${providerId}`;
    setProbingKey(key);
    try {
      const res = await probeModelConnectivity(modelId, providerId);
      setProbeResults((prev) => ({ ...prev, [key]: res }));
    } finally {
      setProbingKey(null);
    }
  };

  // ==========================================================================
  // 1. Logical Model Catalog State (Decoupled from Providers)
  // ==========================================================================
  const [modelSearch, setModelSearch] = useState<string>('');
  const [modalityFilter, setModalityFilter] = useState<ModalityFilter>('all');
  const [selectedModelId, setSelectedModelId] = useState<string>(
    () => registeredModels[0]?.id || ''
  );

  // Editable draft for selected logical model
  const [draftDisplayName, setDraftDisplayName] = useState<string>('');
  const [draftModelIdCode, setDraftModelIdCode] = useState<string>('');
  const [draftVendorFamily, setDraftVendorFamily] = useState<string>('Google DeepMind');
  const [draftModality, setDraftModality] = useState<ModelModalityType>('vision');
  const [draftModelStatus, setDraftModelStatus] =
    useState<ModelLifecycleStatus>('enabled');
  const [draftModelDesc, setDraftModelDesc] = useState<string>('');
  const [draftContextWindow, setDraftContextWindow] = useState<number>(1048576);
  const [draftMaxOutput, setDraftMaxOutput] = useState<number>(32768);
  const [draftRecTemp, setDraftRecTemp] = useState<number>(0.35);
  const [draftRecTopP, setDraftRecTopP] = useState<number>(0.9);
  const [draftCapVision, setDraftCapVision] = useState<boolean>(true);
  const [draftCapJson, setDraftCapJson] = useState<boolean>(true);
  const [draftCapSystem, setDraftCapSystem] = useState<boolean>(true);
  const [draftCapStream, setDraftCapStream] = useState<boolean>(true);
  const [draftCapNegative, setDraftCapNegative] = useState<boolean>(false);

  // Inline Mount Channel Form under Model Detail
  const [isAddingChannelOnModel, setIsAddingChannelOnModel] = useState<boolean>(false);
  const [newChannelProviderId, setNewChannelProviderId] = useState<string>('');
  const [newChannelSlug, setNewChannelSlug] = useState<string>('');
  const [newChannelNature, setNewChannelNature] =
    useState<BindingSupplyNature>('third_party');
  const [newChannelRpm, setNewChannelRpm] = useState<number>(600);
  const [newChannelNote, setNewChannelNote] = useState<string>('弹性算力供应通道');
  const [editingSlugMap, setEditingSlugMap] = useState<Record<string, string>>({});

  const filteredModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    return registeredModels.filter((m) => {
      if (modalityFilter !== 'all' && m.modality !== modalityFilter) return false;
      if (!q) return true;
      const channels = resolveChannelsForModel(m.model_id, modelBindings, modelProviders);
      return (
        m.display_name.toLowerCase().includes(q) ||
        m.model_id.toLowerCase().includes(q) ||
        m.vendor_family.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        channels.some(
          (c) =>
            c.provider.name_zh.toLowerCase().includes(q) ||
            c.binding.upstream_model_slug.toLowerCase().includes(q)
        )
      );
    });
  }, [registeredModels, modelBindings, modelProviders, modelSearch, modalityFilter]);

  const activeModel: RegisteredModelSpec | null = useMemo(
    () =>
      registeredModels.find((m) => m.id === selectedModelId) ||
      filteredModels[0] ||
      registeredModels[0] ||
      null,
    [registeredModels, selectedModelId, filteredModels]
  );

  const activeModelChannels = useMemo(
    () =>
      activeModel
        ? resolveChannelsForModel(activeModel.model_id, modelBindings, modelProviders)
        : [],
    [activeModel, modelBindings, modelProviders]
  );

  const unmountedProvidersForActiveModel = useMemo(() => {
    if (!activeModel) return [];
    const mountedIds = new Set(activeModelChannels.map((c) => c.provider.id));
    return modelProviders.filter((p) => !mountedIds.has(p.id));
  }, [activeModel, activeModelChannels, modelProviders]);

  useEffect(() => {
    if (!activeModel) return;
    setDraftDisplayName(activeModel.display_name);
    setDraftModelIdCode(activeModel.model_id);
    setDraftVendorFamily(activeModel.vendor_family);
    setDraftModality(activeModel.modality);
    setDraftModelStatus(activeModel.status);
    setDraftModelDesc(activeModel.description);
    setDraftContextWindow(activeModel.context_window);
    setDraftMaxOutput(activeModel.max_output_tokens);
    setDraftRecTemp(activeModel.recommended_temperature);
    setDraftRecTopP(activeModel.recommended_top_p);
    setDraftCapVision(activeModel.capabilities.vision_input);
    setDraftCapJson(activeModel.capabilities.structured_output);
    setDraftCapSystem(activeModel.capabilities.system_instruction);
    setDraftCapStream(activeModel.capabilities.streaming);
    setDraftCapNegative(activeModel.capabilities.negative_prompt);
    setIsAddingChannelOnModel(false);
  }, [activeModel?.id]);

  useEffect(() => {
    if (!activeModel || !newChannelProviderId) return;
    const prov = modelProviders.find((p) => p.id === newChannelProviderId);
    if (!prov) return;
    setNewChannelSlug(suggestUpstreamSlug(activeModel, prov));
    setNewChannelNature(
      prov.category === 'official_direct'
        ? 'official'
        : prov.category === 'cloud_hosted'
        ? 'cloud_managed'
        : 'third_party'
    );
  }, [activeModel, newChannelProviderId, modelProviders]);

  const isBuiltInModel = useMemo(
    () =>
      Boolean(
        activeModel &&
          INITIAL_REGISTERED_MODELS.some((init) => init.id === activeModel.id)
      ),
    [activeModel]
  );

  const isModelDirty = useMemo(() => {
    if (!activeModel) return false;
    return (
      draftDisplayName !== activeModel.display_name ||
      draftModelIdCode !== activeModel.model_id ||
      draftVendorFamily !== activeModel.vendor_family ||
      draftModality !== activeModel.modality ||
      draftModelStatus !== activeModel.status ||
      draftModelDesc !== activeModel.description ||
      draftContextWindow !== activeModel.context_window ||
      draftMaxOutput !== activeModel.max_output_tokens ||
      draftRecTemp !== activeModel.recommended_temperature ||
      draftRecTopP !== activeModel.recommended_top_p ||
      draftCapVision !== activeModel.capabilities.vision_input ||
      draftCapJson !== activeModel.capabilities.structured_output ||
      draftCapSystem !== activeModel.capabilities.system_instruction ||
      draftCapStream !== activeModel.capabilities.streaming ||
      draftCapNegative !== activeModel.capabilities.negative_prompt
    );
  }, [
    activeModel,
    draftDisplayName,
    draftModelIdCode,
    draftVendorFamily,
    draftModality,
    draftModelStatus,
    draftModelDesc,
    draftContextWindow,
    draftMaxOutput,
    draftRecTemp,
    draftRecTopP,
    draftCapVision,
    draftCapJson,
    draftCapSystem,
    draftCapStream,
    draftCapNegative,
  ]);

  const handleSaveModel = () => {
    if (!activeModel) return;
    const inputFormats: RegisteredModelSpec['input_formats'] = ['text'];
    if (draftCapVision) inputFormats.unshift('image_inline');
    if (draftCapJson) inputFormats.push('json_schema');

    const outputFormats: RegisteredModelSpec['output_formats'] =
      draftModality === 'image_gen'
        ? ['image']
        : draftModality === 'embedding'
        ? ['float_vector']
        : draftCapJson
        ? ['json_schema', 'text']
        : ['text'];

    updateRegisteredModel(activeModel.id, {
      display_name: draftDisplayName.trim() || activeModel.display_name,
      model_id: draftModelIdCode.trim() || activeModel.model_id,
      vendor_family: draftVendorFamily.trim() || 'Custom Lab',
      modality: draftModality,
      status: draftModelStatus,
      description: draftModelDesc.trim(),
      context_window: Math.max(0, Number(draftContextWindow) || 0),
      max_output_tokens: Math.max(0, Number(draftMaxOutput) || 0),
      recommended_temperature: draftRecTemp,
      recommended_top_p: draftRecTopP,
      input_formats: inputFormats,
      output_formats: outputFormats,
      capabilities: {
        vision_input: draftCapVision,
        structured_output: draftCapJson,
        system_instruction: draftCapSystem,
        streaming: draftCapStream,
        negative_prompt: draftCapNegative,
      },
    });
  };

  const handleCreateCustomModel = () => {
    const targetModality: ModelModalityType =
      modalityFilter === 'all' ? 'vision' : modalityFilter;
    const suffix = Date.now().toString().slice(-3);
    const modelId =
      targetModality === 'image_gen'
        ? `custom-image-${suffix}`
        : `custom-model-${suffix}`;
    const created = addRegisteredModel({
      model_id: modelId,
      display_name:
        targetModality === 'image_gen'
          ? `自定义生图模型 ${suffix}`
          : targetModality === 'text'
          ? `自定义文本模型 ${suffix}`
          : `自定义视觉模型 ${suffix}`,
      vendor_family: 'Custom Lab',
      modality: targetModality,
      input_formats:
        targetModality === 'vision' ? ['image_inline', 'text'] : ['text'],
      output_formats:
        targetModality === 'image_gen' ? ['image'] : ['json_schema', 'text'],
      context_window: targetModality === 'image_gen' ? 4096 : 1048576,
      max_output_tokens: targetModality === 'image_gen' ? 0 : 32768,
      capabilities: {
        vision_input: targetModality === 'vision',
        structured_output: targetModality === 'vision' || targetModality === 'text',
        system_instruction: targetModality !== 'embedding',
        streaming: targetModality === 'vision' || targetModality === 'text',
        negative_prompt: targetModality === 'image_gen',
      },
      recommended_temperature: 0.35,
      recommended_top_p: 0.9,
      latency_tier: 'low',
      status: 'enabled',
      description: '独立注册的逻辑模型，可挂载一个或多个官方与第三方供应通道。',
      tags: ['自定义模型'],
    });
    const defaultProv =
      modelProviders.find((p) => p.supported_modalities.includes(targetModality)) ||
      modelProviders[0];
    if (defaultProv) {
      addModelBinding({
        model_id: created.model_id,
        provider_id: defaultProv.id,
        upstream_model_slug: suggestUpstreamSlug(created, defaultProv),
        supply_nature:
          defaultProv.category === 'official_direct' ? 'official' : 'third_party',
        priority: 1,
        rpm_limit: 500,
        billing_note: '默认首选通道',
        enabled: true,
      });
    }
    setSelectedModelId(created.id);
  };

  const handleOpenAddChannelForModel = () => {
    const firstAvailable = unmountedProvidersForActiveModel[0];
    if (!firstAvailable || !activeModel) return;
    setNewChannelProviderId(firstAvailable.id);
    setNewChannelSlug(suggestUpstreamSlug(activeModel, firstAvailable));
    setNewChannelNature(
      firstAvailable.category === 'official_direct'
        ? 'official'
        : firstAvailable.category === 'cloud_hosted'
        ? 'cloud_managed'
        : 'third_party'
    );
    setNewChannelRpm(600);
    setNewChannelNote('多供应商容灾通道');
    setIsAddingChannelOnModel(true);
  };

  const handleConfirmMountChannelOnModel = () => {
    if (!activeModel || !newChannelProviderId) return;
    const nextPriority = activeModelChannels.length + 1;
    addModelBinding({
      model_id: activeModel.model_id,
      provider_id: newChannelProviderId,
      upstream_model_slug: newChannelSlug.trim() || activeModel.model_id,
      supply_nature: newChannelNature,
      priority: nextPriority,
      rpm_limit: Math.max(10, Number(newChannelRpm) || 300),
      billing_note: newChannelNote.trim() || '自定义通道',
      enabled: true,
    });
    setIsAddingChannelOnModel(false);
  };

  // ==========================================================================
  // 2. Independent Provider Governance State
  // ==========================================================================
  const [providerCategoryFilter, setProviderCategoryFilter] =
    useState<ProviderCategoryFilter>('all');
  const [selectedProviderId, setSelectedProviderId] = useState<string>(
    () => modelProviders[0]?.id || ''
  );

  const [provNameZh, setProvNameZh] = useState<string>('');
  const [provNameEn, setProvNameEn] = useState<string>('');
  const [provCategory, setProvCategory] =
    useState<ProviderSupplyCategory>('third_party_aggregator');
  const [provProtocol, setProvProtocol] =
    useState<ProviderGatewayProtocol>('openai_compat_rest');
  const [provHostHint, setProvHostHint] = useState<string>('');
  const [provEndpoint, setProvEndpoint] = useState<string>('POST /api/ai/template-run');
  const [provRegion, setProvRegion] = useState<string>('global');
  const [provStatus, setProvStatus] = useState<ProviderHealthStatus>('online');
  const [provDesc, setProvDesc] = useState<string>('');
  const [provModalities, setProvModalities] = useState<ModelModalityType[]>([
    'vision',
    'text',
  ]);

  // Mount existing Logical Model onto selected Provider
  const [isMountingModelOnProvider, setIsMountingModelOnProvider] =
    useState<boolean>(false);
  const [mountTargetModelId, setMountTargetModelId] = useState<string>('');
  const [mountUpstreamSlug, setMountUpstreamSlug] = useState<string>('');
  const [mountRpm, setMountRpm] = useState<number>(600);

  const filteredProviders = useMemo(() => {
    return modelProviders.filter((p) => {
      if (providerCategoryFilter === 'all') return true;
      if (providerCategoryFilter === 'third_party') {
        return (
          p.category === 'third_party_aggregator' ||
          p.category === 'third_party_compute'
        );
      }
      return p.category === providerCategoryFilter;
    });
  }, [modelProviders, providerCategoryFilter]);

  const activeProvider: ModelProviderSpec | null = useMemo(
    () =>
      modelProviders.find((p) => p.id === selectedProviderId) ||
      filteredProviders[0] ||
      modelProviders[0] ||
      null,
    [modelProviders, selectedProviderId, filteredProviders]
  );

  const isBuiltInProvider = useMemo(
    () =>
      Boolean(
        activeProvider &&
          INITIAL_MODEL_PROVIDERS.some((init) => init.id === activeProvider.id)
      ),
    [activeProvider]
  );

  const providerMountedBindings = useMemo(() => {
    if (!activeProvider) return [];
    return modelBindings
      .filter((b) => b.provider_id === activeProvider.id)
      .map((b) => ({
        binding: b,
        model: registeredModels.find((m) => m.model_id === b.model_id),
      }))
      .filter((item): item is { binding: typeof item.binding; model: RegisteredModelSpec } =>
        Boolean(item.model)
      );
  }, [activeProvider, modelBindings, registeredModels]);

  const unmountedModelsForActiveProvider = useMemo(() => {
    if (!activeProvider) return [];
    const mountedModelIds = new Set(
      providerMountedBindings.map((item) => item.model.model_id)
    );
    return registeredModels.filter((m) => !mountedModelIds.has(m.model_id));
  }, [activeProvider, providerMountedBindings, registeredModels]);

  useEffect(() => {
    if (!activeProvider) return;
    setProvNameZh(activeProvider.name_zh);
    setProvNameEn(activeProvider.name);
    setProvCategory(activeProvider.category);
    setProvProtocol(activeProvider.protocol);
    setProvHostHint(activeProvider.upstream_host_hint);
    setProvEndpoint(activeProvider.proxy_endpoint);
    setProvRegion(activeProvider.region);
    setProvStatus(activeProvider.status);
    setProvDesc(activeProvider.description);
    setProvModalities(activeProvider.supported_modalities);
    setIsMountingModelOnProvider(false);
  }, [activeProvider?.id]);

  useEffect(() => {
    if (!activeProvider || !mountTargetModelId) return;
    const mdl = registeredModels.find((m) => m.model_id === mountTargetModelId);
    if (mdl) {
      setMountUpstreamSlug(suggestUpstreamSlug(mdl, activeProvider));
    }
  }, [activeProvider, mountTargetModelId, registeredModels]);

  const handleToggleProviderModality = (mod: ModelModalityType) => {
    setProvModalities((prev) =>
      prev.includes(mod) ? prev.filter((item) => item !== mod) : [...prev, mod]
    );
  };

  const handleSaveProvider = () => {
    if (!activeProvider) return;
    updateModelProvider(activeProvider.id, {
      name_zh: provNameZh.trim() || activeProvider.name_zh,
      name: provNameEn.trim() || activeProvider.name,
      category: provCategory,
      protocol: provProtocol,
      upstream_host_hint: provHostHint.trim() || activeProvider.upstream_host_hint,
      proxy_endpoint: provEndpoint.trim() || 'POST /api/ai/template-run',
      region: provRegion.trim() || 'global',
      status: provStatus,
      description: provDesc.trim(),
      supported_modalities:
        provModalities.length > 0 ? provModalities : ['text'],
    });
  };

  const handleCreateCustomProvider = () => {
    const suffix = Date.now().toString().slice(-3);
    const vendor: ModelProviderVendor = 'openrouter';
    const created = addModelProvider({
      vendor,
      category: 'third_party_aggregator',
      name: `Custom 3P Provider ${suffix}`,
      name_zh: `第三方算力提供商 ${suffix}`,
      protocol: 'openai_compat_rest',
      upstream_host_hint: 'https://api.third-party-llm.example/v1',
      proxy_endpoint: 'POST /api/ai/template-run',
      env_credential_key: 'THIRD_PARTY_GATEWAY_SERVER_KEY',
      supported_modalities: ['vision', 'text', 'image_gen'],
      region: 'global',
      status: 'online',
      description: '独立接入的第三方算力供应商，可承载多款逻辑模型作为主用或备份通道。',
    });
    setSelectedProviderId(created.id);
  };

  const handleOpenMountModelOnProvider = () => {
    const firstUnmounted = unmountedModelsForActiveProvider[0];
    if (!firstUnmounted || !activeProvider) return;
    setMountTargetModelId(firstUnmounted.model_id);
    setMountUpstreamSlug(suggestUpstreamSlug(firstUnmounted, activeProvider));
    setMountRpm(600);
    setIsMountingModelOnProvider(true);
  };

  const handleConfirmMountModelOnProvider = () => {
    if (!activeProvider || !mountTargetModelId) return;
    const existingForModel = resolveChannelsForModel(
      mountTargetModelId,
      modelBindings,
      modelProviders
    );
    addModelBinding({
      model_id: mountTargetModelId,
      provider_id: activeProvider.id,
      upstream_model_slug: mountUpstreamSlug.trim() || mountTargetModelId,
      supply_nature:
        activeProvider.category === 'official_direct'
          ? 'official'
          : activeProvider.category === 'cloud_hosted'
          ? 'cloud_managed'
          : 'third_party',
      priority: existingForModel.length + 1,
      rpm_limit: Math.max(10, Number(mountRpm) || 500),
      billing_note: `${activeProvider.name_zh} 供应`,
      enabled: true,
    });
    setIsMountingModelOnProvider(false);
  };

  // ==========================================================================
  // 3. Cross-Module Reference & Topology Statistics
  // ==========================================================================
  const modelUsageCounts = useMemo(() => {
    const map: Record<string, { templateCount: number; recipeCount: number }> = {};
    for (const m of registeredModels) {
      map[m.model_id] = { templateCount: 0, recipeCount: 0 };
    }
    for (const tmpl of promptTemplates) {
      const mid = tmpl.model_config.model;
      if (!map[mid]) map[mid] = { templateCount: 0, recipeCount: 0 };
      map[mid].templateCount += 1;
    }
    for (const p of promptAssets) {
      const mid = p.target_model;
      if (!map[mid]) map[mid] = { templateCount: 0, recipeCount: 0 };
      map[mid].recipeCount += 1;
    }
    return map;
  }, [registeredModels, promptTemplates, promptAssets]);

  const visionModels = useMemo(
    () =>
      registeredModels.filter(
        (m) => m.modality === 'vision' && m.status === 'enabled'
      ),
    [registeredModels]
  );
  const textAndVisionModels = useMemo(
    () =>
      registeredModels.filter(
        (m) =>
          (m.modality === 'text' || m.modality === 'vision') &&
          m.status === 'enabled'
      ),
    [registeredModels]
  );
  const imageGenModels = useMemo(
    () =>
      registeredModels.filter(
        (m) => m.modality === 'image_gen' && m.status === 'enabled'
      ),
    [registeredModels]
  );

  const renderPrimaryRouteSummary = (modelId: string) => {
    const usable = resolveChannelsForModel(modelId, modelBindings, modelProviders).filter(
      (c) => c.is_usable
    );
    const active = resolveActiveChannelForModel(
      modelId,
      modelBindings,
      modelProviders,
      null,
      defaultModelRouting.dispatch_strategy
    );
    if (!active) return '未挂载可用通道';
    return usable.length > 1
      ? `P1 ${active.provider.name_zh} · +${usable.length - 1} 备选`
      : `P1 ${active.provider.name_zh}`;
  };

  const activeModelRoutingSlotKey:
    | 'default_vision_model_id'
    | 'default_text_model_id'
    | 'default_image_gen_model_id'
    | null =
    activeModel?.modality === 'vision'
      ? 'default_vision_model_id'
      : activeModel?.modality === 'text'
      ? 'default_text_model_id'
      : activeModel?.modality === 'image_gen'
      ? 'default_image_gen_model_id'
      : null;

  const isActiveModelDefaultRoute = Boolean(
    activeModel &&
      activeModelRoutingSlotKey &&
      defaultModelRouting[activeModelRoutingSlotKey] === activeModel.model_id
  );

  const activeModelUsage = activeModel
    ? modelUsageCounts[activeModel.model_id] || { templateCount: 0, recipeCount: 0 }
    : { templateCount: 0, recipeCount: 0 };

  return (
    <div className="space-y-5 anim-console-enter">
      <AdminPageHeader
        kicker="06 · 模型管理"
        title="模型管理"
        description="独立维护逻辑模型规格、算力提供商与多通道主备调度。"
        helpSpec={{
          title: '模型与提供商解耦架构（N:M 多通道映射）',
          boundary:
            '遵循真实企业级 AI 网关规范：「逻辑模型」与「提供商」互为独立实体。同一模型可同时挂载研发原厂官方直连、云厂商托管（如 Vertex AI）与多家第三方算力平台（如 OpenRouter、FAL.ai）。',
          workflows: [
            {
              label: '模型库（逻辑模型本体 + 多通道挂载）',
              detail:
                '模型仅定义模态分类与固有能力；在模型下方挂载多条供应商通道，独立配置各家上游编码（Upstream Slug）、优先级与启停状态。',
            },
            {
              label: '提供商（独立算力网关与安全托管）',
              detail:
                '管理官方直连、云托管、第三方平台与私有化集群，查看该供应商承载的全部模型通道；所有鉴权密钥均由服务端环境变量安全托管。',
            },
            {
              label: '默认路由（跨供应商无感容灾）',
              detail:
                '业务模板只绑定逻辑模型；当首选供应商维护或限流时，网关自动切往备选通道，上层模板零改动。',
            },
          ],
          flowChain: '逻辑模型 × 独立提供商 → N:M 供应通道 → 模板管理与试验场',
        }}
        actions={
          <div className="flex max-w-full flex-wrap items-center gap-2">
            <SegmentedControl
              ariaLabel="模型管理视图切换"
              value={activeTab}
              onChange={setActiveTab}
              options={[
                {
                  id: 'models' as ModelManagementTab,
                  icon: Cpu,
                  label: (
                    <>
                      <span className="sm:hidden">模型库 {registeredModels.length}</span>
                      <span className="hidden sm:inline">模型库 ({registeredModels.length})</span>
                    </>
                  ),
                },
                {
                  id: 'providers' as ModelManagementTab,
                  icon: Server,
                  label: (
                    <>
                      <span className="sm:hidden">提供商 {modelProviders.length}</span>
                      <span className="hidden sm:inline">提供商 ({modelProviders.length})</span>
                    </>
                  ),
                },
                {
                  id: 'routing' as ModelManagementTab,
                  icon: GitBranch,
                  label: '默认路由',
                },
              ]}
            />

            <button
              type="button"
              onClick={resetModelRegistryToDefault}
              title={`恢复出厂拓扑（当前生效 ${modelBindings.filter((b) => b.enabled).length} 条供应通道）`}
              aria-label="恢复默认模型与提供商拓扑"
              className="hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/40 hover:bg-secondary hover:text-foreground anim-press sm:inline-flex"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>恢复默认</span>
            </button>
          </div>
        }
      />

      {/* =====================================================================
          TAB 1: 模型库（左侧目录 + 右侧模型工作台）
         ===================================================================== */}
      {activeTab === 'models' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[320px_minmax(0,1fr)] xl:items-start">
          {/* Left: Model Directory */}
          <aside className="min-w-0 overflow-hidden rounded-[2px] border border-border bg-card">
            <div className="space-y-3 border-b border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <h2 className="text-sm font-semibold text-foreground">逻辑模型</h2>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {filteredModels.length === registeredModels.length
                      ? `${registeredModels.length} 款`
                      : `${filteredModels.length} / ${registeredModels.length}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCreateCustomModel}
                  className={BTN_SECONDARY_CLASS}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>新建</span>
                </button>
              </div>

              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={modelSearch}
                  onChange={(e) => setModelSearch(e.target.value)}
                  placeholder="搜索模型、源厂或通道标识"
                  aria-label="搜索逻辑模型"
                  className={`${FIELD_INPUT_CLASS} pl-8`}
                />
              </div>

              <div
                role="group"
                aria-label="按模态筛选模型"
                className="flex items-center divide-x divide-border overflow-x-auto rounded-[2px] border border-border bg-background text-xs scrollbar-none"
              >
                {MODALITY_FILTER_OPTIONS.map((item) => {
                  const isActive = modalityFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setModalityFilter(item.id)}
                      className={`h-8 flex-1 shrink-0 whitespace-nowrap px-2 font-medium transition-colors ${
                        isActive
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="max-h-[300px] divide-y divide-border overflow-y-auto xl:max-h-[640px]">
              {filteredModels.length === 0 ? (
                <div className="space-y-2 p-8 text-center">
                  <p className="text-xs text-muted-foreground">未找到匹配的模型</p>
                  <button
                    type="button"
                    onClick={() => {
                      setModelSearch('');
                      setModalityFilter('all');
                    }}
                    className="text-xs font-medium text-brand-strong underline-offset-4 hover:underline"
                  >
                    清空筛选
                  </button>
                </div>
              ) : (
                filteredModels.map((mdl) => {
                  const isSelected = activeModel?.id === mdl.id;
                  const channels = resolveChannelsForModel(
                    mdl.model_id,
                    modelBindings,
                    modelProviders
                  );
                  const usableChannels = channels.filter((c) => c.is_usable);
                  const isHealthy =
                    mdl.status === 'enabled' && usableChannels.length > 0;
                  const statusNote =
                    mdl.status !== 'enabled'
                      ? MODEL_STATUS_LABELS[mdl.status]
                      : usableChannels.length === 0
                      ? '无可用通道'
                      : null;

                  return (
                    <div
                      key={mdl.id}
                      className={`relative flex items-center justify-between gap-2 px-3.5 py-2 transition-colors ${
                        isSelected ? 'bg-secondary' : 'hover:bg-secondary/50'
                      }`}
                    >
                      {isSelected && (
                        <span
                          className="absolute inset-y-2 left-0 w-0.5 bg-brand"
                          aria-hidden="true"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedModelId(mdl.id)}
                        aria-pressed={isSelected}
                        title={`${mdl.display_name} · ${mdl.model_id}`}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`truncate text-sm ${
                              isSelected
                                ? 'font-semibold text-foreground'
                                : 'font-medium text-foreground'
                            }`}
                          >
                            {mdl.display_name}
                          </span>
                        </div>

                        <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                          <span className="shrink-0">
                            {MODEL_MODALITY_SHORT_LABELS[mdl.modality]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="min-w-0 truncate">{mdl.vendor_family}</span>
                          {statusNote ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`shrink-0 ${
                                  mdl.status === 'standby' || usableChannels.length === 0
                                    ? 'text-warning'
                                    : 'text-muted-foreground'
                                }`}
                              >
                                {statusNote}
                              </span>
                            </>
                          ) : isHealthy ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="shrink-0 text-success">在线</span>
                            </>
                          ) : null}
                        </div>
                      </button>

                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                        {usableChannels.length} 通道
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right: Focused Model Workspace */}
          <section className="min-w-0 overflow-hidden rounded-[2px] border border-border bg-card">
            {activeModel ? (
              <div className="divide-y divide-border">
                {/* Model Header */}
                <div className="px-5 py-4">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="group relative max-w-md">
                        <input
                          type="text"
                          value={draftDisplayName}
                          onChange={(e) => setDraftDisplayName(e.target.value)}
                          aria-label="逻辑模型名称"
                          title="点击编辑模型显示名称"
                          className="w-full rounded-[2px] border-b border-transparent bg-transparent pb-0.5 pr-7 font-editorial text-[23px] font-normal leading-tight tracking-[-0.01em] text-foreground transition-colors hover:border-border focus:border-brand focus:outline-none"
                        />
                        <Pencil
                          className="pointer-events-none absolute right-1 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-70 group-focus-within:opacity-70"
                          aria-hidden="true"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs tabular-nums text-muted-foreground">
                        <span>{activeModel.model_id}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-sans-ui">{activeModel.vendor_family}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-sans-ui text-brand-strong">
                          {MODEL_MODALITY_SHORT_LABELS[activeModel.modality]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-sans-ui">
                          模板引用 {activeModelUsage.templateCount} · 配方 {activeModelUsage.recipeCount}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {(draftModality === 'vision' || draftModality === 'text') && (
                        <button
                          type="button"
                          onClick={() => openSandboxTestbed(null, activeModel.model_id)}
                          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-foreground/40 hover:bg-secondary anim-press"
                        >
                          <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>试验场</span>
                        </button>
                      )}

                      {!isBuiltInModel && (
                        <button
                          type="button"
                          onClick={() => deleteRegisteredModel(activeModel.id)}
                          title="删除自定义模型"
                          aria-label="删除自定义模型"
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] border border-border bg-card text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive anim-press"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleSaveModel}
                        disabled={!isModelDirty}
                        className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] px-3.5 text-xs font-medium transition-colors anim-press ${
                          isModelDirty
                            ? 'bg-primary text-primary-foreground hover:bg-primary-hover'
                            : 'cursor-not-allowed border border-border bg-secondary text-muted-foreground'
                        }`}
                      >
                        {isModelDirty ? (
                          <Save className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{isModelDirty ? '保存变更' : '已同步'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Section 1: Supply Channels */}
                <div className="space-y-3 px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <h3 className="text-xs font-semibold text-foreground">供应通道</h3>
                      <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                        {activeModelChannels.length} 条 · 按优先级容灾调度
                      </span>
                    </div>

                    {unmountedProvidersForActiveModel.length > 0 && (
                      <button
                        type="button"
                        onClick={handleOpenAddChannelForModel}
                        className={BTN_SECONDARY_CLASS}
                      >
                        <Plus className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
                        <span>挂载通道</span>
                      </button>
                    )}
                  </div>

                  {/* Inline Mount Channel Form */}
                  {isAddingChannelOnModel && (
                    <div className="-mx-5 space-y-3 border-y border-border bg-secondary/45 px-5 py-3.5">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                        <div className="space-y-1 sm:col-span-4">
                          <label
                            htmlFor="new-channel-provider"
                            className="block text-xs text-muted-foreground"
                          >
                            提供商
                          </label>
                          <select
                            id="new-channel-provider"
                            value={newChannelProviderId}
                            onChange={(e) => setNewChannelProviderId(e.target.value)}
                            aria-label="选择要挂载的提供商"
                            className={COMPACT_FIELD_CLASS}
                          >
                            {unmountedProvidersForActiveModel.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name_zh} ({PROVIDER_CATEGORY_SHORT_LABELS[p.category]})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1 sm:col-span-5">
                          <label
                            htmlFor="new-channel-slug"
                            className="block text-xs text-muted-foreground"
                          >
                            上游模型编码 (Slug)
                          </label>
                          <input
                            id="new-channel-slug"
                            type="text"
                            value={newChannelSlug}
                            onChange={(e) => setNewChannelSlug(e.target.value)}
                            placeholder="如 google/gemini-3.8-flash"
                            className={`${COMPACT_FIELD_CLASS} font-mono`}
                          />
                        </div>

                        <div className="space-y-1 sm:col-span-3">
                          <label
                            htmlFor="new-channel-rpm"
                            className="block text-xs text-muted-foreground"
                          >
                            RPM 配额
                          </label>
                          <input
                            id="new-channel-rpm"
                            type="number"
                            value={newChannelRpm}
                            onChange={(e) => setNewChannelRpm(Number(e.target.value))}
                            className={`${COMPACT_FIELD_CLASS} font-mono tabular-nums`}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setIsAddingChannelOnModel(false)}
                          className="inline-flex h-8 items-center justify-center rounded-[2px] border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmMountChannelOnModel}
                          className={BTN_PRIMARY_CLASS}
                        >
                          确认挂载
                        </button>
                      </div>
                    </div>
                  )}

                  {activeModelChannels.length === 0 ? (
                    <div className="rounded-[2px] border border-dashed border-border px-4 py-6 text-center">
                      <p className="text-xs text-muted-foreground">暂未挂载提供商通道</p>
                      {unmountedProvidersForActiveModel.length > 0 && (
                        <button
                          type="button"
                          onClick={handleOpenAddChannelForModel}
                          className="mt-2 text-xs font-medium text-brand-strong underline-offset-4 hover:underline"
                        >
                          挂载首个供应通道
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="-mx-5 divide-y divide-border/70 border-y border-border/70">
                      {activeModelChannels.map(({ binding, provider, is_usable }) => {
                        const probeKey = `${binding.model_id}::${provider.id}`;
                        const probe = probeResults[probeKey];
                        const slugDraft =
                          editingSlugMap[binding.id] ?? binding.upstream_model_slug;
                        const slugChanged = slugDraft !== binding.upstream_model_slug;
                        const isPaused = !binding.enabled;
                        const providerDegraded = provider.status === 'degraded';
                        const providerDisabled = provider.status === 'disabled';

                        return (
                          <div
                            key={binding.id}
                            className={`px-5 py-3 transition-colors hover:bg-secondary/25 ${
                              !is_usable ? 'bg-background/40' : ''
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                              {/* Priority + Provider */}
                              <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:flex-1">
                                <span
                                  className={`w-5 shrink-0 font-mono text-xs font-semibold tabular-nums ${
                                    binding.priority === 1 && is_usable
                                      ? 'text-brand-strong'
                                      : 'text-muted-foreground'
                                  }`}
                                >
                                  P{binding.priority}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedProviderId(provider.id);
                                    setActiveTab('providers');
                                  }}
                                  title={`查看提供商：${provider.name_zh}`}
                                  className="truncate text-xs font-medium text-foreground underline-offset-4 transition-colors hover:text-brand-strong hover:underline"
                                >
                                  {provider.name_zh}
                                </button>
                                <span className="shrink-0 text-[11px] text-muted-foreground">
                                  {PROVIDER_CATEGORY_SHORT_LABELS[provider.category]}
                                </span>
                                {isPaused ? (
                                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                                    已暂停
                                  </span>
                                ) : providerDegraded || providerDisabled ? (
                                  <span
                                    className={`shrink-0 font-mono text-[11px] ${
                                      providerDegraded ? 'text-warning' : 'text-muted-foreground'
                                    }`}
                                  >
                                    {PROVIDER_STATUS_LABELS[provider.status]}
                                  </span>
                                ) : null}
                              </div>

                              {/* Row Actions */}
                              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                                {binding.priority > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => promoteModelBindingPrimary(binding.id)}
                                    title="提升为 P1 首选通道"
                                    aria-label="提升为 P1 首选通道"
                                    className={BTN_SECONDARY_CLASS}
                                  >
                                    <ArrowUp
                                      className="h-3.5 w-3.5 text-brand-strong"
                                      aria-hidden="true"
                                    />
                                    <span>首选</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleProbeChannel(binding.model_id, provider.id)
                                  }
                                  disabled={probingKey === probeKey}
                                  title={
                                    probe
                                      ? `${probe.message}（${probe.checked_at}）`
                                      : '实测该供应商通道连通性与延迟'
                                  }
                                  aria-label={`测速 ${provider.name_zh}`}
                                  className={`inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] border bg-card px-2.5 text-xs font-medium transition-colors hover:bg-secondary anim-press disabled:pointer-events-none disabled:opacity-50 ${
                                    probe
                                      ? probe.reachable
                                        ? 'border-success/40 text-success'
                                        : 'border-destructive/40 text-destructive'
                                      : 'border-border text-foreground'
                                  }`}
                                >
                                  <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  <span className="font-sans-ui">
                                    {probingKey === probeKey
                                      ? '测速中'
                                      : probe
                                      ? probe.reachable
                                        ? `${probe.latency_ms}ms`
                                        : '不可达'
                                      : '测速'}
                                  </span>
                                </button>

                                {(activeModel.modality === 'vision' ||
                                  activeModel.modality === 'text') &&
                                  is_usable && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openSandboxTestbed(
                                          null,
                                          activeModel.model_id,
                                          provider.id
                                        )
                                      }
                                      title="指定此供应商通道进入试验场调试"
                                      aria-label="指定此供应商通道进入试验场调试"
                                      className={BTN_ICON_CLASS}
                                    >
                                      <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  )}

                                <button
                                  type="button"
                                  onClick={() =>
                                    updateModelBinding(binding.id, {
                                      enabled: !binding.enabled,
                                    })
                                  }
                                  title={binding.enabled ? '暂停此供应商通道' : '启用此供应商通道'}
                                  aria-label={
                                    binding.enabled ? '暂停此供应商通道' : '启用此供应商通道'
                                  }
                                  className={BTN_ICON_CLASS}
                                >
                                  {binding.enabled ? (
                                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                                  ) : (
                                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                </button>

                                {activeModelChannels.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => deleteModelBinding(binding.id)}
                                    title="解绑此提供商通道"
                                    aria-label="解绑此提供商通道"
                                    className={BTN_ICON_DANGER_CLASS}
                                  >
                                    <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Upstream Slug + Quota Note */}
                            <div className="mt-2 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-x-2 sm:pl-10">
                              <div className="flex min-w-0 items-center gap-2 sm:flex-1">
                                <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                                  Slug
                                </span>
                                <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:max-w-[340px]">
                                  <input
                                    type="text"
                                    value={slugDraft}
                                    onChange={(e) =>
                                      setEditingSlugMap((prev) => ({
                                        ...prev,
                                        [binding.id]: e.target.value,
                                      }))
                                    }
                                    title="该提供商要求的上游模型标识 (Upstream Slug)"
                                    aria-label="上游模型调用标识"
                                    className="h-8 min-w-0 flex-1 rounded-[2px] border border-transparent bg-transparent px-2 font-mono text-xs text-foreground transition-colors hover:border-border hover:bg-background focus:border-foreground focus:bg-background focus:outline-none"
                                  />
                                  {slugChanged && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateModelBinding(binding.id, {
                                          upstream_model_slug:
                                            slugDraft.trim() || binding.model_id,
                                        })
                                      }
                                      className="inline-flex h-7 shrink-0 items-center rounded-[2px] bg-primary px-2.5 text-[11px] font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
                                    >
                                      保存
                                    </button>
                                  )}
                                </div>
                              </div>
                              <span
                                className="min-w-0 truncate font-mono text-[11px] tabular-nums text-muted-foreground sm:ml-auto"
                                title={`${binding.rpm_limit} RPM${
                                  binding.billing_note ? ` · ${binding.billing_note}` : ''
                                }`}
                              >
                                {binding.rpm_limit} RPM
                                {binding.billing_note && (
                                  <span className="hidden min-[1380px]:inline">
                                    {` · ${binding.billing_note}`}
                                  </span>
                                )}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Section 2: Model Spec & Capabilities */}
                <div className="space-y-4 px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-foreground">模型规格与能力</h3>

                    {activeModelRoutingSlotKey &&
                      (isActiveModelDefaultRoute ? (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                          <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                          当前默认{MODEL_MODALITY_SHORT_LABELS[activeModel.modality]}模型
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (activeModel.modality === 'vision') {
                              updateDefaultModelRouting({
                                default_vision_model_id: activeModel.model_id,
                              });
                            } else if (activeModel.modality === 'text') {
                              updateDefaultModelRouting({
                                default_text_model_id: activeModel.model_id,
                              });
                            } else if (activeModel.modality === 'image_gen') {
                              updateDefaultModelRouting({
                                default_image_gen_model_id: activeModel.model_id,
                              });
                            }
                          }}
                          className="text-xs font-medium text-brand-strong underline-offset-4 transition-colors hover:underline"
                        >
                          设为默认{MODEL_MODALITY_SHORT_LABELS[activeModel.modality]}模型
                        </button>
                      ))}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-1">
                      <label
                        htmlFor="model-id-code"
                        className="flex items-center gap-1 text-xs text-muted-foreground"
                      >
                        <span>标准标识</span>
                        <HelpTooltip
                          title="平台标准模型标识 (Canonical ID)"
                          description="「模板管理」与业务代码统一引用的模型 ID，与各提供商的上游 Slug 解耦。"
                        />
                      </label>
                      <input
                        id="model-id-code"
                        type="text"
                        value={draftModelIdCode}
                        onChange={(e) => setDraftModelIdCode(e.target.value)}
                        aria-label="标准标识"
                        className={`${FIELD_INPUT_CLASS} font-mono`}
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="model-vendor-family"
                        className="block text-xs text-muted-foreground"
                      >
                        研发源厂
                      </label>
                      <input
                        id="model-vendor-family"
                        type="text"
                        value={draftVendorFamily}
                        onChange={(e) => setDraftVendorFamily(e.target.value)}
                        aria-label="研发源厂"
                        className={FIELD_INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="model-modality"
                        className="block text-xs text-muted-foreground"
                      >
                        模态类型
                      </label>
                      <select
                        id="model-modality"
                        value={draftModality}
                        onChange={(e) =>
                          setDraftModality(e.target.value as ModelModalityType)
                        }
                        aria-label="模态类型"
                        className={FIELD_INPUT_CLASS}
                      >
                        {(Object.keys(MODEL_MODALITY_LABELS) as ModelModalityType[]).map(
                          (mod) => (
                            <option key={mod} value={mod}>
                              {MODEL_MODALITY_SHORT_LABELS[mod]}
                            </option>
                          )
                        )}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="model-status"
                        className="block text-xs text-muted-foreground"
                      >
                        状态
                      </label>
                      <select
                        id="model-status"
                        value={draftModelStatus}
                        onChange={(e) =>
                          setDraftModelStatus(e.target.value as ModelLifecycleStatus)
                        }
                        aria-label="模型状态"
                        className={FIELD_INPUT_CLASS}
                      >
                        <option value="enabled">已启用</option>
                        <option value="standby">待命备用</option>
                        <option value="deprecated">已归档</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <span className="w-16 shrink-0 text-xs text-muted-foreground">能力开关</span>
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                      {[
                        {
                          label: '视觉输入',
                          checked: draftCapVision,
                          onChange: setDraftCapVision,
                        },
                        {
                          label: 'JSON 结构化',
                          checked: draftCapJson,
                          onChange: setDraftCapJson,
                        },
                        {
                          label: '系统指令',
                          checked: draftCapSystem,
                          onChange: setDraftCapSystem,
                        },
                        {
                          label: '流式输出',
                          checked: draftCapStream,
                          onChange: setDraftCapStream,
                        },
                        {
                          label: '负向提示词',
                          checked: draftCapNegative,
                          onChange: setDraftCapNegative,
                        },
                      ].map((cap) => (
                        <label
                          key={cap.label}
                          className="inline-flex cursor-pointer select-none items-center gap-1.5 text-foreground"
                        >
                          <input
                            type="checkbox"
                            checked={cap.checked}
                            onChange={(e) => cap.onChange(e.target.checked)}
                            className="h-3.5 w-3.5 rounded-[2px] border-border accent-primary"
                          />
                          <span>{cap.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Progressive Disclosure: Advanced Model Params */}
                <details key={activeModel.id} className="group bg-background/40">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-xs text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
                    <span className="inline-flex shrink-0 items-center gap-1.5 font-medium">
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 [details[open]_&]:rotate-90"
                        aria-hidden="true"
                      />
                      <span>高级参数与场景备注</span>
                    </span>
                    <span className="min-w-0 truncate font-mono text-[11px] tabular-nums">
                      上下文 {formatTokenCount(draftContextWindow)} · Temp{' '}
                      {draftRecTemp.toFixed(2)} · TopP {draftRecTopP.toFixed(2)}
                    </span>
                  </summary>

                  <div className="space-y-4 px-5 pb-5 pt-1">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="space-y-1">
                        <label
                          htmlFor="model-context-window"
                          className="block text-xs text-muted-foreground"
                        >
                          上下文上限 (Tokens)
                        </label>
                        <input
                          id="model-context-window"
                          type="number"
                          value={draftContextWindow}
                          onChange={(e) =>
                            setDraftContextWindow(Number(e.target.value))
                          }
                          aria-label="上下文上限 (Tokens)"
                          className={`${FIELD_INPUT_CARD_CLASS} font-mono tabular-nums`}
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="model-max-output"
                          className="block text-xs text-muted-foreground"
                        >
                          单次最大输出 (Tokens)
                        </label>
                        <input
                          id="model-max-output"
                          type="number"
                          value={draftMaxOutput}
                          onChange={(e) => setDraftMaxOutput(Number(e.target.value))}
                          aria-label="单次最大输出 (Tokens)"
                          className={`${FIELD_INPUT_CARD_CLASS} font-mono tabular-nums`}
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <label htmlFor="model-recommended-temp" className="text-muted-foreground">
                            推荐温度
                          </label>
                          <span className="font-mono tabular-nums text-foreground">
                            {draftRecTemp.toFixed(2)}
                          </span>
                        </div>
                        <input
                          id="model-recommended-temp"
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={draftRecTemp}
                          onChange={(e) => setDraftRecTemp(parseFloat(e.target.value))}
                          aria-label="推荐温度"
                          className="mt-2.5 w-full accent-primary"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <label htmlFor="model-recommended-topp" className="text-muted-foreground">
                            推荐 Top P
                          </label>
                          <span className="font-mono tabular-nums text-foreground">
                            {draftRecTopP.toFixed(2)}
                          </span>
                        </div>
                        <input
                          id="model-recommended-topp"
                          type="range"
                          min={0.1}
                          max={1}
                          step={0.05}
                          value={draftRecTopP}
                          onChange={(e) => setDraftRecTopP(parseFloat(e.target.value))}
                          aria-label="推荐 Top P"
                          className="mt-2.5 w-full accent-primary"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="model-description"
                        className="block text-xs text-muted-foreground"
                      >
                        场景备注（在模型列表悬浮提示中展示）
                      </label>
                      <textarea
                        id="model-description"
                        rows={2}
                        value={draftModelDesc}
                        onChange={(e) => setDraftModelDesc(e.target.value)}
                        aria-label="场景备注"
                        className={TEXTAREA_CLASS}
                      />
                    </div>
                  </div>
                </details>
              </div>
            ) : (
              <div className="p-12 text-center text-xs text-muted-foreground">
                请从左侧选择或新建模型
              </div>
            )}
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 2: 提供商（左侧目录 + 右侧网关工作台）
         ===================================================================== */}
      {activeTab === 'providers' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[320px_minmax(0,1fr)] xl:items-start">
          {/* Left: Provider Directory */}
          <aside className="min-w-0 overflow-hidden rounded-[2px] border border-border bg-card">
            <div className="space-y-3 border-b border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <h2 className="text-sm font-semibold text-foreground">算力提供商</h2>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {filteredProviders.length === modelProviders.length
                      ? `${modelProviders.length} 家`
                      : `${filteredProviders.length} / ${modelProviders.length}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCreateCustomProvider}
                  className={BTN_SECONDARY_CLASS}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>接入</span>
                </button>
              </div>

              <div
                role="group"
                aria-label="按供应类型筛选提供商"
                className="flex items-center divide-x divide-border overflow-x-auto rounded-[2px] border border-border bg-background text-xs scrollbar-none"
              >
                {PROVIDER_CATEGORY_FILTER_OPTIONS.map((item) => {
                  const isActive = providerCategoryFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setProviderCategoryFilter(item.id)}
                      className={`h-8 flex-1 shrink-0 whitespace-nowrap px-2 font-medium transition-colors ${
                        isActive
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="max-h-[300px] divide-y divide-border overflow-y-auto xl:max-h-[640px]">
              {filteredProviders.length === 0 ? (
                <div className="space-y-2 p-8 text-center">
                  <p className="text-xs text-muted-foreground">未找到匹配的提供商</p>
                  <button
                    type="button"
                    onClick={() => setProviderCategoryFilter('all')}
                    className="text-xs font-medium text-brand-strong underline-offset-4 hover:underline"
                  >
                    清空筛选
                  </button>
                </div>
              ) : (
                filteredProviders.map((prov) => {
                  const isSelected = activeProvider?.id === prov.id;
                  const mountedCount = modelBindings.filter(
                    (b) => b.provider_id === prov.id
                  ).length;
                  const statusNote =
                    prov.status === 'online' ? null : PROVIDER_STATUS_LABELS[prov.status];

                  return (
                    <div
                      key={prov.id}
                      className={`relative flex items-center justify-between gap-2 px-3.5 py-2 transition-colors ${
                        isSelected ? 'bg-secondary' : 'hover:bg-secondary/50'
                      }`}
                    >
                      {isSelected && (
                        <span
                          className="absolute inset-y-2 left-0 w-0.5 bg-brand"
                          aria-hidden="true"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedProviderId(prov.id)}
                        aria-pressed={isSelected}
                        title={`${prov.name_zh} · ${prov.upstream_host_hint}`}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`truncate text-sm ${
                              isSelected
                                ? 'font-semibold text-foreground'
                                : 'font-medium text-foreground'
                            }`}
                          >
                            {prov.name_zh}
                          </span>
                        </div>

                        <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                          <span className="shrink-0">
                            {PROVIDER_CATEGORY_SHORT_LABELS[prov.category]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="min-w-0 truncate font-mono">
                            {PROTOCOL_SHORT_LABELS[prov.protocol]}
                          </span>
                          {statusNote ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`shrink-0 ${
                                  prov.status === 'degraded'
                                    ? 'text-warning'
                                    : 'text-muted-foreground'
                                }`}
                              >
                                {statusNote}
                              </span>
                            </>
                          ) : (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="shrink-0 text-success">在线</span>
                            </>
                          )}
                        </div>
                      </button>

                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                        {mountedCount} 款
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right: Provider Workspace */}
          <section className="min-w-0 overflow-hidden rounded-[2px] border border-border bg-card">
            {activeProvider ? (
              <div className="divide-y divide-border">
                {/* Provider Header */}
                <div className="px-5 py-4">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-lg font-bold tracking-tight text-foreground sm:text-xl">
                          {activeProvider.name_zh}
                        </h2>
                        <HelpTooltip
                          title="服务端环境变量安全托管"
                          subtitle={`${activeProvider.env_credential_key} → ${activeProvider.proxy_endpoint}`}
                          description="客户端零密钥暴露：该提供商鉴权密钥仅保存在服务端环境变量中。切换为「降级备选」或「已停用」时，其承载的模型流量将自动切往其他在线提供商。"
                        >
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>服务端托管</span>
                          </span>
                        </HelpTooltip>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-muted-foreground">
                        <span className="font-sans-ui text-foreground">
                          {PROVIDER_CATEGORY_SHORT_LABELS[activeProvider.category]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className="max-w-[280px] truncate"
                          title={activeProvider.upstream_host_hint}
                        >
                          {activeProvider.upstream_host_hint}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{activeProvider.region}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {!isBuiltInProvider && (
                        <button
                          type="button"
                          onClick={() => deleteModelProvider(activeProvider.id)}
                          title="移除自定义提供商"
                          aria-label="移除自定义提供商"
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] border border-border bg-card text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive anim-press"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleSaveProvider}
                        className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] bg-primary px-3.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover anim-press"
                      >
                        <Save className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>保存配置</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Section 1: Mounted Logical Models */}
                <div className="space-y-3 px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <h3 className="text-xs font-semibold text-foreground">承载模型</h3>
                      <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                        {providerMountedBindings.length} 款 · 按优先级容灾调度
                      </span>
                    </div>

                    {unmountedModelsForActiveProvider.length > 0 && (
                      <button
                        type="button"
                        onClick={handleOpenMountModelOnProvider}
                        className={BTN_SECONDARY_CLASS}
                      >
                        <Plus className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
                        <span>挂载模型</span>
                      </button>
                    )}
                  </div>

                  {isMountingModelOnProvider && (
                    <div className="-mx-5 space-y-3 border-y border-border bg-muted/35 px-5 py-3.5">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                        <div className="space-y-1 sm:col-span-5">
                          <label
                            htmlFor="mount-model-target"
                            className="block text-xs text-muted-foreground"
                          >
                            逻辑模型
                          </label>
                          <select
                            id="mount-model-target"
                            value={mountTargetModelId}
                            onChange={(e) => setMountTargetModelId(e.target.value)}
                            aria-label="选择逻辑模型"
                            className={COMPACT_FIELD_CLASS}
                          >
                            {unmountedModelsForActiveProvider.map((m) => (
                              <option key={m.id} value={m.model_id}>
                                {m.display_name} ({MODEL_MODALITY_SHORT_LABELS[m.modality]})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1 sm:col-span-5">
                          <label
                            htmlFor="mount-model-slug"
                            className="block text-xs text-muted-foreground"
                          >
                            上游模型编码 (Slug)
                          </label>
                          <input
                            id="mount-model-slug"
                            type="text"
                            value={mountUpstreamSlug}
                            onChange={(e) => setMountUpstreamSlug(e.target.value)}
                            aria-label="上游模型编码 (Slug)"
                            className={`${COMPACT_FIELD_CLASS} font-mono`}
                          />
                        </div>

                        <div className="space-y-1 sm:col-span-2">
                          <label
                            htmlFor="mount-model-rpm"
                            className="block text-xs text-muted-foreground"
                          >
                            RPM
                          </label>
                          <input
                            id="mount-model-rpm"
                            type="number"
                            value={mountRpm}
                            onChange={(e) => setMountRpm(Number(e.target.value))}
                            aria-label="RPM"
                            className={`${COMPACT_FIELD_CLASS} font-mono tabular-nums`}
                          />
                        </div>
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setIsMountingModelOnProvider(false)}
                          className="inline-flex h-8 items-center justify-center rounded-[2px] border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmMountModelOnProvider}
                          className={BTN_PRIMARY_CLASS}
                        >
                          确认挂载
                        </button>
                      </div>
                    </div>
                  )}

                  {providerMountedBindings.length === 0 ? (
                    <div className="rounded-[2px] border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
                      暂未承载任何模型通道
                    </div>
                  ) : (
                    <div className="-mx-5 divide-y divide-border/70 border-y border-border/70">
                      {providerMountedBindings.map(({ binding, model }) => {
                        const probeKey = `${binding.model_id}::${activeProvider.id}`;
                        const probe = probeResults[probeKey];

                        return (
                          <div
                            key={binding.id}
                            className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-5 py-2.5 text-xs transition-colors hover:bg-secondary/25 ${
                              !binding.enabled ? 'bg-background/40' : ''
                            }`}
                          >
                            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                              <div className="flex min-w-0 items-center gap-x-2">
                                <span
                                  className={`w-5 shrink-0 font-mono text-xs font-semibold tabular-nums ${
                                    binding.priority === 1 && binding.enabled
                                      ? 'text-brand-strong'
                                      : 'text-muted-foreground'
                                  }`}
                                >
                                  P{binding.priority}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedModelId(model.id);
                                    setActiveTab('models');
                                  }}
                                  title={`查看逻辑模型：${model.display_name}`}
                                  className="truncate text-xs font-medium text-foreground underline-offset-4 transition-colors hover:text-brand-strong hover:underline"
                                >
                                  {model.display_name}
                                </button>
                                <span className="shrink-0 text-[11px] text-muted-foreground">
                                  {MODEL_MODALITY_SHORT_LABELS[model.modality]}
                                </span>
                                {!binding.enabled && (
                                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                                    已暂停
                                  </span>
                                )}
                              </div>
                              <span className="inline-flex w-full min-w-0 items-center gap-1 sm:w-auto sm:flex-1">
                                <span className="shrink-0 text-muted-foreground" aria-hidden="true">
                                  →
                                </span>
                                <code
                                  className="min-w-0 max-w-full truncate font-mono text-[11px] text-muted-foreground sm:max-w-[240px]"
                                  title={binding.upstream_model_slug}
                                >
                                  {binding.upstream_model_slug}
                                </code>
                              </span>
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleProbeChannel(binding.model_id, activeProvider.id)
                                }
                                disabled={probingKey === probeKey}
                                title={
                                  probe
                                    ? `${probe.message}（${probe.checked_at}）`
                                    : '实测该供应商通道连通性与延迟'
                                }
                                aria-label={`测速 ${model.display_name}`}
                                className={`inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] border bg-card px-2.5 text-xs font-medium transition-colors hover:bg-secondary anim-press disabled:pointer-events-none disabled:opacity-50 ${
                                  probe
                                    ? probe.reachable
                                      ? 'border-success/40 text-success'
                                      : 'border-destructive/40 text-destructive'
                                    : 'border-border text-foreground'
                                }`}
                              >
                                <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span className="font-sans-ui">
                                  {probingKey === probeKey
                                    ? '测速中'
                                    : probe
                                    ? probe.reachable
                                      ? `${probe.latency_ms}ms`
                                      : '不可达'
                                    : '测速'}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => deleteModelBinding(binding.id)}
                                title="解绑该模型"
                                aria-label="解绑该模型"
                                className={BTN_ICON_DANGER_CLASS}
                              >
                                <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Section 2: Gateway Connection Config */}
                <div className="space-y-4 px-5 py-4">
                  <h3 className="text-xs font-semibold text-foreground">网关连接配置</h3>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-1">
                      <label
                        htmlFor="provider-name-zh"
                        className="block text-xs text-muted-foreground"
                      >
                        提供商名称
                      </label>
                      <input
                        id="provider-name-zh"
                        type="text"
                        value={provNameZh}
                        onChange={(e) => setProvNameZh(e.target.value)}
                        aria-label="提供商名称"
                        className={FIELD_INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="provider-category"
                        className="block text-xs text-muted-foreground"
                      >
                        供应类型
                      </label>
                      <select
                        id="provider-category"
                        value={provCategory}
                        onChange={(e) =>
                          setProvCategory(e.target.value as ProviderSupplyCategory)
                        }
                        aria-label="供应类型"
                        className={FIELD_INPUT_CLASS}
                      >
                        {(
                          Object.keys(
                            PROVIDER_CATEGORY_LABELS
                          ) as ProviderSupplyCategory[]
                        ).map((cat) => (
                          <option key={cat} value={cat}>
                            {PROVIDER_CATEGORY_SHORT_LABELS[cat]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="provider-protocol"
                        className="block text-xs text-muted-foreground"
                      >
                        通信协议
                      </label>
                      <select
                        id="provider-protocol"
                        value={provProtocol}
                        onChange={(e) =>
                          setProvProtocol(e.target.value as ProviderGatewayProtocol)
                        }
                        aria-label="通信协议"
                        className={FIELD_INPUT_CLASS}
                      >
                        {(
                          Object.keys(
                            PROVIDER_PROTOCOL_LABELS
                          ) as ProviderGatewayProtocol[]
                        ).map((proto) => (
                          <option key={proto} value={proto}>
                            {PROTOCOL_SHORT_LABELS[proto]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="provider-status"
                        className="block text-xs text-muted-foreground"
                      >
                        在线状态
                      </label>
                      <select
                        id="provider-status"
                        value={provStatus}
                        onChange={(e) =>
                          setProvStatus(e.target.value as ProviderHealthStatus)
                        }
                        aria-label="在线状态"
                        className={FIELD_INPUT_CLASS}
                      >
                        <option value="online">在线服务</option>
                        <option value="degraded">降级备选</option>
                        <option value="disabled">已停用</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <span className="w-16 shrink-0 text-xs text-muted-foreground">支持模态</span>
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                      {(Object.keys(MODEL_MODALITY_LABELS) as ModelModalityType[]).map(
                        (mod) => (
                          <label
                            key={mod}
                            className="inline-flex cursor-pointer select-none items-center gap-1.5 text-foreground"
                          >
                            <input
                              type="checkbox"
                              checked={provModalities.includes(mod)}
                              onChange={() => handleToggleProviderModality(mod)}
                              className="h-3.5 w-3.5 rounded-[2px] border-border accent-primary"
                            />
                            <span>{MODEL_MODALITY_SHORT_LABELS[mod]}</span>
                          </label>
                        )
                      )}
                    </div>
                  </div>
                </div>

                {/* Progressive Disclosure: Endpoint, Remarks & Server-side Secret Info */}
                <details key={activeProvider.id} className="group bg-background/40">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-xs text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
                    <span className="inline-flex shrink-0 items-center gap-1.5 font-medium">
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 [details[open]_&]:rotate-90"
                        aria-hidden="true"
                      />
                      <span>端点地址与备注</span>
                    </span>
                    <span className="min-w-0 truncate font-mono text-[11px]">
                      {provHostHint} · {provRegion}
                    </span>
                  </summary>

                  <div className="space-y-4 px-5 pb-5 pt-1">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label
                          htmlFor="provider-host-hint"
                          className="block text-xs text-muted-foreground"
                        >
                          上游服务端点 (Upstream Host)
                        </label>
                        <input
                          id="provider-host-hint"
                          type="text"
                          value={provHostHint}
                          onChange={(e) => setProvHostHint(e.target.value)}
                          aria-label="上游服务端点"
                          className={`${FIELD_INPUT_CARD_CLASS} font-mono`}
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="provider-region"
                          className="block text-xs text-muted-foreground"
                        >
                          部署可用区
                        </label>
                        <input
                          id="provider-region"
                          type="text"
                          value={provRegion}
                          onChange={(e) => setProvRegion(e.target.value)}
                          aria-label="部署可用区"
                          className={`${FIELD_INPUT_CARD_CLASS} font-mono`}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="provider-description"
                        className="block text-xs text-muted-foreground"
                      >
                        提供商备注（在列表悬浮提示中展示）
                      </label>
                      <textarea
                        id="provider-description"
                        rows={2}
                        value={provDesc}
                        onChange={(e) => setProvDesc(e.target.value)}
                        aria-label="提供商备注"
                        className={TEXTAREA_CLASS}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 rounded-[2px] bg-muted/35 p-3 sm:grid-cols-2">
                      <div className="min-w-0">
                        <span className="block font-mono text-[11px] text-muted-foreground">
                          服务端凭证变量
                        </span>
                        <code className="mt-1 block truncate font-mono text-xs text-foreground">
                          {activeProvider.env_credential_key}
                        </code>
                      </div>
                      <div className="min-w-0">
                        <span className="block font-mono text-[11px] text-muted-foreground">
                          代理端点
                        </span>
                        <code className="mt-1 block truncate font-mono text-xs text-foreground">
                          {provEndpoint}
                        </code>
                      </div>
                    </div>
                  </div>
                </details>
              </div>
            ) : null}
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 3: 默认路由（调度策略 + 默认槽位 + 容灾引用矩阵）
         ===================================================================== */}
      {activeTab === 'routing' && (
        <div className="space-y-5">
          <section className="overflow-hidden rounded-[2px] border border-border bg-card">
            <div className="flex flex-col justify-between gap-3 border-b border-border px-5 py-3.5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-1.5">
                <h3 className="text-xs font-semibold text-foreground">
                  跨提供商通道调度策略
                </h3>
                <HelpTooltip
                  title="多提供商通道调度策略"
                  description="当同一逻辑模型同时挂载了官方直连、云托管与多家第三方平台时，决定网关默认如何选取生效通道。"
                  bullets={[
                    {
                      label: '默认模型槽位',
                      detail:
                        '视觉理解 / 文本推理 / 图像生成分别决定新模板与配方默认引用的逻辑模型；全局降级兜底模型在所有主用通道不可用时接管。',
                    },
                  ]}
                />
              </div>

              <select
                value={defaultModelRouting.dispatch_strategy}
                onChange={(e) =>
                  updateDefaultModelRouting({
                    dispatch_strategy: e.target.value as ProviderDispatchStrategy,
                  })
                }
                aria-label="跨提供商通道调度策略"
                className={`${FIELD_INPUT_CLASS} sm:w-[300px]`}
              >
                {(
                  Object.keys(DISPATCH_STRATEGY_LABELS) as ProviderDispatchStrategy[]
                ).map((st) => (
                  <option key={st} value={st}>
                    {DISPATCH_STRATEGY_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  id: 'route-default-vision',
                  label: '默认视觉理解模型',
                  value: defaultModelRouting.default_vision_model_id,
                  options: visionModels,
                  onChange: (val: string) =>
                    updateDefaultModelRouting({ default_vision_model_id: val }),
                },
                {
                  id: 'route-default-text',
                  label: '默认文本推理模型',
                  value: defaultModelRouting.default_text_model_id,
                  options: textAndVisionModels,
                  onChange: (val: string) =>
                    updateDefaultModelRouting({ default_text_model_id: val }),
                },
                {
                  id: 'route-default-image-gen',
                  label: '默认图像生成模型',
                  value: defaultModelRouting.default_image_gen_model_id,
                  options: imageGenModels,
                  onChange: (val: string) =>
                    updateDefaultModelRouting({ default_image_gen_model_id: val }),
                },
                {
                  id: 'route-fallback-inference',
                  label: '全局降级兜底模型',
                  value: defaultModelRouting.fallback_inference_model_id,
                  options: textAndVisionModels,
                  onChange: (val: string) =>
                    updateDefaultModelRouting({ fallback_inference_model_id: val }),
                },
              ].map((slot) => (
                <div key={slot.id} className="space-y-1.5">
                  <label
                    htmlFor={slot.id}
                    className="block text-xs font-medium text-foreground"
                  >
                    {slot.label}
                  </label>
                  <select
                    id={slot.id}
                    value={slot.value}
                    onChange={(e) => slot.onChange(e.target.value)}
                    aria-label={slot.label}
                    className={`${FIELD_INPUT_CLASS} font-mono`}
                  >
                    {slot.options.map((m) => (
                      <option key={m.id} value={m.model_id}>
                        {m.display_name}
                      </option>
                    ))}
                  </select>
                  <div
                    className="truncate text-[11px] text-muted-foreground"
                    title={renderPrimaryRouteSummary(slot.value)}
                  >
                    {renderPrimaryRouteSummary(slot.value)}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="overflow-hidden rounded-[2px] border border-border bg-card">
            <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3.5">
              <div className="flex items-center gap-1.5">
                <h3 className="text-xs font-semibold text-foreground">
                  容灾链路与引用矩阵
                </h3>
                <HelpTooltip
                  title="模型容灾链路与引用统计"
                  description="展示每款逻辑模型当前生效的 P1 → P2 → P3 跨供应商容灾顺序，以及在「模板管理」中的实际引用次数。"
                />
              </div>
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                {modelBindings.filter((b) => b.enabled).length} 条启用通道
              </span>
            </div>

            <div className="divide-y divide-border/70">
              {registeredModels.map((m) => {
                const channels = resolveChannelsForModel(
                  m.model_id,
                  modelBindings,
                  modelProviders
                ).filter((c) => c.is_usable);
                const counts = modelUsageCounts[m.model_id] || {
                  templateCount: 0,
                  recipeCount: 0,
                };

                return (
                  <div
                    key={m.id}
                    className="flex flex-col gap-2 px-5 py-3 text-xs transition-colors hover:bg-secondary/25 lg:flex-row lg:items-center lg:justify-between lg:gap-4"
                  >
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedModelId(m.id);
                          setActiveTab('models');
                        }}
                        title={`查看逻辑模型：${m.display_name}`}
                        className="w-40 shrink-0 truncate text-left text-xs font-semibold text-foreground underline-offset-4 transition-colors hover:text-brand-strong hover:underline"
                      >
                        {m.display_name}
                      </button>

                      <span className="w-16 shrink-0 text-[11px] text-brand-strong">
                        {MODEL_MODALITY_SHORT_LABELS[m.modality]}
                      </span>

                      {channels.length === 0 ? (
                        <span className="font-mono text-[11px] text-warning">无可用通道</span>
                      ) : (
                        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 font-mono text-[11px] text-muted-foreground">
                          {channels.map((c, index) => (
                            <span
                              key={c.binding.id}
                              className="inline-flex min-w-0 items-center gap-1"
                            >
                              {index > 0 && (
                                <span
                                  aria-hidden="true"
                                  className="shrink-0 text-muted-foreground/60"
                                >
                                  →
                                </span>
                              )}
                              <span
                                className={`shrink-0 ${
                                  c.binding.priority === 1
                                    ? 'font-semibold text-brand-strong'
                                    : ''
                                }`}
                              >
                                P{c.binding.priority}
                              </span>
                              <span
                                className="max-w-[200px] truncate font-sans-ui"
                                title={c.provider.name_zh}
                              >
                                {c.provider.name_zh}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-3 font-mono text-[11px] tabular-nums text-muted-foreground">
                      <span>模板 {counts.templateCount}</span>
                      <span aria-hidden="true">·</span>
                      <span>配方 {counts.recipeCount}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
