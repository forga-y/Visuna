import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  PromptTemplate,
  PromptTemplateModality,
  PromptTemplateScope,
  PromptAsset,
  PhotoshootTemplate,
  ReplaceableVariable,
  TargetImageModel,
  VisibilityState,
} from '../../types';
import {
  INITIAL_PROMPT_TEMPLATES,
  BANNED_VAGUE_BUZZWORDS,
  PHOTOGRAPHY_CATEGORY_GROUPS,
  MODEL_MODALITY_SHORT_LABELS,
  isCustomLegacyCategory,
  resolveActiveChannelForModel,
  resolveChannelsForModel,
  selectEnabledImageGenModels,
  selectEnabledInferenceModels,
} from '../../data';
import { AdminPageHeader } from './AdminPageHeader';
import { SegmentedControl } from '../ui';
import { HelpTooltip } from '../common/HelpTooltip';
import {
  Search,
  Plus,
  Save,
  RotateCcw,
  Copy,
  Check,
  Trash2,
  SlidersHorizontal,
  FileText,
  Ruler,
  History,
  ArrowUpRight,
  ShieldAlert,
  FlaskConical,
  Braces,
  Cpu,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

type TemplateCategoryTab = 'templates' | 'prompts' | 'blueprints';
type TemplateScopeFilter = 'all' | PromptTemplateScope;

const SCOPE_LABELS: Record<PromptTemplateScope, string> = {
  rd_pipeline: '主题预研链路',
  order_character: '工单与角色定妆',
  studio_synthesis: '底片反推与转译',
};

const MODALITY_LABELS: Record<PromptTemplateModality, string> = {
  vision_and_text: '多模态(图+文)',
  structured_text: '结构化文本',
};

const STATUS_LABELS: Record<PromptTemplate['status'], string> = {
  active: '启用中',
  draft: '草稿',
  deprecated: '已停用',
};

const FALLBACK_TARGET_MODELS: TargetImageModel[] = [
  'Midjourney v6.1',
  'Flux 1.1 Pro',
  'Stable Diffusion 3.5',
  'Imagen 3',
];

function bumpPatchVersion(ver: string): string {
  const parts = ver.split('.').map((n) => parseInt(n, 10));
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
  }
  return '1.0.1';
}

function inspectJsonSchemaText(raw: string): {
  isValidJson: boolean;
  topKeys: string[];
} {
  const trimmed = raw.trim();
  if (!trimmed) return { isValidJson: false, topKeys: [] };
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { isValidJson: true, topKeys: Object.keys(parsed) };
    }
    return { isValidJson: true, topKeys: [] };
  } catch {
    return { isValidJson: false, topKeys: [] };
  }
}

function inferTemplateModality(tmpl: PromptTemplate | null): PromptTemplateModality {
  if (!tmpl) return 'structured_text';
  if (tmpl.input_modality) return tmpl.input_modality;
  if (
    tmpl.template_key === 'rd-visual-dna-extractor' ||
    tmpl.template_key === 'character-normalizer' ||
    tmpl.template_key === 'visual-reference-analyzer'
  ) {
    return 'vision_and_text';
  }
  return 'structured_text';
}

export const AdminTemplateManagement: React.FC = () => {
  const {
    promptTemplates,
    modelProviders,
    registeredModels,
    modelBindings,
    defaultModelRouting,
    addPromptTemplate,
    updatePromptTemplate,
    resetPromptTemplateToDefault,
    openSandboxTestbed,
    promptAssets,
    savePromptAsset,
    addPromptVersion,
    updatePromptAsset,
    rollbackPromptVersion,
    deletePromptAsset,
    photoshootTemplates,
    addPhotoshootTemplate,
    updatePhotoshootTemplate,
    deletePhotoshootTemplate,
    setCurrentView,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<TemplateCategoryTab>('templates');

  const enabledInferenceModels = useMemo(
    () => selectEnabledInferenceModels(registeredModels, modelProviders, modelBindings),
    [registeredModels, modelProviders, modelBindings]
  );

  const availableImageModelIds = useMemo(() => {
    const enabled = selectEnabledImageGenModels(
      registeredModels,
      modelProviders,
      modelBindings
    ).map((m) => m.model_id);
    const merged = enabled.length > 0 ? [...enabled] : [...FALLBACK_TARGET_MODELS];
    for (const p of promptAssets) {
      if (p.target_model && !merged.includes(p.target_model)) {
        merged.push(p.target_model);
      }
    }
    return merged;
  }, [registeredModels, modelProviders, modelBindings, promptAssets]);

  // ============================================================================
  // 1. Structured Prompt Templates (Instruction + I/O Schema + Model Config)
  // ============================================================================
  const [templateSearch, setTemplateSearch] = useState('');
  const [showTemplateMeta, setShowTemplateMeta] = useState(false);
  const [templateScopeFilter, setTemplateScopeFilter] = useState<TemplateScopeFilter>('all');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    () => promptTemplates[0]?.id || ''
  );

  // Editable draft for selected prompt template
  const [draftTemplateNameZh, setDraftTemplateNameZh] = useState('');
  const [draftTemplateDesc, setDraftTemplateDesc] = useState('');
  const [draftTemplateInvocation, setDraftTemplateInvocation] = useState('');
  const [draftModality, setDraftModality] =
    useState<PromptTemplateModality>('vision_and_text');
  const [draftEndpoint, setDraftEndpoint] = useState('POST /api/ai/template-run');
  const [draftSystemInst, setDraftSystemInst] = useState('');
  const [draftInputSchema, setDraftInputSchema] = useState('');
  const [draftOutputSchema, setDraftOutputSchema] = useState('');
  const [draftModel, setDraftModel] = useState<string>('gemini-3.8-flash');
  const [draftTemp, setDraftTemp] = useState<number>(0.35);
  const [draftTopP, setDraftTopP] = useState<number>(0.9);
  const [draftStatus, setDraftStatus] = useState<PromptTemplate['status']>('active');

  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    return promptTemplates.filter((t) => {
      const matchScope =
        templateScopeFilter === 'all' ||
        (t.module_scope || 'studio_synthesis') === templateScopeFilter;
      if (!matchScope) return false;
      if (!q) return true;
      return (
        t.name_zh.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.template_key.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.api_endpoint || '').toLowerCase().includes(q) ||
        (t.invocation_point || '').toLowerCase().includes(q)
      );
    });
  }, [promptTemplates, templateSearch, templateScopeFilter]);

  const activeTemplate = useMemo(
    () =>
      promptTemplates.find((t) => t.id === selectedTemplateId) ||
      filteredTemplates[0] ||
      promptTemplates[0] ||
      null,
    [promptTemplates, selectedTemplateId, filteredTemplates]
  );

  useEffect(() => {
    if (!activeTemplate) return;
    const modality = inferTemplateModality(activeTemplate);
    setDraftTemplateNameZh(activeTemplate.name_zh);
    setDraftTemplateDesc(activeTemplate.description);
    setDraftTemplateInvocation(activeTemplate.invocation_point || '工坊通用提示词模板调用');
    setDraftModality(modality);
    setDraftEndpoint(activeTemplate.api_endpoint || 'POST /api/ai/template-run');
    setDraftSystemInst(activeTemplate.system_instructions);
    setDraftInputSchema(activeTemplate.input_schema);
    setDraftOutputSchema(activeTemplate.output_schema);
    setDraftModel(activeTemplate.model_config.model || 'gemini-3.8-flash');
    setDraftTemp(activeTemplate.model_config.temperature);
    setDraftTopP(activeTemplate.model_config.topP);
    setDraftStatus(activeTemplate.status);
  }, [activeTemplate?.id]);

  const isFactoryTemplate = useMemo(
    () => Boolean(activeTemplate && INITIAL_PROMPT_TEMPLATES.some((f) => f.id === activeTemplate.id)),
    [activeTemplate]
  );

  const isTemplateDirty = useMemo(() => {
    if (!activeTemplate) return false;
    return (
      draftTemplateNameZh !== activeTemplate.name_zh ||
      draftTemplateDesc !== activeTemplate.description ||
      draftTemplateInvocation !== (activeTemplate.invocation_point || '工坊通用提示词模板调用') ||
      draftModality !== inferTemplateModality(activeTemplate) ||
      draftEndpoint !== (activeTemplate.api_endpoint || 'POST /api/ai/template-run') ||
      draftSystemInst !== activeTemplate.system_instructions ||
      draftInputSchema !== activeTemplate.input_schema ||
      draftOutputSchema !== activeTemplate.output_schema ||
      draftModel !== activeTemplate.model_config.model ||
      draftTemp !== activeTemplate.model_config.temperature ||
      draftTopP !== activeTemplate.model_config.topP ||
      draftStatus !== activeTemplate.status
    );
  }, [
    activeTemplate,
    draftTemplateNameZh,
    draftTemplateDesc,
    draftTemplateInvocation,
    draftModality,
    draftEndpoint,
    draftSystemInst,
    draftInputSchema,
    draftOutputSchema,
    draftModel,
    draftTemp,
    draftTopP,
    draftStatus,
  ]);

  const inputSchemaMeta = useMemo(
    () => inspectJsonSchemaText(draftInputSchema),
    [draftInputSchema]
  );
  const outputSchemaMeta = useMemo(
    () => inspectJsonSchemaText(draftOutputSchema),
    [draftOutputSchema]
  );

  const handleJumpToSandboxTest = () => {
    if (!activeTemplate) return;
    const firstCase = activeTemplate.test_cases?.[0];
    openSandboxTestbed({
      sourceTemplateId: activeTemplate.id,
      templateKey: activeTemplate.template_key,
      templateTitle: draftTemplateNameZh.trim() || activeTemplate.name_zh,
      inputModality: draftModality,
      systemInstructions: draftSystemInst,
      inputSchema: draftInputSchema,
      outputSchema: draftOutputSchema,
      model: draftModel,
      temperature: draftTemp,
      topP: draftTopP,
      sampleImageUrl:
        draftModality === 'vision_and_text'
          ? firstCase?.sample_image_url
          : undefined,
      sampleImageLabel:
        draftModality === 'vision_and_text' ? '示例输入图像' : undefined,
    });
  };

  const handleFormatSchemas = () => {
    let formattedAny = false;
    try {
      const parsedIn = JSON.parse(draftInputSchema);
      setDraftInputSchema(JSON.stringify(parsedIn, null, 2));
      formattedAny = true;
    } catch {
      // keep raw text if non-strict DSL
    }
    try {
      const parsedOut = JSON.parse(draftOutputSchema);
      setDraftOutputSchema(JSON.stringify(parsedOut, null, 2));
      formattedAny = true;
    } catch {
      // keep raw text if non-strict DSL
    }
    showToast(
      formattedAny
        ? '输入/输出 JSON 格式已自动对齐缩进'
        : '当前内容包含自定义说明语法，已保留原格式',
      'info'
    );
  };

  const handleSaveTemplate = () => {
    if (!activeTemplate) return;
    const instChanged =
      draftSystemInst !== activeTemplate.system_instructions ||
      draftInputSchema !== activeTemplate.input_schema ||
      draftOutputSchema !== activeTemplate.output_schema;

    updatePromptTemplate(activeTemplate.id, {
      name_zh: draftTemplateNameZh.trim() || activeTemplate.name_zh,
      description: draftTemplateDesc.trim() || activeTemplate.description,
      invocation_point: draftTemplateInvocation.trim(),
      input_modality: draftModality,
      api_endpoint: draftEndpoint.trim() || 'POST /api/ai/template-run',
      system_instructions: draftSystemInst,
      input_schema: draftInputSchema,
      output_schema: draftOutputSchema,
      status: draftStatus,
      version: instChanged ? bumpPatchVersion(activeTemplate.version) : activeTemplate.version,
      model_config: {
        ...activeTemplate.model_config,
        model: draftModel,
        temperature: draftTemp,
        topP: draftTopP,
      },
    });
  };

  const handleResetTemplate = () => {
    if (!activeTemplate) return;
    resetPromptTemplateToDefault(activeTemplate.id);
    const factory = INITIAL_PROMPT_TEMPLATES.find((f) => f.id === activeTemplate.id);
    if (factory) {
      const modality = inferTemplateModality(factory);
      setDraftTemplateNameZh(factory.name_zh);
      setDraftTemplateDesc(factory.description);
      setDraftTemplateInvocation(factory.invocation_point || '');
      setDraftModality(modality);
      setDraftEndpoint(factory.api_endpoint || 'POST /api/ai/template-run');
      setDraftSystemInst(factory.system_instructions);
      setDraftInputSchema(factory.input_schema);
      setDraftOutputSchema(factory.output_schema);
      setDraftModel(factory.model_config.model);
      setDraftTemp(factory.model_config.temperature);
      setDraftTopP(factory.model_config.topP);
      setDraftStatus(factory.status);
    }
  };

  const handleCreateCustomTemplate = () => {
    const created = addPromptTemplate({
      template_key: `custom-template-${Date.now().toString().slice(-4)}`,
      name: 'Custom Prompt Template',
      name_zh: '新建多模态提示词模板',
      module_scope: templateScopeFilter === 'all' ? 'studio_synthesis' : templateScopeFilter,
      input_modality: 'vision_and_text',
      api_endpoint: 'POST /api/ai/template-run',
      invocation_point: '自定义工坊多模态工序入口',
      description: '支持传入参考图片与补充说明，按预设指令与 JSON 契约输出光学参数。',
      system_instructions:
        '你是专业商业摄影视觉总监。请观察输入的参考图并结合模特骨相要求，输出可执行的相机焦段、光线时钟方向、明暗光比与英文执行提示词，严禁堆砌空泛形容词。',
      input_schema: JSON.stringify(
        {
          referenceImage: 'image/jpeg | image/png (Multimodal inlineData)',
          brief: 'string (拍摄诉求或重点批注)',
        },
        null,
        2
      ),
      output_schema: JSON.stringify(
        {
          cameraSetup: 'string',
          lightingRatio: 'string',
          promptEn: 'string',
        },
        null,
        2
      ),
      model_config: {
        model: defaultModelRouting.default_vision_model_id || 'gemini-3.8-flash',
        temperature: 0.4,
        topP: 0.9,
      },
      version: '1.0.0',
      status: 'active',
      test_cases: [
        {
          title: '建筑漫射窗光人像测试',
          sample_image_url: '/assets/images/visuna_ecom_model_1792313522684.jpg',
          sample_image_label: '建筑窗光成衣样图',
          input: '提取该参考图的光比与镜头焦段，适配签约模特林晓。',
          expected_output_hint: '输出具体光比、快门光圈与英文执行提示词',
        },
      ],
    });
    setSelectedTemplateId(created.id);
  };

  // ============================================================================
  // 2. Production Image Prompt Recipes (promptAssets) State
  // ============================================================================
  const [promptSearch, setPromptSearch] = useState('');
  const [promptModelFilter, setPromptModelFilter] = useState<'all' | TargetImageModel>('all');
  const [selectedPromptId, setSelectedPromptId] = useState<string>(
    () => promptAssets[0]?.id || ''
  );
  const [promptSubView, setPromptSubView] = useState<'editor' | 'versions'>('editor');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [draftPromptTitle, setDraftPromptTitle] = useState('');
  const [draftPromptBody, setDraftPromptBody] = useState('');
  const [draftNegativePrompt, setDraftNegativePrompt] = useState('');
  const [draftTargetModel, setDraftTargetModel] = useState<TargetImageModel>('Midjourney v6.1');
  const [draftVisibility, setDraftVisibility] = useState<VisibilityState>('published');
  const [draftTagsText, setDraftTagsText] = useState('');
  const [draftChangelog, setDraftChangelog] = useState('');

  const filteredPrompts = useMemo(() => {
    const q = promptSearch.trim().toLowerCase();
    return promptAssets.filter((p) => {
      const matchModel = promptModelFilter === 'all' || p.target_model === promptModelFilter;
      if (!matchModel) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        (p.photoshoot_series_title || '').toLowerCase().includes(q)
      );
    });
  }, [promptAssets, promptSearch, promptModelFilter]);

  const activePrompt: PromptAsset | null = useMemo(
    () =>
      promptAssets.find((p) => p.id === selectedPromptId) ||
      filteredPrompts[0] ||
      promptAssets[0] ||
      null,
    [promptAssets, selectedPromptId, filteredPrompts]
  );

  useEffect(() => {
    if (!activePrompt) return;
    setDraftPromptTitle(activePrompt.title);
    setDraftPromptBody(activePrompt.body);
    setDraftNegativePrompt(activePrompt.negative_prompt || '');
    setDraftTargetModel(activePrompt.target_model);
    setDraftVisibility(activePrompt.visibility);
    setDraftTagsText(activePrompt.tags.join('，'));
    setDraftChangelog('');
  }, [activePrompt?.id, activePrompt?.current_version_id]);

  const handleCreatePromptRecipe = () => {
    const created = savePromptAsset({
      title: '新建四槽位成片提示词配方',
      body: 'Editorial commercial fashion portrait, studio model with sculpted East Asian bone structure, 85mm f/1.4 medium telephoto lens, directional 3.5:1 key light at 2 o’clock, clean negative space background, natural skin pores and crisp fabric weave --ar 3:4 --style raw --v 6.1',
      negative_prompt:
        'plastic skin, airbrushed, cluttered background, readable street signs, deformed hands, watermark',
      target_model:
        defaultModelRouting.default_image_gen_model_id || 'Midjourney v6.1',
      tags: ['四槽位模板', '商业肖像', '85mm定焦'],
      visibility: 'published',
      initialChangelog: '由模板管理后台新建标准生图配方',
    });
    setSelectedPromptId(created.id);
    setPromptSubView('editor');
  };

  const handleSavePromptMetaOrVersion = () => {
    if (!activePrompt) return;
    const parsedTags = draftTagsText
      .split(/[,，、\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const bodyChanged =
      draftPromptBody.trim() !== activePrompt.body.trim() ||
      (draftNegativePrompt || '').trim() !== (activePrompt.negative_prompt || '').trim() ||
      draftTargetModel !== activePrompt.target_model;

    updatePromptAsset(activePrompt.id, {
      title: draftPromptTitle.trim() || activePrompt.title,
      visibility: draftVisibility,
      tags: parsedTags.length > 0 ? parsedTags : activePrompt.tags,
      target_model: draftTargetModel,
    });

    if (bodyChanged) {
      addPromptVersion(activePrompt.id, {
        prompt_text: draftPromptBody.trim(),
        negative_prompt: draftNegativePrompt.trim() || undefined,
        target_model: draftTargetModel,
        changelog:
          draftChangelog.trim() || `模板管理修订（适配 ${draftTargetModel}）`,
        input_snapshot: {
          character_name: activePrompt.character_name,
          series_title: activePrompt.photoshoot_series_title,
          user_brief: '模板管理中心手工校准发布',
        },
      });
      setDraftChangelog('');
    }
  };

  const handleCopyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    showToast('内容已复制到剪贴板', 'info');
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  // ============================================================================
  // 3. Shooting Rule Blueprints (photoshootTemplates + Guardrails) State
  // ============================================================================
  const [selectedBlueprintId, setSelectedBlueprintId] = useState<string>(
    () => photoshootTemplates[0]?.id || 'guardrails'
  );
  const [bpTitle, setBpTitle] = useState('');
  const [bpCategory, setBpCategory] = useState('');
  const [bpBaseRules, setBpBaseRules] = useState('');
  const [bpConstraintsText, setBpConstraintsText] = useState('');
  const [bpVariables, setBpVariables] = useState<ReplaceableVariable[]>([]);

  const activeBlueprint: PhotoshootTemplate | null = useMemo(() => {
    if (selectedBlueprintId === 'guardrails') return null;
    return (
      photoshootTemplates.find((t) => t.id === selectedBlueprintId) ||
      photoshootTemplates[0] ||
      null
    );
  }, [photoshootTemplates, selectedBlueprintId]);

  useEffect(() => {
    if (!activeBlueprint) return;
    setBpTitle(activeBlueprint.title);
    setBpCategory(activeBlueprint.category);
    setBpBaseRules(activeBlueprint.base_rules);
    setBpConstraintsText(activeBlueprint.constraints.join('\n'));
    setBpVariables(activeBlueprint.variables.map((v) => ({ ...v, options: [...v.options] })));
  }, [activeBlueprint?.id]);

  const handleCreateBlueprint = () => {
    const created = addPhotoshootTemplate({
      title: '新建商业拍摄规则母版',
      category: '品牌电商与目录画册',
      base_rules:
        '采用 50mm–85mm 标准至中长焦段，主辅光比控制在 3:1，背景保留 55% 以上干净负空间以突出服装剪裁轮廓。',
      variables: [
        {
          key: 'lighting_mood',
          label: '主光色温与反差',
          default_value: '5500K 标准柔光 3:1',
          options: ['5500K 标准柔光 3:1', '4200K 暖调斜射窗光', '6500K 清冷阴天漫射'],
          description: '预约定制时开放给客户或摄影师切换的光影选项',
        },
      ],
      constraints: [
        '严禁广角近摄造成人物面部透视变形',
        '保留天然皮肤微孔与真实面料经纬折痕',
      ],
    });
    setSelectedBlueprintId(created.id);
  };

  const handleSaveBlueprint = () => {
    if (!activeBlueprint) return;
    const constraints = bpConstraintsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    updatePhotoshootTemplate(activeBlueprint.id, {
      title: bpTitle.trim() || activeBlueprint.title,
      category: bpCategory.trim() || activeBlueprint.category,
      base_rules: bpBaseRules.trim(),
      variables: bpVariables,
      constraints,
    });
  };

  const handleAddVariableRow = () => {
    setBpVariables((prev) => [
      ...prev,
      {
        key: `var_${prev.length + 1}`,
        label: '新定制变量',
        default_value: '默认选项',
        options: ['默认选项', '备选方案 B'],
        description: '用于预约定制环节的可替换变量',
      },
    ]);
  };

  const handleUpdateVariableRow = (
    idx: number,
    patch: Partial<ReplaceableVariable> & { optionsCsv?: string }
  ) => {
    setBpVariables((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const nextOptions =
          patch.optionsCsv !== undefined
            ? patch.optionsCsv
                .split(/[,，、]+/)
                .map((s) => s.trim())
                .filter(Boolean)
            : patch.options ?? item.options;
        const { optionsCsv: _unused, ...rest } = patch;
        return {
          ...item,
          ...rest,
          options: nextOptions,
          default_value:
            rest.default_value !== undefined
              ? rest.default_value
              : nextOptions[0] || item.default_value,
        };
      })
    );
  };

  const handleRemoveVariableRow = (idx: number) => {
    setBpVariables((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-5 anim-console-enter">
      <AdminPageHeader
        kicker="04 · 模板管理"
        title="模板管理"
        description="统一维护提示词模板、生图配方与通用拍摄规则。"
        helpSpec={{
          title: '模板管理 · 三类预设资产与试验场联动',
          boundary:
            '模板管理专注于静态预设规格编写；单一推理任务的「系统指令」、「输入/输出 JSON 契约」与「推理模型」内聚在一份提示词模板中。点击右上角「沙盒测试」即可携带草稿前往独立「试验场」验证效果。',
          workflows: [
            {
              label: '提示词模板（看图反推 / 逻辑推演）',
              detail:
                '一页式封装 System Instruction + Input/Output Schema + 绑定逻辑模型与采样温度。',
            },
            {
              label: '生图配方（成片正/负向提示词）',
              detail:
                '面向已启用的图像生成模型沉淀四槽位正向提示词、负向抑制词及历史版本快照。',
            },
            {
              label: '规则与禁词（跨样册母版）',
              detail:
                '维护各摄影流派布光基准、预约阶段可替换定制变量及全站反空泛禁词黑名单。',
            },
          ],
          flowChain: '编写提示词模板 → 点击「沙盒测试」前往「试验场」验证 → 保存生效',
        }}
        actions={
          <SegmentedControl
            ariaLabel="模板管理模块切换"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              {
                id: 'templates',
                icon: SlidersHorizontal,
                label: (
                  <>
                    <span className="sm:hidden">提示词 {promptTemplates.length}</span>
                    <span className="hidden sm:inline">提示词模板 ({promptTemplates.length})</span>
                  </>
                ),
              },
              {
                id: 'prompts',
                icon: FileText,
                label: (
                  <>
                    <span className="sm:hidden">配方 {promptAssets.length}</span>
                    <span className="hidden sm:inline">生图配方 ({promptAssets.length})</span>
                  </>
                ),
              },
              {
                id: 'blueprints',
                icon: Ruler,
                label: (
                  <>
                    <span className="sm:hidden">规则 {photoshootTemplates.length}</span>
                    <span className="hidden sm:inline">规则与禁词 ({photoshootTemplates.length})</span>
                  </>
                ),
              },
            ]}
          />
        }
      />

      {/* =====================================================================
          TAB 1: 提示词模板 (Structured Prompt Template: Instruction + I/O Schema)
         ===================================================================== */}
      {activeTab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Prompt Template Directory & Scope Filter */}
          <div className="lg:col-span-4 bg-card border border-border rounded-[2px] overflow-hidden">
            <div className="p-3.5 border-b border-border space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-foreground">
                    提示词模板
                  </span>
                  <HelpTooltip glossaryKey="task_prompt_contract" />
                </div>
                <button
                  type="button"
                  onClick={handleCreateCustomTemplate}
                  className="px-2.5 py-1 rounded-[2px] bg-secondary hover:bg-secondary text-foreground text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新建</span>
                </button>
              </div>

              {/* Search */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={templateSearch}
                  onChange={(e) => setTemplateSearch(e.target.value)}
                  placeholder="搜索模板名称或标识..."
                  className="w-full h-9 pl-8 pr-3 rounded-[2px] bg-background border border-border text-xs text-foreground placeholder:text-muted-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                />
              </div>

              {/* Scope Segmented Filter */}
              <SegmentedControl
                ariaLabel="按作用域筛选模板"
                value={templateScopeFilter}
                onChange={setTemplateScopeFilter}
                className="w-full"
                options={[
                  { id: 'all', label: '全部' },
                  { id: 'rd_pipeline', label: '预研' },
                  { id: 'order_character', label: '定妆' },
                  { id: 'studio_synthesis', label: '转译' },
                ]}
              />
            </div>

            {/* Prompt Template List */}
            <div className="divide-y divide-border max-h-[280px] overflow-y-auto lg:max-h-[720px]">
              {filteredTemplates.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <p className="text-xs text-muted-foreground">
                    未找到匹配的提示词模板
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTemplateSearch('');
                      setTemplateScopeFilter('all');
                    }}
                    className="text-xs text-brand-strong hover:underline whitespace-nowrap"
                  >
                    重置筛选条件
                  </button>
                </div>
              ) : (
                filteredTemplates.map((tmpl) => {
                  const isSelected = activeTemplate?.id === tmpl.id;
                  const modality = inferTemplateModality(tmpl);
                  const scopeLabel =
                    SCOPE_LABELS[tmpl.module_scope || 'studio_synthesis'];
                  return (
                    <div
                      key={tmpl.id}
                      className={`group relative flex items-center justify-between gap-2 px-3.5 py-3 transition-colors ${ isSelected ? 'bg-secondary' : 'hover:bg-secondary/55' }`}
                    >
                      {isSelected && (
                        <span
                          className="absolute inset-y-2 left-0 w-[2px] bg-brand"
                          aria-hidden="true"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedTemplateId(tmpl.id)}
                        className="flex-1 min-w-0 text-left space-y-1"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`text-sm truncate ${ isSelected ? 'font-semibold text-foreground' : 'font-medium text-foreground' }`}
                          >
                            {tmpl.name_zh}
                          </span>
                          {tmpl.status !== 'active' && (
                            <span className="shrink-0 font-mono text-[11px] text-warning">
                              {STATUS_LABELS[tmpl.status]}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                          <span
                            className={
                              modality === 'vision_and_text'
                                ? 'text-brand-strong font-medium'
                                : 'text-foreground'
                            }
                          >
                            {MODALITY_LABELS[modality]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{scopeLabel}</span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs font-mono tabular-nums text-muted-foreground">
                          v{tmpl.version}
                        </span>
                        <HelpTooltip
                          title={tmpl.name_zh}
                          subtitle={`${tmpl.template_key} · ${STATUS_LABELS[tmpl.status]}`}
                          description={tmpl.description}
                          footerHint={
                            tmpl.invocation_point
                              ? `调用位置：${tmpl.invocation_point}`
                              : undefined
                          }
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Unified One-Sheet Prompt Template Specification */}
          <div className="lg:col-span-8 bg-card border border-border rounded-[2px] overflow-hidden">
            {activeTemplate ? (
              <div className="divide-y divide-border">
                {/* Compact Header */}
                <div className="px-5 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={draftTemplateNameZh}
                        onChange={(e) => setDraftTemplateNameZh(e.target.value)}
                        className="w-full max-w-md font-editorial text-[23px] leading-tight text-foreground bg-transparent border-b border-transparent hover:border-border focus:border-brand focus:outline-none pb-0.5"
                        aria-label="提示词模板名称"
                      />
                      <HelpTooltip
                        title={activeTemplate.name_zh}
                        subtitle={`${activeTemplate.template_key} · ${draftEndpoint}`}
                        description={draftTemplateDesc || '暂无职责备注'}
                        footerHint={
                          draftTemplateInvocation
                            ? `调用位置：${draftTemplateInvocation}`
                            : undefined
                        }
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground font-mono tabular-nums">
                      <span>{activeTemplate.template_key}</span>
                      <span aria-hidden="true">·</span>
                      <span>{draftEndpoint}</span>
                      <span aria-hidden="true">·</span>
                      <span>v{activeTemplate.version}</span>
                      {activeTemplate.module_scope === 'rd_pipeline' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => setCurrentView('admin-rd-lab')}
                            className="inline-flex items-center gap-0.5 text-brand-strong hover:underline font-sans-ui whitespace-nowrap"
                          >
                            <span>实景验证</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Separated Testbed Handoff vs Static Persistence Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleJumpToSandboxTest}
                      title="携带当前草稿前往试验场执行验证"
                      className="h-8 px-3 rounded-[2px] border border-brand/40 bg-brand/10 hover:bg-brand/15 text-brand-strong text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <FlaskConical className="w-3.5 h-3.5" />
                      <span>沙盒测试</span>
                    </button>

                    <div className="h-4 w-px bg-border hidden sm:block" aria-hidden="true" />

                    {isFactoryTemplate && (
                      <button
                        type="button"
                        onClick={handleResetTemplate}
                        className="h-8 px-2.5 rounded-[2px] border border-border hover:bg-secondary text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                        title="恢复出厂默认指令与 JSON 契约"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>重置</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleSaveTemplate}
                      disabled={!isTemplateDirty}
                      className={`h-8 px-3.5 rounded-[2px] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${ isTemplateDirty ? 'bg-primary text-primary-foreground hover:opacity-95' : 'bg-secondary text-muted-foreground cursor-not-allowed' }`}
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isTemplateDirty ? '保存模板' : '已同步'}</span>
                    </button>
                  </div>
                </div>

                {/* Section 1: Core System Instruction (Immediate Primary Focus) */}
                <div className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-foreground">
                        一、系统指令
                      </span>
                      <HelpTooltip glossaryKey="system_instruction_role" />
                    </div>

                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="font-mono tabular-nums text-xs">
                        {draftSystemInst.length} 字
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyText(activeTemplate.id, draftSystemInst)}
                        className="hover:text-foreground inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                      >
                        {copiedId === activeTemplate.id ? (
                          <Check className="w-3.5 h-3.5 text-success" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>复制</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={8}
                    value={draftSystemInst}
                    onChange={(e) => setDraftSystemInst(e.target.value)}
                    className="w-full p-3.5 rounded-[2px] bg-background border border-border font-mono text-xs leading-relaxed text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 resize-y"
                    placeholder="输入角色设定、执行步骤与输出约束..."
                  />
                </div>

                {/* Section 2: Unified Input & Output Schema Contract */}
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-foreground">
                        二、输入与输出契约
                      </span>
                      <HelpTooltip glossaryKey="schema_io_contract" />
                    </div>

                    <button
                      type="button"
                      onClick={handleFormatSchemas}
                      className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                    >
                      <Braces className="w-3.5 h-3.5" />
                      <span>格式化 JSON</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-foreground">
                          输入结构 (Input)
                        </span>
                        <span className="font-mono tabular-nums text-muted-foreground">
                          {inputSchemaMeta.isValidJson
                            ? `${inputSchemaMeta.topKeys.length} 字段`
                            : '自由文本'}
                        </span>
                      </div>
                      <textarea
                        rows={9}
                        value={draftInputSchema}
                        onChange={(e) => setDraftInputSchema(e.target.value)}
                        className="w-full p-3 rounded-[2px] bg-background border border-border font-mono text-xs leading-relaxed text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 resize-y"
                        aria-label="输入结构 Input Schema"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-foreground">
                          输出契约 (Output)
                        </span>
                        <span className="font-mono tabular-nums text-muted-foreground">
                          {outputSchemaMeta.isValidJson
                            ? `${outputSchemaMeta.topKeys.length} 字段`
                            : '自由文本'}
                        </span>
                      </div>
                      <textarea
                        rows={9}
                        value={draftOutputSchema}
                        onChange={(e) => setDraftOutputSchema(e.target.value)}
                        className="w-full p-3 rounded-[2px] bg-background border border-border font-mono text-xs leading-relaxed text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 resize-y"
                        aria-label="输出契约 Output Schema"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 3: Model & Sampling Stability */}
                <div className="p-5 bg-secondary/40 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-foreground">
                        三、推理模型与采样
                      </span>
                      <HelpTooltip glossaryKey="llm_temperature_sampling" />
                    </div>

                    <button
                      type="button"
                      onClick={() => setCurrentView('admin-models')}
                      className="text-xs text-brand-strong hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Cpu className="w-3 h-3" />
                      <span>模型管理</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="tmpl-model-select" className="text-xs text-muted-foreground block">
                        逻辑模型
                      </label>
                      <select
                        id="tmpl-model-select"
                        value={draftModel}
                        onChange={(e) => setDraftModel(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-[2px] bg-card border border-border font-mono text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                      >
                        {enabledInferenceModels.map((m) => (
                          <option key={m.id} value={m.model_id}>
                            {m.display_name} ({MODEL_MODALITY_SHORT_LABELS[m.modality]})
                          </option>
                        ))}
                        {!enabledInferenceModels.some((m) => m.model_id === draftModel) && (
                          <option value={draftModel}>{draftModel}</option>
                        )}
                      </select>
                      <div className="text-xs text-muted-foreground truncate">
                        {(() => {
                          const channels = resolveChannelsForModel(
                            draftModel,
                            modelBindings,
                            modelProviders
                          ).filter((c) => c.is_usable);
                          const primary = resolveActiveChannelForModel(
                            draftModel,
                            modelBindings,
                            modelProviders,
                            null,
                            defaultModelRouting.dispatch_strategy
                          );
                          if (!primary) return '网关自动调度';
                          return channels.length > 1
                            ? `P1 ${primary.provider.name_zh} · +${channels.length - 1} 备选`
                            : `P1 ${primary.provider.name_zh}`;
                        })()}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="temp-range" className="text-muted-foreground">
                          Temperature
                        </label>
                        <span className="font-mono tabular-nums font-medium text-foreground">
                          {draftTemp.toFixed(2)}
                        </span>
                      </div>
                      <input
                        id="temp-range"
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={draftTemp}
                        onChange={(e) => setDraftTemp(parseFloat(e.target.value))}
                        className="w-full accent-primary mt-1"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="topp-range" className="text-muted-foreground">
                          Top P
                        </label>
                        <span className="font-mono tabular-nums font-medium text-foreground">
                          {draftTopP.toFixed(2)}
                        </span>
                      </div>
                      <input
                        id="topp-range"
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={draftTopP}
                        onChange={(e) => setDraftTopP(parseFloat(e.target.value))}
                        className="w-full accent-primary mt-1"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 4: Progressive Disclosure for Auxiliary Template Metadata */}
                <div className="px-5 py-3 bg-muted/20">
                  <button
                    type="button"
                    onClick={() => setShowTemplateMeta((prev) => !prev)}
                    className="w-full flex items-center justify-between gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors py-0.5"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      {showTemplateMeta ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                      <span>模板元信息与职责备注</span>
                    </span>
                    <span className="text-xs truncate max-w-[300px]">
                      {MODALITY_LABELS[draftModality]} · {STATUS_LABELS[draftStatus]}
                    </span>
                  </button>

                  {showTemplateMeta && (
                    <div className="pt-4 pb-1 space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                        <div className="md:col-span-4 space-y-1">
                          <label className="text-xs text-muted-foreground block">
                            输入模态
                          </label>
                          <select
                            value={draftModality}
                            onChange={(e) =>
                              setDraftModality(e.target.value as PromptTemplateModality)
                            }
                            aria-label="输入模态"
                            className="w-full h-9 px-2.5 rounded-[2px] bg-card border border-border text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                          >
                            <option value="vision_and_text">多模态 (图+文)</option>
                            <option value="structured_text">结构化文本</option>
                          </select>
                        </div>

                        <div className="md:col-span-5 space-y-1">
                          <label className="text-xs text-muted-foreground block">
                            调用位置
                          </label>
                          <input
                            type="text"
                            value={draftTemplateInvocation}
                            onChange={(e) => setDraftTemplateInvocation(e.target.value)}
                            className="w-full h-9 px-2.5 rounded-[2px] bg-card border border-border text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                          />
                        </div>

                        <div className="md:col-span-3 space-y-1">
                          <label
                            htmlFor="tmpl-status-select"
                            className="text-xs text-muted-foreground block"
                          >
                            生效状态
                          </label>
                          <select
                            id="tmpl-status-select"
                            value={draftStatus}
                            onChange={(e) =>
                              setDraftStatus(
                                e.target.value as PromptTemplate['status']
                              )
                            }
                            className="w-full h-9 px-2.5 rounded-[2px] bg-card border border-border text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                          >
                            <option value="active">启用中</option>
                            <option value="draft">草稿</option>
                            <option value="deprecated">已停用</option>
                          </select>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs text-muted-foreground block">
                          职责说明（在左侧列表悬浮提示中展示）
                        </label>
                        <input
                          type="text"
                          value={draftTemplateDesc}
                          onChange={(e) => setDraftTemplateDesc(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-[2px] bg-card border border-border text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-12 text-center text-xs text-muted-foreground">
                请从左侧选择或新建一项提示词模板
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: 生图提示词配方 (Production Image Prompt Assets & Version Control)
         ===================================================================== */}
      {activeTab === 'prompts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Prompt Recipes List */}
          <div className="lg:col-span-4 bg-card border border-border rounded-[2px] overflow-hidden">
            <div className="p-4 border-b border-border space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-foreground">
                    生图提示词配方库
                  </span>
                  <HelpTooltip glossaryKey="image_recipe_asset" />
                </div>
                <button
                  type="button"
                  onClick={handleCreatePromptRecipe}
                  className="px-2.5 py-1.5 rounded-[2px] bg-secondary hover:bg-secondary text-foreground text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新建配方</span>
                </button>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={promptSearch}
                  onChange={(e) => setPromptSearch(e.target.value)}
                  placeholder="搜索配方名称、关联样册或标签..."
                  className="w-full h-9 pl-8 pr-3 rounded-[2px] bg-background border border-border text-xs text-foreground placeholder:text-muted-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                />
              </div>

              <select
                value={promptModelFilter}
                onChange={(e) =>
                  setPromptModelFilter(e.target.value as 'all' | TargetImageModel)
                }
                aria-label="按目标生图模型筛选配方"
                className="w-full h-9 px-2.5 rounded-[2px] bg-background border border-border text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
              >
                <option value="all">全部目标生图模型</option>
                {availableImageModelIds.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="divide-y divide-border max-h-[620px] overflow-y-auto">
              {filteredPrompts.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <p className="text-xs text-muted-foreground">
                    暂无匹配的生图提示词配方
                  </p>
                  <button
                    type="button"
                    onClick={handleCreatePromptRecipe}
                    className="text-xs text-brand-strong hover:underline whitespace-nowrap"
                  >
                    立即创建首条配方
                  </button>
                </div>
              ) : (
                filteredPrompts.map((item) => {
                  const isSelected = activePrompt?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`group flex items-center justify-between gap-2 px-3.5 py-3 transition-colors ${ isSelected ? 'bg-secondary' : 'hover:bg-secondary/60' }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedPromptId(item.id)}
                        className="flex-1 min-w-0 text-left space-y-1"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`text-sm truncate ${ isSelected ? 'font-semibold text-foreground' : 'font-medium text-foreground' }`}
                          >
                            {item.title}
                          </span>
                          {item.visibility !== 'published' && (
                            <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                              私有
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono truncate">
                          <span className="text-foreground">{item.target_model}</span>
                          {item.photoshoot_series_title && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate font-sans-ui">
                                {item.photoshoot_series_title.split('·')[0].trim()}
                              </span>
                            </>
                          )}
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs font-mono tabular-nums text-muted-foreground">
                          {item.versions.length} 版
                        </span>
                        <HelpTooltip
                          title={item.title}
                          subtitle={`${item.target_model} · ${
                            item.visibility === 'published' ? '公开商用' : '内部私有'
                          }`}
                          description={item.body}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Prompt Recipe Editor & Version History */}
          <div className="lg:col-span-8 bg-card border border-border rounded-[2px] overflow-hidden">
            {activePrompt ? (
              <div className="divide-y divide-border">
                <div className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0 flex-1">
                    <input
                      type="text"
                      value={draftPromptTitle}
                      onChange={(e) => setDraftPromptTitle(e.target.value)}
                      className="w-full font-display text-xl font-bold tracking-tight text-foreground bg-transparent border-b border-transparent hover:border-border focus:border-foreground focus:outline-none pb-0.5"
                      aria-label="提示词配方标题"
                    />
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground font-mono tabular-nums">
                      <span>维护人: {activePrompt.owner_name}</span>
                      <span aria-hidden="true">·</span>
                      <span>更新于 {activePrompt.updated_at}</span>
                      {activePrompt.character_name && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>绑定模特: {activePrompt.character_name}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyText(activePrompt.id, draftPromptBody)}
                      className="px-3 py-2 rounded-[2px] border border-border hover:bg-secondary text-xs font-medium text-muted-foreground hover:text-foreground flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      {copiedId === activePrompt.id ? (
                        <Check className="w-3.5 h-3.5 text-success" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>复制提示词</span>
                    </button>

                    {promptAssets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deletePromptAsset(activePrompt.id)}
                        className="p-2 rounded-[2px] border border-border hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors shrink-0"
                        title="删除此提示词配方"
                        aria-label="删除此提示词配方"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleSavePromptMetaOrVersion}
                      className="px-4 py-2 rounded-[2px] bg-primary text-primary-foreground text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-95 transition-opacity"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>保存修订</span>
                    </button>
                  </div>
                </div>

                {/* Sub-tabs: Editor vs Version History */}
                <div className="px-5 py-2.5 bg-muted/30 flex items-center justify-between gap-4 flex-wrap">
                  <SegmentedControl
                    ariaLabel="配方视图切换"
                    value={promptSubView}
                    onChange={setPromptSubView}
                    options={[
                      { id: 'editor', label: '配方正文与参数' },
                      {
                        id: 'versions',
                        icon: History,
                        label: `历史版本 (${activePrompt.versions.length})`,
                      },
                    ]}
                  />

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <select
                      value={draftTargetModel}
                      onChange={(e) =>
                        setDraftTargetModel(e.target.value as TargetImageModel)
                      }
                      aria-label="目标生图模型"
                      className="h-9 px-2.5 rounded-[2px] bg-card border border-border text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                    >
                      {availableImageModelIds.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>

                    <select
                      value={draftVisibility}
                      onChange={(e) =>
                        setDraftVisibility(e.target.value as VisibilityState)
                      }
                      aria-label="配方可见范围"
                      className="h-9 px-2.5 rounded-[2px] bg-card border border-border text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                    >
                      <option value="published">公开商用 (前台灵感库可见)</option>
                      <option value="private">工坊内部私有</option>
                    </select>
                  </div>
                </div>

                {promptSubView === 'editor' ? (
                  <div className="p-5 space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground block">
                        正向提示词
                      </label>
                      <textarea
                        rows={7}
                        value={draftPromptBody}
                        onChange={(e) => setDraftPromptBody(e.target.value)}
                        className="w-full p-3.5 rounded-[2px] bg-background border border-border font-mono text-xs leading-relaxed text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-foreground">
                          负向抑制词
                        </span>
                        <HelpTooltip glossaryKey="negative_prompt_guard" />
                      </div>
                      <textarea
                        rows={3}
                        value={draftNegativePrompt}
                        onChange={(e) => setDraftNegativePrompt(e.target.value)}
                        placeholder="plastic skin, airbrushed, deformed hands, cluttered background..."
                        className="w-full p-3 rounded-[2px] bg-background border border-border font-mono text-xs leading-relaxed text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                      <div className="space-y-1.5">
                        <label className="text-xs text-muted-foreground block">
                          检索标签（逗号分隔）
                        </label>
                        <input
                          type="text"
                          value={draftTagsText}
                          onChange={(e) => setDraftTagsText(e.target.value)}
                          className="w-full h-9 px-3 rounded-[2px] bg-background border border-border text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs text-muted-foreground flex items-center gap-1">
                          <span>修订摘要</span>
                          <HelpTooltip
                            title="版本快照机制"
                            description="修改正向提示词正文并点击保存时，将自动压入一条新的可回滚版本记录。"
                          />
                        </label>
                        <input
                          type="text"
                          value={draftChangelog}
                          onChange={(e) => setDraftChangelog(e.target.value)}
                          placeholder="如：校准 85mm 浅景深与皮肤微孔"
                          className="w-full h-9 px-3 rounded-[2px] bg-background border border-border text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {activePrompt.versions.map((ver) => {
                      const isCurrent = ver.id === activePrompt.current_version_id;
                      return (
                        <div key={ver.id} className="p-5 space-y-2">
                          <div className="flex items-center justify-between gap-4">
                            <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                              <span className="font-semibold text-foreground">
                                版本 v{ver.version_number}
                              </span>
                              <span className="text-muted-foreground">·</span>
                              <span className="text-muted-foreground">
                                {ver.target_model}
                              </span>
                              <span className="text-muted-foreground">·</span>
                              <span className="text-muted-foreground">
                                {ver.created_at}
                              </span>
                              {isCurrent && (
                                <>
                                  <span className="text-muted-foreground">·</span>
                                  <span className="text-success font-sans-ui font-medium">
                                    当前生效版本
                                  </span>
                                </>
                              )}
                            </div>

                            {!isCurrent && (
                              <button
                                type="button"
                                onClick={() =>
                                  rollbackPromptVersion(activePrompt.id, ver.id)
                                }
                                className="px-3 py-1 rounded-[2px] border border-border hover:bg-secondary text-xs font-medium text-foreground whitespace-nowrap shrink-0 transition-colors"
                              >
                                切换为此版本
                              </button>
                            )}
                          </div>

                          <p className="text-xs text-foreground">
                            修订说明：{ver.changelog}
                          </p>
                          <p className="p-3 rounded-[2px] bg-muted/35 font-mono text-xs text-muted-foreground leading-relaxed">
                            {ver.prompt_text}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-12 text-center text-xs text-muted-foreground">
                请从左侧选择或新建一条生图提示词配方
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: 拍摄规则与禁词 (Reusable Shooting Blueprints & Anti-Slop Guardrails)
         ===================================================================== */}
      {activeTab === 'blueprints' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Blueprint List + Global Guardrail Entry */}
          <div className="lg:col-span-4 bg-card border border-border rounded-[2px] overflow-hidden">
            <div className="p-3.5 border-b border-border flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-foreground">
                  规则母版
                </span>
                <HelpTooltip glossaryKey="shooting_rule_blueprint" />
              </div>
              <button
                type="button"
                onClick={handleCreateBlueprint}
                className="px-2.5 py-1 rounded-[2px] bg-secondary hover:bg-secondary text-foreground text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>新建</span>
              </button>
            </div>

            <div className="divide-y divide-border">
              {photoshootTemplates.map((tmpl) => {
                const isSelected =
                  selectedBlueprintId !== 'guardrails' &&
                  activeBlueprint?.id === tmpl.id;
                return (
                  <div
                    key={tmpl.id}
                    className={`group flex items-center justify-between gap-2 px-3.5 py-3 transition-colors ${ isSelected ? 'bg-secondary' : 'hover:bg-secondary/60' }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedBlueprintId(tmpl.id)}
                      className="flex-1 min-w-0 text-left space-y-1"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`text-sm truncate ${ isSelected ? 'font-semibold text-foreground' : 'font-medium text-foreground' }`}
                        >
                          {tmpl.title}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {tmpl.category}
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-muted-foreground">
                        {tmpl.variables.length} 变量
                      </span>
                      <HelpTooltip
                        title={tmpl.title}
                        subtitle={`${tmpl.category} · ${tmpl.constraints.length} 条硬约束`}
                        description={tmpl.base_rules}
                      />
                    </div>
                  </div>
                );
              })}

              {/* Global Anti-Slop Banned Buzzwords Guardrail Entry */}
              <div
                className={`group flex items-center justify-between gap-2 px-3.5 py-3 transition-colors ${ selectedBlueprintId === 'guardrails' ? 'bg-secondary' : 'hover:bg-secondary/60' }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedBlueprintId('guardrails')}
                  className="flex-1 min-w-0 text-left space-y-1"
                >
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-3.5 h-3.5 text-brand-strong shrink-0" />
                    <span
                      className={`text-sm truncate ${ selectedBlueprintId === 'guardrails' ? 'font-semibold text-foreground' : 'font-medium text-foreground' }`}
                    >
                      全站反空泛禁词护栏
                    </span>
                  </div>
                  <div className="pl-5 text-xs text-muted-foreground">
                    双端自动剥离黑名单
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs font-mono tabular-nums text-muted-foreground">
                    {BANNED_VAGUE_BUZZWORDS.length} 词
                  </span>
                  <HelpTooltip
                    title="全站反空泛禁词护栏"
                    description="在「主题预研」反推与「四槽位提示词编译器」输出阶段，自动扫描并剥离无光学控制力的空洞形容词。"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Blueprint Editor OR Global Guardrails */}
          <div className="lg:col-span-8 bg-card border border-border rounded-[2px] overflow-hidden">
            {selectedBlueprintId === 'guardrails' ? (
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-border pb-3.5">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
                      反空泛禁词黑名单
                    </h2>
                    <HelpTooltip
                      title="双端反空泛净化链路 (Anti-Slop Sanitizer)"
                      description="服务端与前端双重扫描剥离以下空洞形容词，确保入库提示词 100% 由物理与光学参数构成。"
                      bullets={[
                        {
                          label: '服务端拦截',
                          detail:
                            '/api/rd/extract-dna · /api/rd/derive-shots · /api/rd/trial-shoot · /api/ai/skill-run',
                        },
                        {
                          label: '客户端编译',
                          detail: 'compileFourSlotPrompt 四槽位编译器实时净化',
                        },
                      ]}
                    />
                  </div>
                  <span className="text-xs font-mono tabular-nums text-muted-foreground">
                    共 {BANNED_VAGUE_BUZZWORDS.length} 项禁词
                  </span>
                </div>

                <div className="p-4 rounded-[2px] bg-muted/35 font-mono text-xs text-foreground leading-loose">
                  {BANNED_VAGUE_BUZZWORDS.join(' / ')}
                </div>
              </div>
            ) : activeBlueprint ? (
              <div className="divide-y divide-border">
                <div className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-xs text-muted-foreground block">
                        母版名称
                      </label>
                      <input
                        type="text"
                        value={bpTitle}
                        onChange={(e) => setBpTitle(e.target.value)}
                        className="w-full h-9 px-3 rounded-[2px] bg-background border border-border text-sm font-semibold text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-muted-foreground">
                          适用流派
                        </span>
                        <HelpTooltip glossaryKey="photography_taxonomy" />
                      </div>
                      <select
                        value={bpCategory}
                        onChange={(e) => setBpCategory(e.target.value)}
                        aria-label="适用流派分类"
                        className="w-full h-9 px-3 rounded-[2px] bg-background border border-border text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                      >
                        {isCustomLegacyCategory(bpCategory) && (
                          <option value={bpCategory}>
                            {bpCategory}
                          </option>
                        )}
                        {PHOTOGRAPHY_CATEGORY_GROUPS.map((group) => (
                          <optgroup
                            key={group.groupKey}
                            label={`${group.groupLabel} · ${group.groupSubtitle}`}
                          >
                            {group.items.map((item) => (
                              <option key={item.value} value={item.value}>
                                {item.value}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 sm:pt-5">
                    {photoshootTemplates.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deletePhotoshootTemplate(activeBlueprint.id)}
                        className="p-2 rounded-[2px] border border-border hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors shrink-0"
                        title="删除此规则母版"
                        aria-label="删除此规则母版"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveBlueprint}
                      className="px-4 py-2 rounded-[2px] bg-primary text-primary-foreground text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-95 transition-opacity"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>保存母版</span>
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground block">
                      布光与构图基准
                    </label>
                    <textarea
                      rows={3}
                      value={bpBaseRules}
                      onChange={(e) => setBpBaseRules(e.target.value)}
                      className="w-full p-3 rounded-[2px] bg-background border border-border text-xs leading-relaxed text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                    />
                  </div>

                  {/* Replaceable Variables Table-Style Editor */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-foreground">
                          定制变量 ({bpVariables.length})
                        </span>
                        <HelpTooltip glossaryKey="replaceable_variables_spec" />
                      </div>
                      <button
                        type="button"
                        onClick={handleAddVariableRow}
                        className="text-xs text-brand-strong hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>添加定制变量</span>
                      </button>
                    </div>

                    {bpVariables.length === 0 ? (
                      <p className="text-xs text-muted-foreground py-3">
                        当前母版未配置动态可替换变量。
                      </p>
                    ) : (
                      <div className="-mx-5 border-y border-border/70 divide-y divide-border/70 bg-muted/25">
                        {bpVariables.map((v, idx) => (
                          <div
                            key={`${v.key}_${idx}`}
                            className="px-5 py-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                          >
                            <div className="md:col-span-3 space-y-1">
                              <span className="text-xs text-muted-foreground block">
                                变量名称
                              </span>
                              <input
                                type="text"
                                value={v.label}
                                onChange={(e) =>
                                  handleUpdateVariableRow(idx, {
                                    label: e.target.value,
                                  })
                                }
                                className="w-full h-9 px-2.5 rounded-[2px] bg-card border border-border text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                              />
                            </div>
                            <div className="md:col-span-3 space-y-1">
                              <span className="text-xs text-muted-foreground block">
                                字段键名 (Key)
                              </span>
                              <input
                                type="text"
                                value={v.key}
                                onChange={(e) =>
                                  handleUpdateVariableRow(idx, {
                                    key: e.target.value,
                                  })
                                }
                                className="w-full h-9 px-2.5 rounded-[2px] bg-card border border-border font-mono text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                              />
                            </div>
                            <div className="md:col-span-5 space-y-1">
                              <span className="text-xs text-muted-foreground block">
                                候选项列表（逗号分隔，首项为默认）
                              </span>
                              <input
                                type="text"
                                value={v.options.join('，')}
                                onChange={(e) =>
                                  handleUpdateVariableRow(idx, {
                                    optionsCsv: e.target.value,
                                  })
                                }
                                className="w-full h-9 px-2.5 rounded-[2px] bg-card border border-border text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                              />
                            </div>
                            <div className="md:col-span-1 flex justify-end">
                              <button
                                type="button"
                                onClick={() => handleRemoveVariableRow(idx)}
                                className="h-9 w-9 rounded-[2px] border border-border bg-card hover:bg-destructive/10 text-muted-foreground hover:text-destructive flex items-center justify-center transition-colors"
                                aria-label="移除变量"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Hard Constraints */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground block">
                      一致性硬约束（每行一条规则）
                    </label>
                    <textarea
                      rows={4}
                      value={bpConstraintsText}
                      onChange={(e) => setBpConstraintsText(e.target.value)}
                      placeholder="每行填写一条不可违背的光学或构图约束..."
                      className="w-full p-3 rounded-[2px] bg-background border border-border text-xs leading-relaxed text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                    />
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
