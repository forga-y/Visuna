import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { LlmInvocationRecord } from '../../types';
import {
  BINDING_SUPPLY_LABELS,
  MODEL_MODALITY_SHORT_LABELS,
  PROVIDER_CATEGORY_SHORT_LABELS,
  PROVIDER_PROTOCOL_LABELS,
  findRegisteredModelByModelId,
  resolveActiveChannelForModel,
  resolveChannelsForModel,
  selectEnabledInferenceModels,
} from '../../data';
import { AdminPageHeader } from './AdminPageHeader';
import { SegmentedControl } from '../ui';
import { HelpTooltip } from '../common/HelpTooltip';
import { SafeImage } from '../common/SafeImage';
import { ViewfinderCorners } from '../common/ViewfinderCorners';
import {
  Play,
  Upload,
  LayoutGrid,
  ClipboardPaste,
  Link2,
  ZoomIn,
  X,
  Copy,
  Check,
  Braces,
  Trash2,
  ArrowLeft,
  Save,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Cpu,
} from 'lucide-react';

type ImageIntakeMode = 'presets' | 'upload' | 'paste_url';
type DirectiveEditorTab = 'instruction' | 'schema';
type InspectorTab = 'response' | 'request' | 'validation';

interface SandboxSampleImage {
  id: string;
  title: string;
  opticalNote: string;
  imageUrl: string;
}

interface SandboxBuiltInExample {
  key: string;
  label: string;
  summary: string;
  hasDefaultImage: boolean;
  defaultImageId?: string;
  sampleInputText: string;
  jsonMode: boolean;
  temperature: number;
  topP: number;
  systemInstruction: string;
  outputSchema: string;
}

interface SandboxRunHistoryItem {
  id: string;
  timestamp: string;
  label: string;
  hasImage: boolean;
  temperature: number;
  topP: number;
  latencyMs: number;
  totalTokens: number;
  executionMode: string;
  traceCode: string;
  outputText: string;
  requestSnapshotJson: string;
  llmRecord: LlmInvocationRecord | null;
}

const SANDBOX_SAMPLE_IMAGES: SandboxSampleImage[] = [
  {
    id: 'sample_01',
    title: '示例 01 · 冷暖双色街景暗调',
    opticalNote: '50mm f/1.4 · 地面水膜反射',
    imageUrl: '/assets/images/visuna_series_cyber_oriental_1792301459995.jpg',
  },
  {
    id: 'sample_02',
    title: '示例 02 · 自然荒漠低角硬光',
    opticalNote: '100mm f/2.8 · 明暗光比 5:1',
    imageUrl: '/assets/images/visuna_series_desert_solitude_1792301462067.jpg',
  },
  {
    id: 'sample_03',
    title: '示例 03 · 慢门动态街景光轨',
    opticalNote: '35mm f/2.0 · 1/30s 追随快门',
    imageUrl: '/assets/images/visuna_series_tokyo_blur_1792301462079.jpg',
  },
  {
    id: 'sample_04',
    title: '示例 04 · 室内漫射窗光立面',
    opticalNote: '85mm f/2.0 · 柔和光比 2.5:1',
    imageUrl: '/assets/images/visuna_ecom_model_1792313522684.jpg',
  },
  {
    id: 'sample_05',
    title: '示例 05 · 标准人像正面柔光',
    opticalNote: '85mm f/1.8 · 均匀灰阶过渡',
    imageUrl: '/assets/images/visuna_character_lin_xiao_1792301462960.jpg',
  },
  {
    id: 'sample_06',
    title: '示例 06 · 侧逆硬光人像轮廓',
    opticalNote: '50mm f/2.0 · 几何折角反差',
    imageUrl: '/assets/images/visuna_character_alex_chen_1792301462785.jpg',
  },
];

const SANDBOX_BUILT_IN_EXAMPLES: SandboxBuiltInExample[] = [
  {
    key: 'sandbox-vision-optics',
    label: '示例一 · 图像光影与色彩结构反推',
    summary: '多模态（图片 + 文本）输入，按 JSON 格式输出空间层次、光源光比、色彩占比与镜头参数',
    hasDefaultImage: true,
    defaultImageId: 'sample_01',
    sampleInputText:
      '请客观拆解输入图像的前中远景空间透视、主辅光源时钟方向与明暗光比、主次色彩比例以及等效焦段光圈。',
    jsonMode: true,
    temperature: 0.3,
    topP: 0.9,
    systemInstruction: `你是客观严谨的视觉光学分析专家。请观察输入的参考图像并结合文本要求，拆解画面的物理光影与镜头结构。
分析原则：
1. 仅输出可量化、可验证的构图比例、光源方向、色温反差与镜头焦段参数；
2. 禁止堆砌无物理指向的主观赞美形容词；
3. 严格按照指定的输出 JSON 键名返回合法 JSON 对象。`,
    outputSchema: JSON.stringify(
      {
        scene_layers: 'string (前/中/远景空间层次与留白比例)',
        lighting_setup: 'string (主辅光方向、色温差与明暗光比)',
        color_distribution: 'string (主色/辅色/点缀色配比关系)',
        camera_optics: 'string (等效焦段、光圈景深与快门特征)',
      },
      null,
      2
    ),
  },
  {
    key: 'sandbox-portrait-traits',
    label: '示例二 · 人物几何特征与材质肌理识别',
    summary: '多模态（图片 + 文本）输入，提取画面主体轮廓几何、受光过渡与微观表面质感',
    hasDefaultImage: true,
    defaultImageId: 'sample_05',
    sampleInputText:
      '请识别画面中人物的面部几何骨骼特征、面部受光反差比以及皮肤与织物的微观物理纹理。',
    jsonMode: true,
    temperature: 0.25,
    topP: 0.9,
    systemInstruction: `你是计算机视觉与光学质感解析助手。请针对输入的人像样本提取客观几何特征与表面材质细节。
要求：
1. 区分照明环境色偏与固有肤色，准确描述面部受光过渡；
2. 客观记录织物经纬、皮肤纹理与焦点锐度特征；
3. 严格输出符合契约的 JSON 结构。`,
    outputSchema: JSON.stringify(
      {
        facial_geometry: 'string (面部轮廓线、折角与五官比例特征)',
        light_contrast: 'string (受光角度与阴影过渡光比)',
        surface_texture: 'string (皮肤与服装织物的微观表面质感)',
        objective_tags: ['string (客观视觉特征短词)'],
      },
      null,
      2
    ),
  },
  {
    key: 'sandbox-multi-angle',
    label: '示例三 · 结构化参数多景别推演',
    summary: '纯文本 / JSON 参数输入（无需传图），基于给定光线环境推演远、中、近三组镜头参数',
    hasDefaultImage: false,
    sampleInputText: JSON.stringify(
      {
        ambient_light: '北向柔光窗，色温 5200K，主辅光比 2.5:1',
        space_material: '浅米灰微水泥墙面，60% 留白负空间',
        subject_wardrobe: '粗纺原麻廓形外套',
      },
      null,
      2
    ),
    jsonMode: true,
    temperature: 0.4,
    topP: 0.9,
    systemInstruction: `你是光学镜头调度推演引擎。请在不改变输入环境光线色温与空间材质的前提下，仅通过改变相机距离、焦段与光圈景深，推演全景、中景与微距特写三组物理自洽的镜头方案。`,
    outputSchema: JSON.stringify(
      {
        wide_view: 'string (全景焦段、机位高度与空间占比说明)',
        medium_view: 'string (中景焦段、半身构图与光比聚焦点)',
        close_up_view: 'string (微距特写焦段、浅景深与材质细节焦点)',
      },
      null,
      2
    ),
  },
  {
    key: 'sandbox-freeform',
    label: '示例四 · 自由指令空白调试',
    summary: '自定义任意系统指令、可选图片与文本输入，支持切换 JSON 模式或自由文本返回',
    hasDefaultImage: false,
    sampleInputText: '请简要分析这段摄影布光方案的可执行性：使用单盏 120cm 八角柔光箱置于人物左前 45 度，右侧放置黑旗吸光以拉大暗部反差。',
    jsonMode: false,
    temperature: 0.5,
    topP: 0.95,
    systemInstruction:
      '你是严谨的光学与影像技术顾问。请直接针对用户输入给出清晰、客观、结构分明的技术评估与改进建议。',
    outputSchema: '',
  },
];

function parseSchemaKeys(raw: string): { isValidJson: boolean; topKeys: string[] } {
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

export const AdminSandboxTestbed: React.FC = () => {
  const {
    promptTemplates,
    modelProviders,
    registeredModels,
    modelBindings,
    defaultModelRouting,
    executePromptTemplate,
    updatePromptTemplate,
    sandboxHandoff,
    sandboxPreferredModelId,
    sandboxPreferredProviderId,
    clearSandboxHandoff,
    setCurrentView,
    showToast,
  } = useApp();

  const enabledInferenceModels = useMemo(
    () => selectEnabledInferenceModels(registeredModels, modelProviders, modelBindings),
    [registeredModels, modelProviders, modelBindings]
  );

  // Active example or loaded template key
  const [selectedPresetKey, setSelectedPresetKey] = useState<string>(
    SANDBOX_BUILT_IN_EXAMPLES[0].key
  );
  const [activeTemplateKey, setActiveTemplateKey] = useState<string>(
    SANDBOX_BUILT_IN_EXAMPLES[0].key
  );

  // Image Intake State (Parity with RdReferenceIntakePanel: Presets / Upload / Paste & URL / DragDrop / Lightbox)
  const [intakeMode, setIntakeMode] = useState<ImageIntakeMode>('presets');
  const [referenceImageUrl, setReferenceImageUrl] = useState<string>(
    SANDBOX_SAMPLE_IMAGES[0].imageUrl
  );
  const [referenceImageLabel, setReferenceImageLabel] = useState<string>(
    SANDBOX_SAMPLE_IMAGES[0].title
  );
  const [urlInput, setUrlInput] = useState<string>('');
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Prompt, Logical Model & Decoupled Provider Channel State
  const [inputText, setInputText] = useState<string>(
    SANDBOX_BUILT_IN_EXAMPLES[0].sampleInputText
  );
  const [directiveTab, setDirectiveTab] = useState<DirectiveEditorTab>('instruction');
  const [systemInstruction, setSystemInstruction] = useState<string>(
    SANDBOX_BUILT_IN_EXAMPLES[0].systemInstruction
  );
  const [outputSchema, setOutputSchema] = useState<string>(
    SANDBOX_BUILT_IN_EXAMPLES[0].outputSchema
  );
  const [jsonMode, setJsonMode] = useState<boolean>(true);
  const [modelName, setModelName] = useState<string>(
    () => defaultModelRouting.default_vision_model_id || 'gemini-3.8-flash'
  );
  const [selectedProviderChannelId, setSelectedProviderChannelId] =
    useState<string>('auto');
  const [temperature, setTemperature] = useState<number>(0.3);
  const [topP, setTopP] = useState<number>(0.9);

  // Runtime Execution & Inspector State
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [mobilePane, setMobilePane] = useState<'input' | 'output'>('input');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('request');
  const [outputText, setOutputText] = useState<string | null>(null);
  const [activeLlmRecord, setActiveLlmRecord] = useState<LlmInvocationRecord | null>(null);
  const [runHistory, setRunHistory] = useState<SandboxRunHistoryItem[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Apply preferred model & optional specific provider channel if user jumped from 模型管理
  useEffect(() => {
    if (!sandboxPreferredModelId) return;
    setModelName(sandboxPreferredModelId);
    setSelectedProviderChannelId(sandboxPreferredProviderId || 'auto');
    const matchedModel = findRegisteredModelByModelId(
      registeredModels,
      sandboxPreferredModelId
    );
    if (matchedModel) {
      setTemperature(matchedModel.recommended_temperature);
      setTopP(matchedModel.recommended_top_p);
      if (!matchedModel.capabilities.vision_input) {
        const textPreset = SANDBOX_BUILT_IN_EXAMPLES[2];
        setSelectedPresetKey(textPreset.key);
        setActiveTemplateKey(textPreset.key);
        setSystemInstruction(textPreset.systemInstruction);
        setOutputSchema(textPreset.outputSchema);
        setJsonMode(textPreset.jsonMode);
        setInputText(textPreset.sampleInputText);
        setReferenceImageUrl('');
        setReferenceImageLabel('');
      }
    }
  }, [sandboxPreferredModelId, sandboxPreferredProviderId, registeredModels]);

  // Apply handoff payload if user navigated from 模板管理「沙盒测试」
  useEffect(() => {
    if (!sandboxHandoff) return;
    setSelectedPresetKey(
      `template:${sandboxHandoff.sourceTemplateId || sandboxHandoff.templateKey}`
    );
    setActiveTemplateKey(sandboxHandoff.templateKey || 'custom');
    setSystemInstruction(sandboxHandoff.systemInstructions);
    setOutputSchema(sandboxHandoff.outputSchema);
    setJsonMode(Boolean(sandboxHandoff.outputSchema.trim()));
    setModelName(
      sandboxHandoff.model ||
        (sandboxHandoff.inputModality === 'vision_and_text'
          ? defaultModelRouting.default_vision_model_id
          : defaultModelRouting.default_text_model_id) ||
        'gemini-3.8-flash'
    );
    setTemperature(sandboxHandoff.temperature);
    setTopP(sandboxHandoff.topP);

    if (sandboxHandoff.inputModality === 'vision_and_text') {
      const imgUrl = sandboxHandoff.sampleImageUrl || SANDBOX_SAMPLE_IMAGES[0].imageUrl;
      const matchedSample = SANDBOX_SAMPLE_IMAGES.find((s) => s.imageUrl === imgUrl);
      setReferenceImageUrl(imgUrl);
      setReferenceImageLabel(
        matchedSample?.title || sandboxHandoff.sampleImageLabel || '示例图像样本'
      );
      setIntakeMode('presets');
    } else {
      setReferenceImageUrl('');
      setReferenceImageLabel('');
    }

    setInputText(
      sandboxHandoff.sampleText ||
        (sandboxHandoff.inputModality === 'vision_and_text'
          ? '请依据当前系统指令与输出格式契约，对输入图像进行客观解析。'
          : '请依据当前系统指令与输出格式契约，处理输入文本数据。')
    );
    setOutputText(null);
    setActiveLlmRecord(null);
    setInspectorTab('request');
  }, [sandboxHandoff, defaultModelRouting]);

  const readImageFileToDataUrl = useCallback(
    (file: File, sourceLabel: string) => {
      if (!file.type.startsWith('image/')) {
        showToast('请上传或粘贴 JPG / PNG / WebP 格式图片', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setReferenceImageUrl(reader.result);
          const cleanName = file.name
            ? file.name.replace(/\.[^/.]+$/, '').slice(0, 28)
            : '剪贴板截图';
          setReferenceImageLabel(`${sourceLabel} · ${cleanName}`);
          showToast(`已载入图像样本（${sourceLabel}）`, 'success');
        }
      };
      reader.readAsDataURL(file);
    },
    [showToast]
  );

  // Global Clipboard Ctrl+V / Cmd+V screenshot paste support anywhere in Sandbox Testbed
  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) {
            e.preventDefault();
            readImageFileToDataUrl(blob, '剪贴板粘贴');
            setIntakeMode('paste_url');
            return;
          }
        }
      }
    };
    window.addEventListener('paste', handleGlobalPaste);
    return () => window.removeEventListener('paste', handleGlobalPaste);
  }, [readImageFileToDataUrl]);

  // Lightbox Escape & body scroll lock
  useEffect(() => {
    if (!isLightboxOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isLightboxOpen]);

  const schemaMeta = useMemo(() => parseSchemaKeys(outputSchema), [outputSchema]);

  const composedSystemInstruction = useMemo(() => {
    const base = systemInstruction.trim();
    if (jsonMode && outputSchema.trim()) {
      return `${base}\n\n【强制输出 JSON 格式契约 (Output Schema)】：\n${outputSchema.trim()}`;
    }
    return base;
  }, [systemInstruction, jsonMode, outputSchema]);

  const selectedModelSpec = useMemo(
    () => findRegisteredModelByModelId(registeredModels, modelName),
    [registeredModels, modelName]
  );

  const usableChannelsForSelectedModel = useMemo(
    () =>
      resolveChannelsForModel(modelName, modelBindings, modelProviders).filter(
        (c) => c.is_usable
      ),
    [modelName, modelBindings, modelProviders]
  );

  const resolvedChannel = useMemo(
    () =>
      resolveActiveChannelForModel(
        modelName,
        modelBindings,
        modelProviders,
        selectedProviderChannelId,
        defaultModelRouting.dispatch_strategy
      ),
    [
      modelName,
      modelBindings,
      modelProviders,
      selectedProviderChannelId,
      defaultModelRouting.dispatch_strategy,
    ]
  );

  const selectedProviderSpec = resolvedChannel?.provider;

  const hasVisionModalityMismatch = Boolean(
    referenceImageUrl &&
      selectedModelSpec &&
      !selectedModelSpec.capabilities.vision_input
  );

  // Real-time HTTP & Provider SDK Request Payload Preview (Reflects Decoupled Model + Selected Provider Upstream Slug)
  const liveRequestPreviewJson = useMemo(() => {
    const contentsPreview: Record<string, unknown>[] = [];
    if (referenceImageUrl) {
      contentsPreview.push({
        inlineData: {
          mimeType: referenceImageUrl.startsWith('data:image/png')
            ? 'image/png'
            : referenceImageUrl.startsWith('data:image/webp')
            ? 'image/webp'
            : 'image/jpeg',
          data: referenceImageUrl.startsWith('data:')
            ? `[Base64 图像字节流 · 约 ${Math.max(
                1,
                Math.round((referenceImageUrl.length * 3) / 4 / 1024)
              )} KB]`
            : `[服务端读取图像转 Base64: ${referenceImageUrl}]`,
        },
      });
    }
    if (inputText.trim()) {
      contentsPreview.push({
        text: inputText.trim(),
      });
    }

    return JSON.stringify(
      {
        http_endpoint: selectedProviderSpec?.proxy_endpoint || 'POST /api/ai/template-run',
        logical_model: modelName,
        provider_dispatch: {
          mode:
            selectedProviderChannelId === 'auto'
              ? `auto (${defaultModelRouting.dispatch_strategy})`
              : 'manual_pinned_provider',
          provider_name: selectedProviderSpec?.name_zh || 'Google AI Studio 官方直连',
          provider_category: selectedProviderSpec
            ? PROVIDER_CATEGORY_SHORT_LABELS[selectedProviderSpec.category]
            : '官方直连',
          protocol: selectedProviderSpec
            ? PROVIDER_PROTOCOL_LABELS[selectedProviderSpec.protocol]
            : '@google/genai 官方 SDK',
          upstream_model_slug: resolvedChannel?.binding.upstream_model_slug || modelName,
        },
        modality: selectedModelSpec
          ? MODEL_MODALITY_SHORT_LABELS[selectedModelSpec.modality]
          : referenceImageUrl
          ? '视觉理解'
          : '文本推理',
        contents: contentsPreview,
        config: {
          temperature,
          topP,
          responseMimeType: jsonMode ? 'application/json' : 'text/plain',
          ...(jsonMode && schemaMeta.topKeys.length > 0
            ? { expectedSchemaKeys: schemaMeta.topKeys }
            : {}),
          systemInstruction: composedSystemInstruction,
        },
      },
      null,
      2
    );
  }, [
    referenceImageUrl,
    inputText,
    modelName,
    selectedProviderChannelId,
    defaultModelRouting.dispatch_strategy,
    selectedModelSpec,
    selectedProviderSpec,
    resolvedChannel,
    temperature,
    topP,
    jsonMode,
    schemaMeta.topKeys,
    composedSystemInstruction,
  ]);

  const schemaHitResults = useMemo(() => {
    if (!outputText || !jsonMode || schemaMeta.topKeys.length === 0) return [];
    try {
      const parsed = JSON.parse(outputText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return [];
      const actualKeys = new Set(Object.keys(parsed));
      return schemaMeta.topKeys.map((key) => ({
        key,
        matched: actualKeys.has(key),
      }));
    } catch {
      return [];
    }
  }, [outputText, jsonMode, schemaMeta.topKeys]);

  const handleSelectPresetOrTemplate = (val: string) => {
    setSelectedPresetKey(val);
    if (val.startsWith('template:')) {
      const tmplId = val.replace('template:', '');
      const found = promptTemplates.find((t) => t.id === tmplId);
      if (!found) return;
      clearSandboxHandoff();
      setActiveTemplateKey(found.template_key);
      setSystemInstruction(found.system_instructions);
      setOutputSchema(found.output_schema);
      setJsonMode(Boolean(found.output_schema.trim()));
      setModelName(found.model_config.model || 'gemini-3.8-flash');
      setTemperature(found.model_config.temperature);
      setTopP(found.model_config.topP);
      const isVision =
        found.input_modality === 'vision_and_text' ||
        found.template_key === 'rd-visual-dna-extractor' ||
        found.template_key === 'character-normalizer' ||
        found.template_key === 'visual-reference-analyzer';
      if (isVision) {
        const sampleImg =
          found.test_cases?.[0]?.sample_image_url || SANDBOX_SAMPLE_IMAGES[0].imageUrl;
        setReferenceImageUrl(sampleImg);
        setReferenceImageLabel('示例图像样本');
      } else {
        setReferenceImageUrl('');
        setReferenceImageLabel('');
      }
      setInputText(
        isVision
          ? '请依据当前系统指令与输出格式契约，对输入图像进行客观解析。'
          : '请依据当前系统指令与输出格式契约，处理输入文本数据。'
      );
      setOutputText(null);
      setActiveLlmRecord(null);
      return;
    }

    const builtIn = SANDBOX_BUILT_IN_EXAMPLES.find((item) => item.key === val);
    if (!builtIn) return;
    clearSandboxHandoff();
    setActiveTemplateKey(builtIn.key);
    setSystemInstruction(builtIn.systemInstruction);
    setOutputSchema(builtIn.outputSchema);
    setJsonMode(builtIn.jsonMode);
    setTemperature(builtIn.temperature);
    setTopP(builtIn.topP);
    setInputText(builtIn.sampleInputText);
    if (builtIn.hasDefaultImage) {
      const matched =
        SANDBOX_SAMPLE_IMAGES.find((img) => img.id === builtIn.defaultImageId) ||
        SANDBOX_SAMPLE_IMAGES[0];
      setReferenceImageUrl(matched.imageUrl);
      setReferenceImageLabel(matched.title);
      setIntakeMode('presets');
    } else {
      setReferenceImageUrl('');
      setReferenceImageLabel('');
    }
    setOutputText(null);
    setActiveLlmRecord(null);
  };

  const handleApplyUrlImage = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      showToast('请输入有效的图片地址', 'info');
      return;
    }
    if (
      !trimmed.startsWith('http://') &&
      !trimmed.startsWith('https://') &&
      !trimmed.startsWith('/') &&
      !trimmed.startsWith('data:image/')
    ) {
      showToast('请输入以 https:// 或 / 开头的图片链接', 'error');
      return;
    }
    setReferenceImageUrl(trimmed);
    setReferenceImageLabel('链接载入图像样本');
    showToast('已载入外部链接图片', 'success');
  };

  const handleDropFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      readImageFileToDataUrl(file, '拖拽上传');
    }
  };

  const handleFormatOutputSchema = () => {
    if (!outputSchema.trim()) return;
    try {
      const parsed = JSON.parse(outputSchema);
      setOutputSchema(JSON.stringify(parsed, null, 2));
      showToast('输出 JSON 格式契约已对齐缩进', 'info');
    } catch {
      showToast('当前内容不是标准 JSON 对象，已保留原文本', 'info');
    }
  };

  const handleCopy = (key: string, content: string) => {
    navigator.clipboard?.writeText(content).catch(() => {});
    setCopiedKey(key);
    showToast('已复制到剪贴板', 'info');
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const handleSyncBackToTemplate = () => {
    if (!sandboxHandoff?.sourceTemplateId) return;
    updatePromptTemplate(sandboxHandoff.sourceTemplateId, {
      system_instructions: systemInstruction,
      output_schema: outputSchema,
      model_config: {
        model: modelName,
        temperature,
        topP,
      },
    });
    showToast(`已将调试后的指令与采样参数同步回模板「${sandboxHandoff.templateTitle}」`, 'success');
  };

  const handleRunSandbox = async () => {
    if (!inputText.trim() && !referenceImageUrl) {
      showToast('请至少提供一张输入图片或一段输入文本', 'info');
      return;
    }

    setIsRunning(true);
    try {
      const requestSnapshot = liveRequestPreviewJson;
      const res = await executePromptTemplate(activeTemplateKey, inputText.trim(), {
        systemInstruction: composedSystemInstruction,
        referenceImageUrl: referenceImageUrl || undefined,
        referenceImageLabel: referenceImageLabel || undefined,
        responseSchema: jsonMode,
        schemaFields: jsonMode ? schemaMeta.topKeys : undefined,
        modelConfig: {
          model: modelName,
          temperature,
          topP,
          provider: selectedProviderSpec?.name_zh || 'Google AI Studio 官方直连',
        },
      });

      const raw = typeof res.text === 'string' ? res.text : JSON.stringify(res, null, 2);
      let formatted = raw;
      if (jsonMode) {
        try {
          formatted = JSON.stringify(JSON.parse(raw), null, 2);
        } catch {
          // keep raw if plain text
        }
      }

      const record = (res.llmRecord as LlmInvocationRecord | undefined) || null;
      setOutputText(formatted);
      setActiveLlmRecord(record);
      setInspectorTab('response');
      setMobilePane('output');

      const historyEntry: SandboxRunHistoryItem = {
        id: `sbx_${Date.now()}`,
        timestamp: new Date().toTimeString().slice(0, 8),
        label: sandboxHandoff
          ? sandboxHandoff.templateTitle
          : SANDBOX_BUILT_IN_EXAMPLES.find((e) => e.key === selectedPresetKey)?.label ||
            '自定义模型调试',
        hasImage: Boolean(referenceImageUrl),
        temperature,
        topP,
        latencyMs: record?.latency_ms ?? 0,
        totalTokens: record?.token_usage?.total_tokens ?? 0,
        executionMode: record?.execution_mode ?? (res.source || 'gemini-api'),
        traceCode: record?.trace_code ?? '-',
        outputText: formatted,
        requestSnapshotJson: requestSnapshot,
        llmRecord: record,
      };
      setRunHistory((prev) => [historyEntry, ...prev].slice(0, 10));
      showToast('试验场模型调试执行完成', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : '模型调试请求失败', 'error');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-5 anim-console-enter">
      <AdminPageHeader
        kicker="05 · 试验场"
        title="试验场"
        description="独立验证多模态输入、系统指令、供应通道入参与模型返回。"
        helpSpec={{
          title: '试验场 · 业务解耦多模态调试环境',
          boundary:
            '试验场与业务模块严格解耦，专注于验证「输入样本（图像/文本） + 系统指令 + 输出 JSON 契约 + 逻辑模型与供应通道 → 接口入参与模型返回」的纯粹推理链路。',
          workflows: [
            {
              label: '多模态图像与文本自由组合',
              detail:
                '支持精选示例图、拖拽/本地上传、Ctrl+V 剪贴板粘贴或图片 URL 载入；也可清除图片切换纯文本推理。',
            },
            {
              label: '逻辑模型 + 多供应商通道对照',
              detail:
                '支持自动按优先级路由，或手动锁定官方直连 / 云托管 / 第三方算力通道对比延迟与输出表现。',
            },
            {
              label: '与模板管理双向联动',
              detail:
                '从「模板管理」点击「沙盒测试」可携带模板草稿直达试验场调试，调优后可一键同步回原模板。',
            },
          ],
          flowChain: '选定样本与指令 → 选择模型与供应通道 → 运行调试 → 核验请求入参与返回 JSON',
        }}
        actions={
          <div className="flex max-w-full flex-wrap items-center gap-2">
            <label htmlFor="sandbox-preset-select" className="text-xs text-muted-foreground whitespace-nowrap">
              载入：
            </label>
            <select
              id="sandbox-preset-select"
              value={selectedPresetKey}
              onChange={(e) => handleSelectPresetOrTemplate(e.target.value)}
              className="h-9 max-w-[200px] rounded-[2px] border border-border bg-card px-3 text-xs text-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 sm:max-w-[260px]"
            >
              <optgroup label="通用示例">
                {SANDBOX_BUILT_IN_EXAMPLES.map((ex) => (
                  <option key={ex.key} value={ex.key}>
                    {ex.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="提示词模板">
                {promptTemplates.map((t) => (
                  <option key={t.id} value={`template:${t.id}`}>
                    {t.name_zh} (v{t.version})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
        }
      />

      {/* Compact Template Handoff Bar */}
      {sandboxHandoff && (
        <div className="px-4 py-2.5 rounded-[2px] bg-secondary/65 border border-border border-l-2 border-l-brand flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-brand-strong shrink-0">模板联动</span>
            <span className="text-muted-foreground" aria-hidden="true">
              ·
            </span>
            <span className="text-foreground font-medium truncate">
              {sandboxHandoff.templateTitle}
            </span>
            <HelpTooltip
              title="模板沙盒草稿隔离"
              description="在试验场内的调试与参数微调不会直接改动已发布模板；确认满意后可点击右侧「同步回模板」保存。"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {sandboxHandoff.sourceTemplateId && (
              <button
                type="button"
                onClick={handleSyncBackToTemplate}
                className="h-7 px-2.5 rounded-[2px] bg-primary text-primary-foreground font-medium inline-flex items-center gap-1.5 whitespace-nowrap hover:opacity-95 transition-opacity"
              >
                <Save className="w-3.5 h-3.5" />
                <span>同步回模板</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSelectPresetOrTemplate(SANDBOX_BUILT_IN_EXAMPLES[0].key)}
              className="h-7 px-2.5 rounded-[2px] border border-border bg-card hover:bg-secondary text-foreground font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>通用示例</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentView('admin-templates')}
              className="h-7 px-2.5 rounded-[2px] border border-border bg-card hover:bg-secondary text-muted-foreground hover:text-foreground font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>返回模板</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Pane Switcher */}
      <div className="lg:hidden">
        <SegmentedControl
          ariaLabel="切换输入与结果面板"
          value={mobilePane}
          onChange={setMobilePane}
          options={[
            { id: 'input', label: '输入样本与指令' },
            { id: 'output', label: '运行结果与入参' },
          ]}
          className="w-full"
        />
      </div>

      {/* Main Two-Column Full Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ===================================================================
            LEFT COLUMN (6 cols): 多模态输入样本 + 系统指令与采样参数
           =================================================================== */}
        <div
          className={`lg:col-span-6 space-y-5 ${
            mobilePane === 'output' ? 'hidden lg:block' : ''
          }`}
        >
          {/* Card 1: Multimodal Image + Text Sample Input */}
          <div className="bg-card border border-border rounded-[2px] overflow-hidden divide-y divide-border/60">
            <div className="px-4 py-3 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-semibold text-foreground whitespace-nowrap">
                  一、输入样本
                </span>
                <HelpTooltip
                  glossaryKey="sandbox_testbed_spec"
                  footerHint="提示：在当前页面任意位置可直接按 Ctrl+V / ⌘+V 粘贴截图作为输入图像。"
                />
                <span className="text-xs font-mono text-brand-strong whitespace-nowrap">
                  {referenceImageUrl ? '图+文' : '纯文本'}
                </span>
              </div>

              {/* 3-Way Image Intake Segmented Control */}
              <SegmentedControl
                ariaLabel="选择图像输入方式"
                value={intakeMode}
                onChange={setIntakeMode}
                options={[
                  { id: 'presets', icon: LayoutGrid, label: '示例图' },
                  { id: 'upload', icon: Upload, label: '上传' },
                  { id: 'paste_url', icon: ClipboardPaste, label: '粘贴 / 链接' },
                ]}
              />
            </div>

            {/* Image Preview + Intake Picker Area */}
            <div className="p-4 flex flex-col sm:flex-row gap-4 items-start">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) readImageFileToDataUrl(file, '本地上传');
                  e.target.value = '';
                }}
                className="hidden"
              />

              {/* Left Visual Frame (Supports Drag & Drop, Lightbox Zoom, Clear Image) */}
              <div className="w-32 sm:w-[144px] shrink-0 space-y-2">
                {referenceImageUrl ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingOver(true);
                    }}
                    onDragLeave={() => setIsDraggingOver(false)}
                    onDrop={handleDropFile}
                    className={`relative aspect-[3/4] rounded-[2px] overflow-hidden border bg-muted group transition-all ${ isDraggingOver ? 'border-brand ring-2 ring-brand/30' : 'border-border' }`}
                  >
                    <ViewfinderCorners tone="media" insetClassName="inset-1.5" />
                    <SafeImage
                      src={referenceImageUrl}
                      alt={referenceImageLabel || '试验场输入图片'}
                      fallbackTitle="输入图像样本"
                      className="w-full h-full object-cover cursor-zoom-in"
                      onClick={() => setIsLightboxOpen(true)}
                    />
                    <button
                      type="button"
                      onClick={() => setIsLightboxOpen(true)}
                      aria-label="放大检视输入图像"
                      title="放大检视原图"
                      className="absolute top-2 right-2 w-7 h-7 rounded-[2px] bg-scrim/60 hover:bg-scrim/80 text-on-media flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingOver(true);
                    }}
                    onDragLeave={() => setIsDraggingOver(false)}
                    onDrop={handleDropFile}
                    onClick={() => fileInputRef.current?.click()}
                    className={`aspect-[3/4] rounded-[2px] border-2 border-dashed flex flex-col items-center justify-center p-3 text-center cursor-pointer transition-colors ${ isDraggingOver ? 'border-brand bg-brand/10 text-brand-strong' : 'border-border hover:border-foreground/40 bg-muted/25 text-muted-foreground hover:text-foreground' }`}
                  >
                    <Upload className="w-4 h-4 mb-1.5" />
                    <span className="text-xs font-medium leading-snug">
                      无图片（纯文本调试）
                    </span>
                    <span className="text-xs text-muted-foreground mt-1 leading-snug">
                      点击上传、拖入或按 Ctrl+V 附图
                    </span>
                  </div>
                )}

                {referenceImageUrl && (
                  <>
                    <div className="text-xs font-medium text-foreground truncate">
                      {referenceImageLabel || '已载入图像'}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setReferenceImageUrl('');
                        setReferenceImageLabel('');
                      }}
                      className="w-full py-1.5 px-2 rounded-[2px] border border-border hover:bg-secondary text-xs text-muted-foreground hover:text-foreground inline-flex items-center justify-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>清除图片</span>
                    </button>
                  </>
                )}
              </div>

              {/* Right Intake Switch Content */}
              <div className="flex-1 min-w-0 w-full">
                {intakeMode === 'presets' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {SANDBOX_SAMPLE_IMAGES.map((sample) => {
                      const isSelected = referenceImageUrl === sample.imageUrl;
                      return (
                        <button
                          key={sample.id}
                          type="button"
                          onClick={() => {
                            setReferenceImageUrl(sample.imageUrl);
                            setReferenceImageLabel(sample.title);
                          }}
                          className={`text-left p-2 rounded-[2px] border transition-colors flex items-center gap-2.5 ${ isSelected ? 'border-brand bg-secondary' : 'border-border bg-background hover:bg-secondary' }`}
                        >
                          <div className="w-9 h-11 rounded-[2px] overflow-hidden shrink-0 border border-border bg-muted">
                            <SafeImage
                              src={sample.imageUrl}
                              alt={sample.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-foreground truncate">
                              {sample.title}
                            </div>
                            <div className="text-xs text-muted-foreground truncate mt-0.5 font-mono">
                              {sample.opticalNote}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {intakeMode === 'upload' && (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingOver(true);
                    }}
                    onDragLeave={() => setIsDraggingOver(false)}
                    onDrop={handleDropFile}
                    onClick={() => fileInputRef.current?.click()}
                    className={`min-h-[168px] rounded-[2px] border-2 border-dashed p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${ isDraggingOver ? 'border-brand bg-brand/10' : 'border-border bg-background hover:border-foreground/40 hover:bg-secondary' }`}
                  >
                    <Upload className="w-5 h-5 text-brand-strong mb-2" />
                    <div className="text-xs font-semibold text-foreground">
                      拖拽或点击选择图片
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      JPG / PNG / WebP · 支持 Ctrl+V 直接粘贴
                    </p>
                  </div>
                )}

                {intakeMode === 'paste_url' && (
                  <div className="rounded-[2px] bg-muted/35 p-3.5 space-y-3">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5 text-foreground font-medium">
                        <ClipboardPaste className="w-3.5 h-3.5 text-brand-strong" />
                        <span>快捷键粘贴</span>
                      </span>
                      <span className="font-mono">Ctrl+V / ⌘+V 直接载入截图</span>
                    </div>

                    <div className="pt-2.5 border-t border-border space-y-1.5">
                      <label
                        htmlFor="sandbox-image-url"
                        className="text-xs text-muted-foreground flex items-center gap-1.5"
                      >
                        <Link2 className="w-3.5 h-3.5 text-brand-strong" />
                        <span>图片直链 URL</span>
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="sandbox-image-url"
                          type="url"
                          value={urlInput}
                          onChange={(e) => setUrlInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleApplyUrlImage();
                            }
                          }}
                          placeholder="https://example.com/sample.jpg"
                          className="flex-1 h-9 px-3 rounded-[2px] bg-card border border-border text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                        />
                        <button
                          type="button"
                          onClick={handleApplyUrlImage}
                          className="h-9 px-3 rounded-[2px] bg-secondary hover:bg-secondary/80 border border-border text-xs font-medium text-foreground whitespace-nowrap shrink-0 transition-colors"
                        >
                          载入
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Text / Structured Input Area */}
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="sandbox-user-prompt" className="font-semibold text-foreground">
                  输入文本
                </label>
                <span className="text-xs font-mono tabular-nums text-muted-foreground">
                  {inputText.length} 字
                </span>
              </div>
              <textarea
                id="sandbox-user-prompt"
                rows={4}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="输入分析指令或待处理的文本 / JSON..."
                className="w-full p-3 rounded-[2px] bg-background border border-border font-mono text-xs leading-relaxed text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 resize-y"
              />
            </div>
          </div>

          {/* Card 2: System Instruction, Output Schema & Model Sampling Controls */}
          <div className="bg-card border border-border rounded-[2px] overflow-hidden divide-y divide-border/60">
            <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <SegmentedControl
                ariaLabel="切换系统指令与输出契约"
                value={directiveTab}
                onChange={setDirectiveTab}
                options={[
                  { id: 'instruction', label: '二、系统指令' },
                  {
                    id: 'schema',
                    label: `输出契约 (${jsonMode ? `${schemaMeta.topKeys.length}` : '关'})`,
                  },
                ]}
              />

              <div className="flex items-center gap-3 text-xs">
                {directiveTab === 'schema' && (
                  <button
                    type="button"
                    onClick={handleFormatOutputSchema}
                    className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Braces className="w-3.5 h-3.5" />
                    <span>格式化</span>
                  </button>
                )}

                <label className="inline-flex items-center gap-1.5 text-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={jsonMode}
                    onChange={(e) => setJsonMode(e.target.checked)}
                    className="rounded-[2px] border-border accent-primary"
                  />
                  <span>JSON 输出</span>
                  <HelpTooltip
                    title="强制 JSON 结构化输出"
                    description="开启后将输出契约作为 responseSchema 注入请求，约束模型仅返回符合契约字段的 JSON。"
                  />
                </label>
              </div>
            </div>

            {directiveTab === 'instruction' ? (
              <div className="p-4">
                <textarea
                  rows={8}
                  value={systemInstruction}
                  onChange={(e) => setSystemInstruction(e.target.value)}
                  placeholder="输入传递给模型的 System Instruction..."
                  className="w-full p-3.5 rounded-[2px] bg-background border border-border font-mono text-xs leading-relaxed text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 resize-y"
                />
              </div>
            ) : (
              <div className="p-4">
                <textarea
                  rows={8}
                  value={outputSchema}
                  onChange={(e) => setOutputSchema(e.target.value)}
                  disabled={!jsonMode}
                  placeholder='{\n "field_a": "string",\n "field_b": "string"\n}'
                  className="w-full p-3.5 rounded-[2px] bg-background border border-border font-mono text-xs leading-relaxed text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 resize-y disabled:opacity-50"
                />
              </div>
            )}

            {/* Model & Sampling Execution Bar */}
            <div className="p-4 bg-muted/30 space-y-4">
              {hasVisionModalityMismatch && (
                <div className="px-3 py-2 rounded-[2px] bg-warning/10 border border-warning/30 text-xs text-warning flex items-center justify-between gap-2">
                  <span>
                    当前模型「{selectedModelSpec?.display_name}」在「模型管理」中声明为纯文本推理模型，不支持图像输入；建议切换为视觉多模态模型或清除图片。
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setModelName(
                        defaultModelRouting.default_vision_model_id || 'gemini-3.8-flash'
                      )
                    }
                    className="font-semibold underline whitespace-nowrap shrink-0"
                  >
                    切回默认视觉模型
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="sandbox-model-select"
                      className="text-muted-foreground inline-flex items-center gap-1"
                    >
                      <span>推理模型</span>
                      <HelpTooltip
                        title="逻辑推理模型"
                        description="选择与供应商解耦的逻辑模型，自动同步该模型的推荐采样参数。"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setCurrentView('admin-models')}
                      className="text-xs text-brand-strong hover:underline inline-flex items-center gap-0.5 whitespace-nowrap"
                    >
                      <Cpu className="w-3 h-3" />
                      <span>模型管理</span>
                    </button>
                  </div>
                  <select
                    id="sandbox-model-select"
                    value={modelName}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setModelName(nextId);
                      setSelectedProviderChannelId('auto');
                      const spec = findRegisteredModelByModelId(registeredModels, nextId);
                      if (spec) {
                        setTemperature(spec.recommended_temperature);
                        setTopP(spec.recommended_top_p);
                      }
                    }}
                    className="w-full h-9 px-2.5 rounded-[2px] bg-card border border-border font-mono text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                  >
                    {enabledInferenceModels.map((m) => (
                      <option key={m.id} value={m.model_id}>
                        {m.display_name} ({MODEL_MODALITY_SHORT_LABELS[m.modality]} · {m.vendor_family})
                      </option>
                    ))}
                    {!enabledInferenceModels.some((m) => m.model_id === modelName) && (
                      <option value={modelName}>{modelName}</option>
                    )}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="sandbox-provider-channel-select"
                      className="text-muted-foreground inline-flex items-center gap-1"
                    >
                      <span>供应通道</span>
                      <HelpTooltip
                        title="供应通道对照"
                        description="默认按全局策略自动选取首选提供商；也可手动锁定某家官方或第三方通道进行对照测试。"
                      />
                    </label>
                    <span className="text-xs font-mono text-muted-foreground tabular-nums">
                      {usableChannelsForSelectedModel.length} 通道
                    </span>
                  </div>
                  <select
                    id="sandbox-provider-channel-select"
                    value={selectedProviderChannelId}
                    onChange={(e) => setSelectedProviderChannelId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-[2px] bg-card border border-border text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                  >
                    <option value="auto">
                      自动按优先级路由
                      {resolvedChannel && selectedProviderChannelId === 'auto'
                        ? ` (当前首选: ${resolvedChannel.provider.name_zh})`
                        : ''}
                    </option>
                    {usableChannelsForSelectedModel.map((ch) => (
                      <option key={ch.binding.id} value={ch.provider.id}>
                        P{ch.binding.priority} · {ch.provider.name_zh} [
                        {BINDING_SUPPLY_LABELS[ch.binding.supply_nature]}] →{' '}
                        {ch.binding.upstream_model_slug}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="sandbox-temp" className="text-muted-foreground">
                      Temperature
                    </label>
                    <span className="font-mono tabular-nums font-medium text-foreground">
                      {temperature.toFixed(2)}
                    </span>
                  </div>
                  <input
                    id="sandbox-temp"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={temperature}
                    onChange={(e) => setTemperature(parseFloat(e.target.value))}
                    className="w-full accent-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="sandbox-topp" className="text-muted-foreground">
                      Top P
                    </label>
                    <span className="font-mono tabular-nums font-medium text-foreground">
                      {topP.toFixed(2)}
                    </span>
                  </div>
                  <input
                    id="sandbox-topp"
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={topP}
                    onChange={(e) => setTopP(parseFloat(e.target.value))}
                    className="w-full accent-primary"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-border">
                <div className="text-xs text-muted-foreground font-mono truncate">
                  {selectedProviderSpec?.name_zh || 'Google AI Studio 官方直连'} · 上游:{' '}
                  {resolvedChannel?.binding.upstream_model_slug || modelName} ·{' '}
                  {referenceImageUrl ? 'inlineData + text' : 'text-only'}
                </div>

                <button
                  type="button"
                  onClick={handleRunSandbox}
                  disabled={isRunning}
                  className="px-5 py-2.5 rounded-[2px] bg-primary text-primary-foreground text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 hover:opacity-95 disabled:opacity-60 transition-opacity"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{isRunning ? '正在执行模型调试...' : '运行模型调试'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ===================================================================
            RIGHT COLUMN (6 cols): 调用接口与参数透视 + 模型返回报文 + 字段校验与记录
           =================================================================== */}
        <div
          className={`lg:col-span-6 bg-card border border-border rounded-[2px] overflow-hidden divide-y divide-border/60 lg:sticky lg:top-20 ${
            mobilePane === 'input' ? 'hidden lg:block' : ''
          }`}
        >
          {/* Inspector Header Tabs */}
          <div className="px-4 py-3 flex items-center justify-between gap-2 flex-wrap">
            <SegmentedControl
              ariaLabel="切换调试透视面板"
              value={inspectorTab}
              onChange={setInspectorTab}
              options={[
                { id: 'response', label: '返回结果' },
                { id: 'request', label: '请求入参' },
                { id: 'validation', label: `校验与记录 (${runHistory.length})` },
              ]}
            />

            <div className="flex items-center gap-2 shrink-0">
              {inspectorTab === 'request' && (
                <>
                  <HelpTooltip
                    title="实时请求报文透视"
                    description="实时展示发往服务端代理网关与底层提供商 SDK 的完整入参（含 provider_dispatch 路由通道、上游 Slug、多模态 inlineData 与采样参数）。"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy('req', liveRequestPreviewJson)}
                    className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    {copiedKey === 'req' ? (
                      <Check className="w-3.5 h-3.5 text-success" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>复制</span>
                  </button>
                </>
              )}

              {inspectorTab === 'response' && outputText && (
                <button
                  type="button"
                  onClick={() => handleCopy('res', outputText)}
                  className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 whitespace-nowrap"
                >
                  {copiedKey === 'res' ? (
                    <Check className="w-3.5 h-3.5 text-success" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>复制</span>
                </button>
              )}
            </div>
          </div>

          {/* Tab 1: Model Response & Execution Telemetry */}
          {inspectorTab === 'response' && (
            <div className="p-4 space-y-3">
              {outputText ? (
                <>
                  {activeLlmRecord && (
                    <div className="px-3 py-2 rounded-[2px] bg-muted/35 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span
                          className={
                            activeLlmRecord.execution_mode === 'live_api'
                              ? 'text-success font-sans-ui font-medium'
                              : 'text-warning font-sans-ui font-medium'
                          }
                        >
                          {activeLlmRecord.execution_mode === 'live_api'
                            ? '实时返回'
                            : '离线回退'}
                        </span>
                        <span className="text-muted-foreground" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-foreground">{activeLlmRecord.model_name}</span>
                        <span className="text-muted-foreground" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-muted-foreground">
                          {activeLlmRecord.latency_ms} ms
                        </span>
                      </div>

                      <span className="text-muted-foreground text-xs">
                        {activeLlmRecord.token_usage.total_tokens} tokens
                      </span>
                    </div>
                  )}

                  <pre className="p-4 rounded-[2px] bg-muted/30 font-mono text-xs text-foreground overflow-x-auto max-h-[560px] leading-relaxed whitespace-pre-wrap break-words">
                    {outputText}
                  </pre>
                </>
              ) : (
                <div className="py-20 px-6 text-center space-y-1.5">
                  <p className="font-display text-base font-medium text-foreground">
                    等待运行调试
                  </p>
                  <p className="text-xs text-muted-foreground">
                    点击左侧「运行模型调试」查看返回结果与耗时统计
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Live HTTP & SDK Request Inspector (Zero Subtitle Noise) */}
          {inspectorTab === 'request' && (
            <div className="p-4">
              <pre className="p-4 rounded-[2px] bg-muted/30 font-mono text-xs text-foreground overflow-x-auto max-h-[600px] leading-relaxed whitespace-pre-wrap break-words">
                {liveRequestPreviewJson}
              </pre>
            </div>
          )}

          {/* Tab 3: Output Schema Hit Verification & Session Run History */}
          {inspectorTab === 'validation' && (
            <div className="p-4 space-y-5 max-h-[620px] overflow-y-auto">
              {/* Part A: Schema Field Hit Verification */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-foreground">
                  字段命中核对
                </div>
                {!jsonMode ? (
                  <p className="text-xs text-muted-foreground">未开启 JSON 输出模式</p>
                ) : !outputText ? (
                  <p className="text-xs text-muted-foreground">运行调试后自动核对返回字段</p>
                ) : schemaHitResults.length === 0 ? (
                  <p className="text-xs text-muted-foreground">输出契约未声明顶层 JSON 字段</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {schemaHitResults.map((item) => (
                      <div
                        key={item.key}
                        className="px-3 py-2 rounded-[2px] bg-muted/35 flex items-center justify-between gap-2 text-xs font-mono"
                      >
                        <span className="text-foreground truncate">{item.key}</span>
                        {item.matched ? (
                          <span className="inline-flex items-center gap-1 text-success font-sans-ui text-xs shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>已命中</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-warning font-sans-ui text-xs shrink-0">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>未返回</span>
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Part B: Session Run History */}
              <div className="pt-4 border-t border-border space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">
                    本次会话调试记录
                  </span>
                  {runHistory.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setRunHistory([])}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      清空记录
                    </button>
                  )}
                </div>

                {runHistory.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-3">
                    暂无历史调试快照，多次调整温度、模型或指令运行后可在此点击回看对比。
                  </p>
                ) : (
                  <div className="-mx-4 border-y border-border/70 divide-y divide-border/70">
                    {runHistory.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setOutputText(item.outputText);
                          setActiveLlmRecord(item.llmRecord);
                          setInspectorTab('response');
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-secondary/50 transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-foreground truncate">
                            {item.label}
                          </span>
                          <span className="text-xs font-mono tabular-nums text-muted-foreground shrink-0">
                            {item.timestamp}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground font-mono tabular-nums">
                          <span>{item.hasImage ? '图+文' : '纯文本'}</span>
                          <span aria-hidden="true">·</span>
                          <span>T={item.temperature.toFixed(2)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.latencyMs} ms</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.totalTokens} tokens</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Full-Resolution Lightbox Modal (Rendered via Portal to document.body) */}
      {isLightboxOpen &&
        referenceImageUrl &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="glass-backdrop anim-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8"
            onClick={() => setIsLightboxOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="放大检视试验场输入图像"
          >
            <div
              className="relative max-w-3xl max-h-[88vh] flex flex-col items-center gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setIsLightboxOpen(false)}
                aria-label="关闭大图检视"
                className="absolute -top-3 -right-3 w-8 h-8 rounded-[2px] bg-card border border-border text-foreground flex items-center justify-center shadow-[var(--shadow-overlay)] hover:bg-secondary transition-colors z-10"
              >
                <X className="w-4 h-4" />
              </button>
              <img
                src={referenceImageUrl}
                alt={referenceImageLabel || '试验场输入原图'}
                className="max-h-[80vh] w-auto rounded-[2px] border border-on-media/30 object-contain shadow-[var(--shadow-modal)]"
              />
              <div className="text-xs text-on-media-muted font-mono">
                {referenceImageLabel || '试验场输入图像样本'}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
