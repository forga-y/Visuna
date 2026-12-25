import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import {
  ThemeRdSession,
  VisualDnaBlueprint,
  StructuredPromptTemplate,
  DerivedShotSpec,
  ImageAsset,
  VisibilityState,
  RdShotScaleType,
  RdTrialShotRecord,
  RdReferenceRevision,
  RdTitleSource,
  RdVisualAnalysisSnapshot,
  ShotPlanItem,
  LookbookPlate,
  LookbookShotScale,
  RdReferenceSourceType,
  RdPlatformTag,
} from '../../types';
import {
  INITIAL_RD_SESSIONS,
  STUDIO_RD_REFERENCE_PRESETS,
  compileFourSlotPrompt,
  createPendingSessionBlueprint,
  findRdAnalysisForReference,
  fingerprintReference,
  getRdAnalysisVersion,
  getVisibleRdTrials,
  inferStorageKey,
  inferStorageProvider,
  projectRdSession,
  reconcileRdTitle,
  resolveImageAssetUrl,
} from '../../data';
import { LightboxModal } from '../common/LightboxModal';
import { HelpTooltip } from '../common/HelpTooltip';
import { AdminPageHeader } from './AdminPageHeader';
import { Button } from '../ui';
import { RdReferenceIntakePanel } from './rd-lab/RdReferenceIntakePanel';
import { RdVisualDnaInspector } from './rd-lab/RdVisualDnaInspector';
import { RdPromptCompilerAndPlayground } from './rd-lab/RdPromptCompilerAndPlayground';
import { RdArchivalStepPanel, RdCoverPreference } from './rd-lab/RdArchivalStepPanel';
import { RdSessionDrawer } from './rd-lab/RdSessionDrawer';
import { LlmInvocationLogTable } from './rd-lab/LlmInvocationLogTable';
import { AgentExploreModal, AgentRunningJob } from './rd-lab/AgentExploreModal';
import {
  FolderClock,
  Plus,
  Terminal,
  Check,
  Lock,
  X,
  Bot,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

type RdStepNumber = 1 | 2 | 3 | 4;

const WORKFLOW_STEPS: Array<{
  step: RdStepNumber;
  title: string;
  subtitle: string;
}> = [
  { step: 1, title: '选定参考图', subtitle: '导入灵感底片' },
  { step: 2, title: '确认视觉方案', subtitle: '主次叙事与光色' },
  { step: 3, title: '换人试拍验证', subtitle: '签约模特三机位' },
  { step: 4, title: '归档与上架', subtitle: '入库或发布样册' },
];

function formatNowShort(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mi = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
}

/** 只有真实审校通过（非结构化占位）的试拍记录才能推进到“已验证”。 */
function isApprovedTrial(trial: RdTrialShotRecord): boolean {
  return (
    trial.hierarchy_check_passed &&
    trial.review_source !== 'structured_fallback' &&
    trial.review_source !== 'fallback_after_error'
  );
}

export const AdminPhotoshootRdLab: React.FC = () => {
  const {
    currentUser,
    characters,
    imageAssets,
    promptAssets,
    rdSessions,
    photoshootSeries,
    llmInvocationLogs,
    saveRdSession,
    deleteRdSession,
    extractVisualDnaFromReference,
    deriveMultiShotFromDna,
    verifyTrialShoot,
    addImageAsset,
    updateImageAsset,
    savePromptAsset,
    addPromptVersion,
    addSeries,
    setCurrentView,
    showToast,
  } = useApp();

  const officialModels = useMemo(() => {
    const plat = characters.filter((c) => c.is_platform);
    return plat.length > 0 ? plat : characters;
  }, [characters]);

  const [activeSessionId, setActiveSessionId] = useState<string>(
    () => rdSessions[0]?.id || INITIAL_RD_SESSIONS[0].id
  );
  const [currentStep, setCurrentStep] = useState<RdStepNumber>(1);
  const [activeShotType, setActiveShotType] = useState<RdShotScaleType>('half');
  const [coverPreference, setCoverPreference] =
    useState<RdCoverPreference>('selected_trial');

  // Async loading states
  const [isExtracting, setIsExtracting] = useState(false);
  const [isDeriving, setIsDeriving] = useState(false);
  const [isVerifyingShoot, setIsVerifyingShoot] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  // Auxiliary Drawers & Modals
  const [showSessionDrawer, setShowSessionDrawer] = useState(false);
  const [showLlmLogModal, setShowLlmLogModal] = useState(false);
  const [showAgentModal, setShowAgentModal] = useState(false);
  // ACT-13 修正：AI 探索任务生命周期管理——弹层收起后任务条承接
  const [agentJobs, setAgentJobs] = useState<AgentRunningJob[]>([]);
  const [resumeAgentJob, setResumeAgentJob] = useState<AgentRunningJob | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(
    null
  );

  // Escape & body scroll lock for LLM Log Modal
  useEffect(() => {
    if (!showLlmLogModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowLlmLogModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showLlmLogModal]);

  const activeSession: ThemeRdSession = useMemo(() => {
    const raw =
      rdSessions.find((s) => s.id === activeSessionId) ||
      rdSessions[0] ||
      INITIAL_RD_SESSIONS[0];
    return projectRdSession(raw);
  }, [rdSessions, activeSessionId]);

  /**
   * 素材引用是唯一真相；URL 只是展示缓存。
   * 这里按 URL 去重创建 ImageAsset，供参考底片 / 试拍输出 / 样册内页引用。
   */
  const imageAssetsRef = useRef<ImageAsset[]>(imageAssets);
  imageAssetsRef.current = imageAssets;

  const ensureImageAsset = (params: {
    url: string;
    title: string;
    sourceType: ImageAsset['source_type'];
    tags?: string[];
    visibility?: VisibilityState;
    /** 真实 OSS 上传结果由服务端提供；缺省按 URL 推断。 */
    storageProvider?: ImageAsset['storage_provider'];
    storageKey?: string;
  }): ImageAsset => {
    const existing = imageAssetsRef.current.find((asset) =>
      params.storageKey
        ? asset.storage_key === params.storageKey
        : asset.storage_url === params.url
    );
    if (existing) return existing;

    const created = addImageAsset(
      {
        storage_url: params.url,
        title: params.title,
        source_type: params.sourceType,
        asset_type: 'image',
        storage_provider:
          params.storageProvider || inferStorageProvider(params.url),
        storage_key: params.storageKey ?? inferStorageKey(params.url),
        tags: params.tags || ['主题预研'],
        visibility: params.visibility || 'private',
      },
      { silent: true }
    );
    imageAssetsRef.current = [created, ...imageAssetsRef.current];
    return created;
  };

  /**
   * 会话写入入口：DNA / 模板 / 分镜的修改必须同步当前解析快照，
   * 否则重新载入时会从快照读回旧值。
   */
  const commitSessionUpdate = (patch: Partial<ThemeRdSession>) => {
    const now = formatNowShort();
    const switchingAnalysis =
      patch.current_analysis_id !== undefined &&
      patch.current_analysis_id !== activeSession.current_analysis_id;
    const targetAnalysisId =
      patch.current_analysis_id ?? activeSession.current_analysis_id;
    const shouldSyncAnalysis =
      !patch.analysis_history &&
      !switchingAnalysis &&
      Boolean(targetAnalysisId) &&
      (patch.visual_dna !== undefined ||
        patch.prompt_template !== undefined ||
        patch.derived_shots !== undefined);

    let nextAnalysisHistory =
      patch.analysis_history ?? activeSession.analysis_history;

    if (shouldSyncAnalysis && nextAnalysisHistory) {
      nextAnalysisHistory = nextAnalysisHistory.map((analysis) =>
        analysis.id === targetAnalysisId
          ? {
              ...analysis,
              visual_dna: patch.visual_dna ?? analysis.visual_dna,
              prompt_template: patch.prompt_template ?? analysis.prompt_template,
              derived_shots: patch.derived_shots ?? analysis.derived_shots,
              calibrated_at: now,
              // 方案内容变化后，原确认失效，必须重新人工确认。
              confirmed_at: undefined,
            }
          : analysis
      );
    }

    const updated: ThemeRdSession = {
      ...activeSession,
      ...patch,
      ...(nextAnalysisHistory ? { analysis_history: nextAnalysisHistory } : {}),
      updated_at: now,
    };
    saveRdSession(updated);
    return updated;
  };

  // Detect whether current session has a valid extracted blueprint matching its reference image
  const currentAnalysisReferenceAssetId = activeSession.analysis_history?.find(
    (analysis) => analysis.id === activeSession.current_analysis_id
  )?.reference_asset_id;
  const isReferenceDirty = Boolean(
    activeSession.status !== 'extracting' &&
      activeSession.reference_source.analyzed_image_url &&
      (activeSession.reference_source.asset_id && currentAnalysisReferenceAssetId
        ? activeSession.reference_source.asset_id !==
          currentAnalysisReferenceAssetId
        : activeSession.reference_source.image_url !==
          activeSession.reference_source.analyzed_image_url)
  );
  const isStepLocked = activeSession.status === 'extracting' || isReferenceDirty;

  /** 当前解析版本产生的试拍；旧解析版本的记录隔离在上架候选之外。 */
  const visibleTrials = useMemo(
    () => getVisibleRdTrials(activeSession),
    [activeSession]
  );
  const isolatedTrialCount = activeSession.trial_shots.length - visibleTrials.length;
  const analysisVersion = getRdAnalysisVersion(activeSession);
  const displayReferenceImageUrl = useMemo(
    () =>
      resolveImageAssetUrl(
        imageAssets,
        activeSession.reference_source.asset_id,
        activeSession.reference_source.image_url
      ),
    [
      imageAssets,
      activeSession.reference_source.asset_id,
      activeSession.reference_source.image_url,
    ]
  );
  const displayTrials = useMemo(
    () =>
      visibleTrials.map((trial) => ({
        ...trial,
        output_image_url: resolveImageAssetUrl(
          imageAssets,
          trial.output_asset_id,
          trial.output_image_url
        ),
      })),
    [visibleTrials, imageAssets]
  );
  const currentAnalysis = useMemo(
    () =>
      activeSession.analysis_history?.find(
        (analysis) => analysis.id === activeSession.current_analysis_id
      ),
    [activeSession]
  );
  const linkedSeries = useMemo(
    () =>
      photoshootSeries.find(
        (series) => series.id === activeSession.published_series_id
      ),
    [photoshootSeries, activeSession.published_series_id]
  );
  const sessionLogCount = useMemo(() => {
    const linkedIds = new Set(activeSession.llm_call_ids || []);
    return llmInvocationLogs.filter(
      (log) => log.session_id === activeSession.id || linkedIds.has(log.id)
    ).length;
  }, [llmInvocationLogs, activeSession.id, activeSession.llm_call_ids]);

  /** 当前草稿图若解析过，可直接恢复历史方案，避免来回切换时重复解析。 */
  const restorableAnalysis = useMemo(() => {
    if (!isReferenceDirty) return undefined;
    const found = findRdAnalysisForReference(activeSession, {
      assetId: activeSession.reference_source.asset_id,
      referenceHash: activeSession.reference_source.draft_reference_hash,
      imageUrl: activeSession.reference_source.image_url,
    });
    return found && found.id !== activeSession.current_analysis_id
      ? found
      : undefined;
  }, [activeSession, isReferenceDirty]);

  // Determine highest completed step for visual indicator
  const completedUpToStep = useMemo(() => {
    if (isStepLocked) return 0;
    if (activeSession.status === 'archived_asset' || activeSession.published_series_id) {
      return 4;
    }
    if (
      (activeSession.current_analysis_id && visibleTrials.some(isApprovedTrial)) ||
      activeSession.status === 'verified'
    ) {
      return 3;
    }
    if (activeSession.status === 'exploring') {
      return 2;
    }
    return 0;
  }, [
    activeSession.status,
    activeSession.published_series_id,
    visibleTrials,
    isStepLocked,
  ]);

  // Unified helper: Recompile prompt_template AND all 3 derived_shots cleanly
  const buildRecompiledPrompts = (params: {
    visualDna: VisualDnaBlueprint;
    standInModelId: string;
    derivedShots: DerivedShotSpec[];
    slotGuardrails: string;
    negativePrompt: string;
    existingPurged: string[];
  }): {
    promptTemplate: StructuredPromptTemplate;
    derivedShots: DerivedShotSpec[];
  } => {
    const modelObj =
      officialModels.find((m) => m.id === params.standInModelId) || officialModels[0];
    const modelName = modelObj?.name || '林晓 (Lin Xiao)';
    const modelProfile = modelObj
      ? `${modelObj.character_profile.faceShape}，${modelObj.character_profile.hairStyle}`
      : '东方清冷骨相';

    let accumulatedPurged = [...params.existingPurged];

    const syncedShots: DerivedShotSpec[] = params.derivedShots.map((shot) => {
      const comp = compileFourSlotPrompt({
        standInModelName: modelName,
        standInModelProfile: modelProfile,
        slotStaging: `${shot.framing_and_angle}；${shot.subject_pose_direction}`,
        visualDna: params.visualDna,
        slotGuardrails: params.slotGuardrails,
      });
      accumulatedPurged = [...accumulatedPurged, ...comp.purged_buzzwords];
      return {
        ...shot,
        compiled_prompt_zh: comp.compiled_prompt_zh,
        compiled_prompt_en: comp.compiled_prompt_en,
      };
    });

    const activeShotObj =
      syncedShots.find((s) => s.shot_type === activeShotType) || syncedShots[0];

    const mainCompiled = compileFourSlotPrompt({
      standInModelName: modelName,
      standInModelProfile: modelProfile,
      slotStaging: activeShotObj
        ? `${activeShotObj.framing_and_angle}；${activeShotObj.subject_pose_direction}`
        : params.visualDna.optics_light_color.camera_framing,
      visualDna: params.visualDna,
      slotGuardrails: params.slotGuardrails,
    });

    const uniquePurged = Array.from(
      new Set([...accumulatedPurged, ...mainCompiled.purged_buzzwords])
    );

    return {
      promptTemplate: {
        ...mainCompiled,
        negative_prompt: params.negativePrompt,
        purged_buzzwords: uniquePurged,
      },
      derivedShots: syncedShots,
    };
  };

  const handleStepClick = (targetStep: RdStepNumber) => {
    if (targetStep > 1 && isStepLocked) {
      showToast(
        isReferenceDirty
          ? '参考底片已变更，请先点击「重新解析视觉方案」同步光学参数'
          : '请先在步骤 1 点击「开始解析视觉方案」提取当前参考图的光学参数',
        'info'
      );
      setCurrentStep(1);
      return;
    }
    if (
      targetStep >= 3 &&
      activeSession.current_analysis_id &&
      !currentAnalysis?.confirmed_at &&
      !visibleTrials.some(isApprovedTrial)
    ) {
      showToast('请先在 Step 2 确认视觉方案，再进入换人试拍', 'info');
      setCurrentStep(2);
      return;
    }
    setCurrentStep(targetStep);
  };

  const handleCreateNewSession = () => {
    const preset = STUDIO_RD_REFERENCE_PRESETS[1] || STUDIO_RD_REFERENCE_PRESETS[0];
    const defaultModel = officialModels[0];
    const modelName = defaultModel?.name || '林晓 (Lin Xiao)';
    const modelProfile = defaultModel
      ? `${defaultModel.character_profile.faceShape}，${defaultModel.character_profile.hairStyle}`
      : '东方清冷骨相';

    const nowStr = formatNowShort();
    const seq = String(rdSessions.length + 1).padStart(2, '0');
    const newId = `rd_sess_${Date.now()}`;
    const blank = createPendingSessionBlueprint(modelName, modelProfile);

    const newSession: ThemeRdSession = {
      id: newId,
      schema_version: 2,
      session_code: `RD-${nowStr.slice(0, 10).replace(/-/g, '')}-${seq}`,
      title: '未命名主题预研课题',
      subtitle: 'Editorial Theme Pre-Research',
      category: preset.category,
      status: 'extracting',
      title_source: 'default',
      title_history: [
        {
          title: '未命名主题预研课题',
          source: 'default',
          changed_at: nowStr,
          reason: '新建课题',
        },
      ],
      pending_title_suggestion: null,
      reference_source: {
        source_type: 'studio_library',
        platform_tag: preset.platformTag,
        image_url: preset.imageUrl,
        analyzed_image_url: undefined,
        draft_reference_hash: fingerprintReference(preset.imageUrl),
        director_note: preset.defaultDirectorNote,
        strip_original_identity: true,
      },
      reference_revisions: [],
      analysis_history: [],
      current_analysis_id: undefined,
      stand_in_model_id: defaultModel?.id || 'char_lin_xiao',
      visual_dna: blank.visualDna,
      prompt_template: blank.promptTemplate,
      derived_shots: blank.derivedShots,
      trial_shots: [],
      llm_call_ids: [],
      archived_image_asset_id: undefined,
      archived_prompt_asset_id: undefined,
      published_series_id: undefined,
      operator_name: `${currentUser.name} (${currentUser.title || '工坊总监'})`,
      created_at: nowStr,
      updated_at: nowStr,
    };

    saveRdSession(newSession);
    setActiveSessionId(newId);
    setCurrentStep(1);
    showToast('已新建独立预研课题，请选定参考底片后点击「开始解析视觉方案」', 'info');
  };

  // ACT-13 修正：弹层收起/状态更新时 upsert 常驻任务条
  const handleAgentJobUpsert = (job: AgentRunningJob) => {
    setAgentJobs((prev) => {
      const idx = prev.findIndex((j) => j.sessionId === job.sessionId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], ...job };
        return next;
      }
      return [job, ...prev];
    });
  };

  // 从任务条回接弹层（运行中回接 SSE，已完成回看产物）
  const handleOpenAgentJob = (job: AgentRunningJob) => {
    setResumeAgentJob(job);
    setShowAgentModal(true);
  };

  // ACT-13 升级：优先从一等 Run Artifacts 仓库水合产物（无 artifact 时回落 legacy llmLogs）
  const handleAgentExploreCompleted = async (
    agentSessionId: string,
    finalJson: Record<string, any> | null
  ) => {
    try {
      const [artResp, stateResp] = await Promise.all([
        fetch(`/api/rd/agent/artifacts/${agentSessionId}`).catch(() => null),
        fetch('/api/rd/state').catch(() => null),
      ]);

      const artData = artResp && artResp.ok ? await artResp.json() : null;
      const stateData = stateResp && stateResp.ok ? await stateResp.json() : null;

      const artifacts: Array<{
        id: string;
        kind: string;
        payload: any;
        createdAt?: string;
        executionMode?: string;
        metadata?: Record<string, any>;
      }> = Array.isArray(artData?.artifacts) ? artData.artifacts : [];

      const dnaArtifact = artifacts.find((a) => a.kind === 'visual_dna');
      const shotsArtifact = artifacts.find((a) => a.kind === 'derived_shots');

      const agentLogs = ((stateData?.llmLogs || []) as any[])
        .filter((l: any) => l.session_id === agentSessionId)
        .sort((a: any, b: any) =>
          String(b.created_at || '').localeCompare(String(a.created_at || ''))
        );
      const extractLog = agentLogs.find((l: any) => l.task_type === 'visual_dna_extract');
      const deriveLog = agentLogs.find((l: any) => l.task_type === 'multi_shot_derive');

      const parsedExtract =
        dnaArtifact?.payload || extractLog?.response_payload?.parsed_json;
      if (!parsedExtract?.visual_dna) {
        showToast('Agent 产物中未找到视觉 DNA，请改用「新建课题」手动预研', 'error');
        return;
      }

      const derivedShots =
        shotsArtifact?.payload?.derived_shots ||
        deriveLog?.response_payload?.parsed_json?.derived_shots ||
        parsedExtract.derived_shots ||
        [];

      const preset = STUDIO_RD_REFERENCE_PRESETS[1] || STUDIO_RD_REFERENCE_PRESETS[0];
      const referenceMeta = extractLog?.request_payload?.reference_meta || {};

      // 安全取回真实参考图路径，绝不把 "[站内资源 image/jpeg]" 之类占位文案当图片 URL
      const candidateUrls = [
        dnaArtifact?.metadata?.assetUrl,
        artData?.summary?.data?.asset_url,
        finalJson?.asset_url,
        referenceMeta.asset_url,
        referenceMeta.preview_url,
        displayReferenceImageUrl,
        preset.imageUrl,
      ];
      const referenceImageUrl =
        candidateUrls.find(
          (u): u is string =>
            typeof u === 'string' &&
            (u.startsWith('/') || u.startsWith('https://') || u.startsWith('http://'))
        ) || preset.imageUrl;

      const resolvedCategory =
        (typeof dnaArtifact?.metadata?.category === 'string' && dnaArtifact.metadata.category.trim()) ||
        (typeof finalJson?.category === 'string' && finalJson.category.trim()) ||
        activeSession.category ||
        '概念时尚';

      const defaultModel = officialModels[0];
      const modelName = defaultModel?.name || '林晓 (Lin Xiao)';
      const modelProfile = defaultModel
        ? `${defaultModel.character_profile.faceShape}，${defaultModel.character_profile.hairStyle}`
        : '东方清冷骨相';
      const nowStr = formatNowShort();
      const seq = String(rdSessions.length + 1).padStart(2, '0');

      const halfShot = derivedShots.find((s: any) => s.shot_type === 'half') || derivedShots[0];
      const compiled = compileFourSlotPrompt({
        standInModelName: modelName,
        standInModelProfile: modelProfile,
        slotStaging: halfShot
          ? `${halfShot.framing_and_angle}；${halfShot.subject_pose_direction}`
          : parsedExtract.visual_dna?.optics_light_color?.camera_framing || '',
        visualDna: parsedExtract.visual_dna,
        slotGuardrails: parsedExtract.slot_guardrails || '',
      });

      const referenceHash = fingerprintReference(referenceImageUrl);
      const newSessionId = `rd_sess_${Date.now()}`;
      const referenceId = `ref_${Date.now()}`;
      const analysisId = `ana_${Date.now()}`;
      const adoptedTitle =
        finalJson?.recommended_title ||
        artData?.summary?.recommendedTitle ||
        parsedExtract.suggested_title ||
        'AI 探索课题';
      const directorNote = `Agent 探索（${artData?.runtimeId || 'runtime'} · ${artData?.executionMode || 'simulated'}）：${
        finalJson?.reason || artData?.summary?.reason || ''
      }`.slice(0, 200);
      const promptTemplate = {
        ...compiled,
        negative_prompt: parsedExtract.negative_prompt || '',
      };
      const referenceRevision: RdReferenceRevision = {
        id: referenceId,
        source_type: 'agent_explore',
        platform_tag: 'AI 自主探索',
        image_url: referenceImageUrl,
        reference_hash: referenceHash,
        captured_at: dnaArtifact?.createdAt || extractLog?.created_at || nowStr,
      };
      const analysisSnapshot: RdVisualAnalysisSnapshot = {
        id: analysisId,
        session_id: newSessionId,
        reference_id: referenceId,
        reference_hash: referenceHash,
        analyzed_at: dnaArtifact?.createdAt || extractLog?.created_at || nowStr,
        analysis_model: extractLog?.model_name || artData?.runtimeId || 'agent',
        suggested_title: parsedExtract.suggested_title || adoptedTitle,
        suggested_subtitle: parsedExtract.suggested_subtitle,
        adopted_title: adoptedTitle,
        director_note: directorNote,
        strip_original_identity: true,
        visual_dna: parsedExtract.visual_dna,
        prompt_template: promptTemplate,
        derived_shots: derivedShots,
        llm_call_id: dnaArtifact?.metadata?.llmLogId || extractLog?.id,
      };

      const newSession: ThemeRdSession = {
        id: newSessionId,
        schema_version: 2,
        session_code: `RD-${nowStr.slice(0, 10).replace(/-/g, '')}-${seq}`,
        title: adoptedTitle,
        subtitle: parsedExtract.suggested_subtitle || 'Agent-Explored Theme',
        category: resolvedCategory,
        status: 'exploring',
        title_source: 'suggested',
        title_history: [
          {
            title: adoptedTitle,
            source: 'suggested',
            changed_at: nowStr,
            reason: 'AI 自主探索产物载入',
          },
        ],
        pending_title_suggestion: null,
        reference_source: {
          source_type: 'agent_explore',
          platform_tag: 'AI 自主探索',
          image_url: referenceImageUrl,
          analyzed_image_url: referenceImageUrl,
          analyzed_at: extractLog?.created_at || nowStr,
          analysis_model: extractLog?.model_name || 'agent',
          analysis_title: parsedExtract.suggested_title || adoptedTitle,
          draft_reference_hash: referenceHash,
          reference_hash: referenceHash,
          director_note: directorNote,
          strip_original_identity: true,
        },
        reference_revisions: [referenceRevision],
        analysis_history: [analysisSnapshot],
        current_analysis_id: analysisId,
        stand_in_model_id: defaultModel?.id || 'char_lin_xiao',
        visual_dna: parsedExtract.visual_dna,
        prompt_template: promptTemplate,
        derived_shots: derivedShots,
        trial_shots: [],
        llm_call_ids: agentLogs.map((l: any) => l.id),
        archived_image_asset_id: undefined,
        archived_prompt_asset_id: undefined,
        published_series_id: undefined,
        operator_name: `${currentUser.name} (${currentUser.title || '工坊总监'})`,
        created_at: nowStr,
        updated_at: nowStr,
      };

      saveRdSession(newSession);
      setActiveSessionId(newSession.id);
      setCurrentStep(2);
      showToast('AI 探索产物已载入预研会话，请人工校准后再试拍与归档', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : '回收 Agent 产物失败', 'error');
    }
  };

  const handleSelectSession = (sess: ThemeRdSession) => {
    setActiveSessionId(sess.id);
    const sessDirty =
      sess.status !== 'extracting' &&
      Boolean(sess.reference_source.analyzed_image_url) &&
      sess.reference_source.image_url !== sess.reference_source.analyzed_image_url;
    setCurrentStep(sess.status === 'extracting' || sessDirty ? 1 : 2);
  };

  const handleDeleteSession = (sessionId: string) => {
    if (rdSessions.length <= 1) return;
    deleteRdSession(sessionId);
    if (sessionId === activeSession.id) {
      const remaining = rdSessions.filter((s) => s.id !== sessionId);
      if (remaining[0]) {
        setActiveSessionId(remaining[0].id);
        setCurrentStep(remaining[0].status === 'extracting' ? 1 : 2);
      }
    }
    showToast('已删除该预研课题档案', 'info');
  };

  const handleUpdateReferenceDraft = (updates: {
    title?: string;
    titleSource?: RdTitleSource;
    category?: string;
    sourceType?: RdReferenceSourceType;
    platformTag?: RdPlatformTag;
    imageUrl?: string;
    directorNote?: string;
    stripOriginalIdentity?: boolean;
  }) => {
    const now = formatNowShort();
    const imageChanged =
      updates.imageUrl !== undefined &&
      updates.imageUrl !== activeSession.reference_source.image_url;
    const titleChanged =
      updates.title !== undefined && updates.title !== activeSession.title;
    const nextTitleSource: RdTitleSource | undefined = updates.titleSource
      ? updates.titleSource
      : titleChanged
        ? 'manual'
        : activeSession.title_source;
    const nextTitleHistory =
      titleChanged && updates.title
        ? [
            ...(activeSession.title_history || []),
            {
              title: updates.title,
              source: nextTitleSource || 'manual',
              changed_at: now,
              reason:
                updates.titleSource === 'suggested'
                  ? '采用解析建议标题'
                  : updates.titleSource === 'preset'
                    ? '采用预设课题名'
                    : '手动修改课题名',
            },
          ].slice(-20)
        : activeSession.title_history;

    commitSessionUpdate({
      title: updates.title !== undefined ? updates.title : activeSession.title,
      title_source: nextTitleSource,
      title_history: nextTitleHistory,
      // 参考图一旦更换，旧解析的标题建议不再适用于新图。
      pending_title_suggestion:
        imageChanged || titleChanged ? null : activeSession.pending_title_suggestion,
      category: updates.category !== undefined ? updates.category : activeSession.category,
      reference_source: {
        ...activeSession.reference_source,
        source_type:
          updates.sourceType !== undefined
            ? updates.sourceType
            : activeSession.reference_source.source_type,
        platform_tag:
          updates.platformTag !== undefined
            ? updates.platformTag
            : activeSession.reference_source.platform_tag,
        image_url:
          updates.imageUrl !== undefined
            ? updates.imageUrl
            : activeSession.reference_source.image_url,
        asset_id: imageChanged
          ? undefined
          : activeSession.reference_source.asset_id,
        draft_reference_hash: imageChanged
          ? fingerprintReference(updates.imageUrl || '')
          : activeSession.reference_source.draft_reference_hash,
        director_note:
          updates.directorNote !== undefined
            ? updates.directorNote
            : activeSession.reference_source.director_note,
        strip_original_identity:
          updates.stripOriginalIdentity !== undefined
            ? updates.stripOriginalIdentity
            : activeSession.reference_source.strip_original_identity,
      },
    });
  };

  // Step 1 -> Step 2: Multimodal Gemini Visual DNA Extraction
  const handleExtractVisualDna = async () => {
    setIsExtracting(true);

    try {
      const currentImageUrl = activeSession.reference_source.image_url;
      /**
       * 旧/默认/文件自动名不应作为解析输入，否则 fallback 或模型会把旧标题
       * 原样带回，重新解析后标题仍然错配。预设/解析建议/手动名保留上下文。
       */
      const titleCanCarryContext =
        !isReferenceDirty &&
        (activeSession.title_source === 'preset' ||
          activeSession.title_source === 'suggested' ||
          activeSession.title_source === 'manual');
      const titleForExtraction =
        activeSession.title === '未命名主题预研课题' || !titleCanCarryContext
          ? ''
          : activeSession.title;
      const result = await extractVisualDnaFromReference({
        sessionId: activeSession.id,
        title: titleForExtraction,
        category: activeSession.category,
        referenceImageUrl: currentImageUrl,
        sourceType: activeSession.reference_source.source_type,
        platformTag: activeSession.reference_source.platform_tag,
        directorNote: activeSession.reference_source.director_note,
        stripOriginalIdentity: activeSession.reference_source.strip_original_identity,
        standInModelId: activeSession.stand_in_model_id,
      });

      const modelObj =
        officialModels.find((m) => m.id === activeSession.stand_in_model_id) ||
        officialModels[0];
      const modelName = modelObj?.name || '林晓 (Lin Xiao)';
      const modelProfile = modelObj
        ? `${modelObj.character_profile.faceShape}，${modelObj.character_profile.hairStyle}`
        : '东方清冷骨相';

      const halfShot =
        result.derivedShots.find((s) => s.shot_type === 'half') || result.derivedShots[0];

      const compiled = compileFourSlotPrompt({
        standInModelName: modelName,
        standInModelProfile: modelProfile,
        slotStaging: halfShot
          ? `${halfShot.framing_and_angle}；${halfShot.subject_pose_direction}`
          : result.visualDna.optics_light_color.camera_framing,
        visualDna: result.visualDna,
        slotGuardrails: result.slotGuardrails,
      });

      const mergedPurged = Array.from(
        new Set([...(result.purgedBuzzwords || []), ...compiled.purged_buzzwords])
      );

      const nextCallIds = result.llmRecord
        ? [result.llmRecord.id, ...activeSession.llm_call_ids]
        : activeSession.llm_call_ids;

      const nowStr = formatNowShort();
      const referenceHash = fingerprintReference(currentImageUrl);
      const promptTemplate = {
        ...compiled,
        negative_prompt: result.negativePrompt,
        purged_buzzwords: mergedPurged,
      };

      const referenceAsset = ensureImageAsset({
        url: currentImageUrl,
        title: `${activeSession.session_code} · 参考底片`,
        sourceType: 'rd_reference',
        tags: ['主题预研', '参考底片'],
        visibility: 'private',
      });

      // 同一张图复用参考版本，避免 Base64 在每次解析时重复膨胀。
      const existingReference = (activeSession.reference_revisions || []).find(
        (revision) => revision.reference_hash === referenceHash
      );
      const referenceRevision: RdReferenceRevision = existingReference
        ? {
            ...existingReference,
            asset_id: existingReference.asset_id || referenceAsset.id,
            source_type: activeSession.reference_source.source_type,
            platform_tag: activeSession.reference_source.platform_tag,
          }
        : {
            id: `ref_${Date.now()}`,
            asset_id: referenceAsset.id,
            source_type: activeSession.reference_source.source_type,
            platform_tag: activeSession.reference_source.platform_tag,
            image_url: currentImageUrl,
            reference_hash: referenceHash,
            captured_at: nowStr,
          };
      const analysisId = `ana_${Date.now()}`;

      const titleState = reconcileRdTitle({
        currentTitle: activeSession.title,
        currentSource: activeSession.title_source,
        currentHistory: activeSession.title_history,
        suggestedTitle: result.suggestedTitle,
        analysisId,
        now: nowStr,
        reason:
          activeSession.title_source === 'manual'
            ? '重新解析后采用建议标题'
            : '重新解析自动对齐课题名',
      });

      const analysisSnapshot: RdVisualAnalysisSnapshot = {
        id: analysisId,
        session_id: activeSession.id,
        reference_id: referenceRevision.id,
        reference_asset_id: referenceAsset.id,
        reference_hash: referenceHash,
        analyzed_at: nowStr,
        analysis_model: result.llmRecord?.model_name || 'structured-fallback',
        suggested_title: result.suggestedTitle || titleState.title,
        suggested_subtitle: result.suggestedSubtitle,
        adopted_title: titleState.title,
        director_note: activeSession.reference_source.director_note,
        strip_original_identity:
          activeSession.reference_source.strip_original_identity,
        visual_dna: result.visualDna,
        prompt_template: promptTemplate,
        derived_shots: result.derivedShots,
        llm_call_id: result.llmRecord?.id,
      };

      const nextReferenceRevisions = existingReference
        ? (activeSession.reference_revisions || []).map((revision) =>
            revision.id === existingReference.id ? referenceRevision : revision
          )
        : [referenceRevision, ...(activeSession.reference_revisions || [])];

      commitSessionUpdate({
        title: titleState.title,
        title_source: titleState.title_source,
        title_history: titleState.title_history,
        pending_title_suggestion: titleState.pending_title_suggestion,
        subtitle: result.suggestedSubtitle || activeSession.subtitle,
        status: 'exploring',
        reference_source: {
          ...activeSession.reference_source,
          asset_id: referenceAsset.id,
          analyzed_image_url: currentImageUrl,
          analyzed_at: nowStr,
          analysis_model: result.llmRecord?.model_name || 'structured-fallback',
          analysis_title: result.suggestedTitle || titleState.title,
          draft_reference_hash: referenceHash,
          reference_hash: referenceHash,
        },
        reference_revisions: nextReferenceRevisions,
        analysis_history: [
          analysisSnapshot,
          ...(activeSession.analysis_history || []),
        ],
        current_analysis_id: analysisId,
        visual_dna: result.visualDna,
        prompt_template: promptTemplate,
        derived_shots: result.derivedShots,
        llm_call_ids: nextCallIds,
      });

      setCurrentStep(2);
      const version = (activeSession.analysis_history?.length || 0) + 1;
      showToast(
        titleState.adopted
          ? `视觉方案 v${version} 解析完成，课题名已自动对齐为「${titleState.title}」`
          : `视觉方案 v${version} 解析完成；建议标题「${
              titleState.pending_title_suggestion?.title || titleState.title
            }」待确认`,
        'success'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '解析请求异常';
      showToast(msg, 'error');
    } finally {
      setIsExtracting(false);
    }
  };

  /** 切回已解析过的参考图时，直接恢复该版本，不再重复调用模型。 */
  const handleRestoreAnalysis = (analysisId: string) => {
    const target = (activeSession.analysis_history || []).find(
      (analysis) => analysis.id === analysisId
    );
    if (!target) {
      showToast('未找到该解析版本，请重新解析当前参考图', 'error');
      return;
    }
    const revision = (activeSession.reference_revisions || []).find(
      (item) => item.id === target.reference_id
    );
    if (!revision) {
      showToast('该版本的参考底片已不可用，请重新解析当前参考图', 'error');
      return;
    }

    const now = formatNowShort();
    const restoredImageUrl = resolveImageAssetUrl(
      imageAssets,
      target.reference_asset_id || revision.asset_id,
      revision.image_url
    );
    const titleState = reconcileRdTitle({
      currentTitle: activeSession.title,
      currentSource: activeSession.title_source,
      currentHistory: activeSession.title_history,
      suggestedTitle: target.suggested_title,
      analysisId: target.id,
      now,
      reason: `恢复 ${target.analyzed_at} 解析版本`,
    });
    const restoredTrials = activeSession.trial_shots.filter(
      (trial) => trial.analysis_id === target.id
    );
    const nextStatus: ThemeRdSession['status'] =
      activeSession.status === 'archived_asset' ||
      Boolean(activeSession.published_series_id)
        ? activeSession.status
        : restoredTrials.some(isApprovedTrial)
          ? 'verified'
          : 'exploring';

    commitSessionUpdate({
      status: nextStatus,
      title: titleState.title,
      title_source: titleState.title_source,
      title_history: titleState.title_history,
      pending_title_suggestion: titleState.pending_title_suggestion,
      reference_source: {
        ...activeSession.reference_source,
        asset_id: target.reference_asset_id || revision.asset_id,
        image_url: restoredImageUrl,
        analyzed_image_url: restoredImageUrl,
        analyzed_at: target.analyzed_at,
        analysis_model: target.analysis_model,
        analysis_title: target.suggested_title,
        draft_reference_hash: target.reference_hash,
        reference_hash: target.reference_hash,
      },
      current_analysis_id: target.id,
      visual_dna: target.visual_dna,
      prompt_template: target.prompt_template,
      derived_shots: target.derived_shots,
    });

    setCurrentStep(2);
    showToast(
      `已恢复 ${target.analyzed_at} 的解析版本；试拍记录按该版本隔离，历史版本仍保留`,
      'success'
    );
  };

  const handleAdoptAnalysisTitle = (nextTitle: string) => {
    const trimmed = nextTitle.trim();
    if (!trimmed || trimmed === activeSession.title) return;
    const now = formatNowShort();
    const nextHistory = [
      ...(activeSession.title_history || []),
      {
        title: trimmed,
        source: 'suggested' as const,
        changed_at: now,
        reason: '采用解析建议标题',
      },
    ].slice(-20);
    const nextAnalysisHistory = (activeSession.analysis_history || []).map(
      (analysis) =>
        analysis.id === activeSession.pending_title_suggestion?.analysis_id ||
        analysis.id === activeSession.current_analysis_id
          ? { ...analysis, adopted_title: trimmed }
          : analysis
    );
    commitSessionUpdate({
      title: trimmed,
      title_source: 'suggested',
      title_history: nextHistory,
      pending_title_suggestion: null,
      analysis_history: nextAnalysisHistory,
    });
    showToast(`课题名已更新为「${trimmed}」`, 'success');
  };

  const handleAdoptSuggestedTitle = () => {
    const suggestion = activeSession.pending_title_suggestion;
    if (!suggestion) return;
    handleAdoptAnalysisTitle(suggestion.title);
  };

  const handleDismissSuggestedTitle = () => {
    commitSessionUpdate({ pending_title_suggestion: null });
    showToast('已保留当前课题名；建议标题仍保存在解析快照中，可随时回看', 'info');
  };

  const handleConfirmAnalysis = () => {
    if (!activeSession.current_analysis_id || !activeSession.analysis_history) return;
    const now = formatNowShort();
    const nextHistory = activeSession.analysis_history.map((analysis) =>
      analysis.id === activeSession.current_analysis_id
        ? { ...analysis, confirmed_at: analysis.confirmed_at || now }
        : analysis
    );
    commitSessionUpdate({ analysis_history: nextHistory });
  };

  const handleUpdateSessionMeta = (updates: {
    title?: string;
    subtitle?: string;
    category?: string;
  }) => {
    const titleChanged =
      updates.title !== undefined && updates.title !== activeSession.title;
    commitSessionUpdate({
      ...updates,
      ...(titleChanged
        ? {
            title_source: 'manual' as const,
            title_history: [
              ...(activeSession.title_history || []),
              {
                title: updates.title || '',
                source: 'manual' as const,
                changed_at: formatNowShort(),
                reason: '归档阶段手动修改课题名',
              },
            ].slice(-20),
            pending_title_suggestion: null,
          }
        : {}),
    });
  };

  // Editing Visual DNA re-syncs BOTH prompt_template AND all 3 derived_shots!
  const handleChangeVisualDna = (nextDna: VisualDnaBlueprint) => {
    const synced = buildRecompiledPrompts({
      visualDna: nextDna,
      standInModelId: activeSession.stand_in_model_id,
      derivedShots: activeSession.derived_shots,
      slotGuardrails: activeSession.prompt_template.slot_guardrails,
      negativePrompt: activeSession.prompt_template.negative_prompt,
      existingPurged: activeSession.prompt_template.purged_buzzwords,
    });

    commitSessionUpdate({
      visual_dna: nextDna,
      prompt_template: synced.promptTemplate,
      derived_shots: synced.derivedShots,
    });
  };

  const handleRederiveMultiShots = async () => {
    setIsDeriving(true);

    try {
      const res = await deriveMultiShotFromDna({
        sessionId: activeSession.id,
        visualDna: activeSession.visual_dna,
        standInModelId: activeSession.stand_in_model_id,
        slotGuardrails: activeSession.prompt_template.slot_guardrails,
      });

      const nextCallIds = res.llmRecord
        ? [res.llmRecord.id, ...activeSession.llm_call_ids]
        : activeSession.llm_call_ids;

      commitSessionUpdate({
        derived_shots: res.derivedShots,
        llm_call_ids: nextCallIds,
      });

      showToast('已按最新参数同步更新三机位分镜与底层提示词', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : '推演失败', 'error');
    } finally {
      setIsDeriving(false);
    }
  };

  const handleSelectStandInModel = (modelId: string) => {
    const synced = buildRecompiledPrompts({
      visualDna: activeSession.visual_dna,
      standInModelId: modelId,
      derivedShots: activeSession.derived_shots,
      slotGuardrails: activeSession.prompt_template.slot_guardrails,
      negativePrompt: activeSession.prompt_template.negative_prompt,
      existingPurged: activeSession.prompt_template.purged_buzzwords,
    });

    commitSessionUpdate({
      stand_in_model_id: modelId,
      derived_shots: synced.derivedShots,
      prompt_template: synced.promptTemplate,
    });
  };

  const handleUpdatePromptTemplate = (updates: Partial<StructuredPromptTemplate>) => {
    // If Slot D guardrails changed, recompile all shots so trial shoots pick up the new guardrail
    if (
      updates.slot_guardrails !== undefined &&
      updates.slot_guardrails !== activeSession.prompt_template.slot_guardrails
    ) {
      const synced = buildRecompiledPrompts({
        visualDna: activeSession.visual_dna,
        standInModelId: activeSession.stand_in_model_id,
        derivedShots: activeSession.derived_shots,
        slotGuardrails: updates.slot_guardrails,
        negativePrompt:
          updates.negative_prompt ?? activeSession.prompt_template.negative_prompt,
        existingPurged: activeSession.prompt_template.purged_buzzwords,
      });

      commitSessionUpdate({
        prompt_template: {
          ...synced.promptTemplate,
          ...updates,
        },
        derived_shots: synced.derivedShots,
      });
      return;
    }

    commitSessionUpdate({
      prompt_template: {
        ...activeSession.prompt_template,
        ...updates,
      },
    });
  };

  const handleUpdateDerivedShotPrompt = (
    shotType: RdShotScaleType,
    updates: Partial<DerivedShotSpec>
  ) => {
    const nextShots = activeSession.derived_shots.map((s) =>
      s.shot_type === shotType ? { ...s, ...updates } : s
    );
    commitSessionUpdate({ derived_shots: nextShots });
  };

  const handleRecompileSingleShot = (shotType: RdShotScaleType) => {
    const target = activeSession.derived_shots.find((s) => s.shot_type === shotType);
    if (!target) return;

    const modelObj =
      officialModels.find((m) => m.id === activeSession.stand_in_model_id) ||
      officialModels[0];
    const modelName = modelObj?.name || '林晓 (Lin Xiao)';
    const modelProfile = modelObj
      ? `${modelObj.character_profile.faceShape}，${modelObj.character_profile.hairStyle}`
      : '东方清冷骨相';

    const comp = compileFourSlotPrompt({
      standInModelName: modelName,
      standInModelProfile: modelProfile,
      slotStaging: `${target.framing_and_angle}；${target.subject_pose_direction}`,
      visualDna: activeSession.visual_dna,
      slotGuardrails: activeSession.prompt_template.slot_guardrails,
    });

    handleUpdateDerivedShotPrompt(shotType, {
      compiled_prompt_zh: comp.compiled_prompt_zh,
      compiled_prompt_en: comp.compiled_prompt_en,
    });
    showToast('已按当前四槽位参数重新编译该机位提示词', 'info');
  };

  const executeSingleShotVerify = async (
    shotType: RdShotScaleType
  ): Promise<{
    trial: RdTrialShotRecord;
    llmCallId?: string;
  } | null> => {
    const targetShot =
      activeSession.derived_shots.find((s) => s.shot_type === shotType) ||
      activeSession.derived_shots[0];
    if (!targetShot) return null;

    const modelObj =
      officialModels.find((m) => m.id === activeSession.stand_in_model_id) ||
      officialModels[0];

    const res = await verifyTrialShoot({
      sessionId: activeSession.id,
      shotType,
      shotTitle: targetShot.title,
      standInModelId: activeSession.stand_in_model_id,
      compiledPromptEn: targetShot.compiled_prompt_en,
      negativePrompt: activeSession.prompt_template.negative_prompt,
      visualDna: activeSession.visual_dna,
    });

    const previewImg =
      modelObj?.purified_image_url ||
      modelObj?.cover_image_url ||
      activeSession.reference_source.image_url;

    const outputAsset = ensureImageAsset({
      url: previewImg,
      title: `${activeSession.session_code} · ${targetShot.shot_code} 试拍审校`,
      sourceType: 'trial_output',
      tags: ['主题预研', '试拍审校'],
      visibility: 'private',
    });

    const newTrial: RdTrialShotRecord = {
      id: `trial_${Date.now()}_${shotType}_${Math.random().toString(36).slice(2, 5)}`,
      session_id: activeSession.id,
      analysis_id: activeSession.current_analysis_id,
      shot_type: shotType,
      shot_title: `${targetShot.shot_code} · ${targetShot.title}`,
      stand_in_model_id: modelObj?.id || activeSession.stand_in_model_id,
      stand_in_model_name: modelObj?.name || '林晓 (Lin Xiao)',
      camera_summary: res.verification.refined_camera_summary,
      prompt_snapshot: targetShot.compiled_prompt_en,
      negative_prompt_snapshot: activeSession.prompt_template.negative_prompt,
      output_asset_id: outputAsset.id,
      output_image_url: previewImg,
      optical_review_note: res.verification.optical_review_note,
      hierarchy_check_passed: res.verification.hierarchy_check_passed,
      review_source: res.verification.review_source,
      selected_for_lookbook: true,
      llm_call_id: res.llmRecord?.id,
      created_at: formatNowShort(),
    };

    return { trial: newTrial, llmCallId: res.llmRecord?.id };
  };

  const handleRunTrialShoot = async () => {
    setIsVerifyingShoot(true);
    try {
      const outcome = await executeSingleShotVerify(activeShotType);
      if (!outcome) return;

      const nextCallIds = outcome.llmCallId
        ? [outcome.llmCallId, ...activeSession.llm_call_ids]
        : activeSession.llm_call_ids;

      const nextTrials = [outcome.trial, ...activeSession.trial_shots];
      const currentAnalysisTrials = activeSession.current_analysis_id
        ? nextTrials.filter(
            (trial) => trial.analysis_id === activeSession.current_analysis_id
          )
        : nextTrials;
      const nextStatus =
        activeSession.status === 'archived_asset' ||
        Boolean(activeSession.published_series_id)
          ? activeSession.status
          : currentAnalysisTrials.some(isApprovedTrial)
            ? 'verified'
            : 'exploring';

      commitSessionUpdate({
        status: nextStatus,
        trial_shots: nextTrials,
        llm_call_ids: nextCallIds,
      });

      showToast(
        isApprovedTrial(outcome.trial)
          ? `「${outcome.trial.shot_title}」试拍完成并记入候选池`
          : `「${outcome.trial.shot_title}」为结构化占位审校，未通过，不能进入上架候选`,
        isApprovedTrial(outcome.trial) ? 'success' : 'info'
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : '试拍审校异常', 'error');
    } finally {
      setIsVerifyingShoot(false);
    }
  };

  const handleRunBatchThreeShots = async () => {
    setIsVerifyingShoot(true);
    try {
      const shotOrder: RdShotScaleType[] = ['full', 'half', 'macro'];
      // 单镜失败不应丢掉其余已成功的审校记录：用 allSettled 保留部分成功。
      const settled = await Promise.allSettled(
        shotOrder.map((st) => executeSingleShotVerify(st))
      );
      const validResults = settled.flatMap((result) =>
        result.status === 'fulfilled' && result.value ? [result.value] : []
      );
      const failedCount = settled.filter((result) => result.status === 'rejected').length;
      if (validResults.length === 0) {
        const firstError = settled.find((result) => result.status === 'rejected');
        throw new Error(
          firstError && firstError.status === 'rejected' && firstError.reason instanceof Error
            ? firstError.reason.message
            : '三机位连拍未返回有效审校记录'
        );
      }

      const createdTrials = validResults.map((r) => r.trial);
      const createdCallIds = validResults
        .map((r) => r.llmCallId)
        .filter((id): id is string => Boolean(id));

      const nextTrials = [...createdTrials.reverse(), ...activeSession.trial_shots];
      const currentAnalysisTrials = activeSession.current_analysis_id
        ? nextTrials.filter(
            (trial) => trial.analysis_id === activeSession.current_analysis_id
          )
        : nextTrials;
      const nextStatus =
        activeSession.status === 'archived_asset' ||
        Boolean(activeSession.published_series_id)
          ? activeSession.status
          : currentAnalysisTrials.some(isApprovedTrial)
            ? 'verified'
            : 'exploring';

      commitSessionUpdate({
        status: nextStatus,
        trial_shots: nextTrials,
        llm_call_ids: [...createdCallIds, ...activeSession.llm_call_ids],
      });

      const createdApproved = createdTrials.filter(isApprovedTrial).length;
      showToast(
        createdApproved === 0
          ? '三机位返回结构化占位审校，未通过上架门禁；请配置模型或人工复核。'
          : validResults.length === shotOrder.length
            ? `已完成当前模特「全景 / 半身 / 特写」三机位连拍审校（通过 ${createdApproved} 镜）`
            : `已完成 ${validResults.length}/3 镜审校，${failedCount} 镜失败；成功记录已保留，可单镜重试。`,
        createdApproved > 0 ? (validResults.length === shotOrder.length ? 'success' : 'info') : 'info'
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : '三机位连拍异常', 'error');
    } finally {
      setIsVerifyingShoot(false);
    }
  };

  const handleToggleTrialShotForLookbook = (trialId: string) => {
    const nextTrials = activeSession.trial_shots.map((t) =>
      t.id === trialId ? { ...t, selected_for_lookbook: !t.selected_for_lookbook } : t
    );
    commitSessionUpdate({ trial_shots: nextTrials });
  };

  const handleDeleteTrialShot = (trialId: string) => {
    const nextTrials = activeSession.trial_shots.filter((t) => t.id !== trialId);
    commitSessionUpdate({ trial_shots: nextTrials });
  };

  const handleArchiveToCoreAssets = (titleOverride?: string) => {
    const sessionTitle = (titleOverride ?? activeSession.title).trim();
    if (!sessionTitle) {
      showToast('请先填写主题中文名称', 'error');
      return;
    }
    setIsArchiving(true);
    try {
      const dna = activeSession.visual_dna;
      const reverseAnalysisPayload = {
        colorGrading: `${dna.optics_light_color.color_relationship.dominant_hex} / ${dna.optics_light_color.color_relationship.accent_hex} · ${dna.optics_light_color.color_relationship.color_contrast_rule}`,
        lightingType: dna.optics_light_color.lighting_direction,
        cameraSetup: `${dna.optics_light_color.camera_framing} · ${dna.optics_light_color.lens_perspective}`,
        materials: dna.optics_light_color.color_relationship.surface_micro_texture,
        transferableRule: `${dna.narrative_hierarchy.theme_narrative}（背景减法：${dna.staging_subtraction.background_control}）`,
      };

      // 参考底片在解析时已落为 ImageAsset；归档复用它，不重复创建。
      let finalImgId =
        activeSession.archived_image_asset_id ||
        activeSession.reference_source.asset_id;
      const existingImg = finalImgId
        ? imageAssets.find((img) => img.id === finalImgId)
        : undefined;

      if (existingImg && finalImgId) {
        updateImageAsset(finalImgId, {
          title: `${sessionTitle} · 视觉参考底片`,
          storage_url: displayReferenceImageUrl,
          tags: [
            activeSession.category,
            activeSession.reference_source.platform_tag,
            '视觉方案归档',
          ],
          visibility: 'published',
          reverse_analysis: reverseAnalysisPayload,
        });
      } else {
        const savedImg = addImageAsset({
          title: `${sessionTitle} · 视觉参考底片`,
          storage_url: displayReferenceImageUrl,
          source_type: 'reference_analyzed',
          tags: [
            activeSession.category,
            activeSession.reference_source.platform_tag,
            '视觉方案归档',
          ],
          visibility: 'published',
          reverse_analysis: reverseAnalysisPayload,
        });
        finalImgId = savedImg.id;
      }

      const modelObj = officialModels.find(
        (m) => m.id === activeSession.stand_in_model_id
      );

      let finalPromptId = activeSession.archived_prompt_asset_id;
      const existingPrompt = finalPromptId
        ? promptAssets.find((p) => p.id === finalPromptId)
        : undefined;

      if (existingPrompt && finalPromptId) {
        addPromptVersion(finalPromptId, {
          prompt_text: activeSession.prompt_template.compiled_prompt_en,
          negative_prompt: activeSession.prompt_template.negative_prompt,
          target_model: 'Midjourney v6.1',
          changelog: `由主题预研课题 ${activeSession.session_code} 同步修订参数`,
          input_snapshot: {
            character_name: modelObj?.name,
            series_title: sessionTitle,
          },
        });
      } else {
        const savedPrompt = savePromptAsset({
          title: `${sessionTitle} · 四槽位专业摄影模板`,
          body: activeSession.prompt_template.compiled_prompt_en,
          negative_prompt: activeSession.prompt_template.negative_prompt,
          target_model: 'Midjourney v6.1',
          tags: [activeSession.category, '四槽位解耦', '主题预研沉淀'],
          visibility: 'published',
          character_id: modelObj?.id,
          character_name: modelObj?.name,
          initialChangelog: `由主题预研档案 ${activeSession.session_code} 编译归档`,
        });
        finalPromptId = savedPrompt.id;
      }

      const nextStatus = activeSession.published_series_id
        ? activeSession.status
        : 'archived_asset';

      commitSessionUpdate({
        title: sessionTitle,
        ...(sessionTitle !== activeSession.title
          ? {
              title_source: 'manual' as const,
              title_history: [
                ...(activeSession.title_history || []),
                {
                  title: sessionTitle,
                  source: 'manual' as const,
                  changed_at: formatNowShort(),
                  reason: '归档阶段手动修改课题名',
                },
              ].slice(-20),
              pending_title_suggestion: null,
            }
          : {}),
        status: nextStatus,
        archived_image_asset_id: finalImgId,
        archived_prompt_asset_id: finalPromptId,
      });

      if (existingImg && existingPrompt) {
        showToast('已同步更新「核心资产」中的光学底片与提示词修订版本', 'success');
      }
    } finally {
      setIsArchiving(false);
    }
  };

  const handlePackageAsSeries = (
    publishImmediately: boolean,
    titleOverride?: string
  ) => {
    // 标题输入在 blur 时落库，点击封装可能发生在 blur 状态更新完成前；
    // 因此直接接收 Step 4 的标题草稿，避免样册使用旧标题。
    const seriesTitle = (titleOverride ?? activeSession.title).trim();
    if (!seriesTitle) {
      showToast('请先填写主题中文名称', 'error');
      return;
    }


    // ACT-03 归档质检门禁：无真实试拍通过记录不允许打包上架。
    // review_source 为 structured_fallback / fallback_after_error 的审校
    // 是无密钥时的占位产物，不构成「已核验」。
    const verifiedTrials = visibleTrials.filter(
      (t) => t.hierarchy_check_passed && t.llm_call_id
    );
    const realTrialPassed = verifiedTrials.some((t) => {
      const record = llmInvocationLogs.find((log) => log.id === t.llm_call_id);
      return record && record.execution_mode === 'live_api';
    });
    if (!realTrialPassed) {
      showToast(
        '归档被拦截：本课题没有通过真实审校的试拍记录（当前均为占位审校）。请配置真实生成能力后重新试拍，或经摄影总监人工确认后使用「强制归档」。',
        'error'
      );
      return;
    }

    setIsArchiving(true);
    try {
      const dna = activeSession.visual_dna;
      const colors = dna.optics_light_color.color_relationship;
      const selectedTrials = displayTrials.filter(
        (t) =>
          t.selected_for_lookbook &&
          t.hierarchy_check_passed &&
          t.review_source !== 'structured_fallback' &&
          t.review_source !== 'fallback_after_error'
      );

      const useTrialAsCover =
        coverPreference === 'selected_trial' && selectedTrials.length > 0;
      const resolvedCoverUrl = useTrialAsCover
        ? selectedTrials[0].output_image_url
        : displayReferenceImageUrl;

      const shotPlan: ShotPlanItem[] = activeSession.derived_shots.map((ds, idx) => ({
        id: `sp_${Date.now()}_${idx + 1}`,
        shot_number: idx + 1,
        name: ds.title,
        camera_angle: ds.framing_and_angle,
        lens_choice: ds.lens_and_aperture,
        framing: ds.shot_code,
        focus_keypoint: ds.subject_pose_direction,
        lighting_atmosphere: `${dna.optics_light_color.lighting_direction} · ${ds.background_control_note}`,
      }));

      const sampleUrls = Array.from(
        new Set([
          resolvedCoverUrl,
          displayReferenceImageUrl,
          ...selectedTrials.map((t) => t.output_image_url),
        ])
      );

      // 样册只持有素材引用：封面、内页、参考母版都落到 ImageAsset。
      const ensureSeriesAsset = (url: string, title: string) =>
        ensureImageAsset({
          url,
          title,
          sourceType: 'series_plate',
          tags: ['主题样册', '素材引用'],
          visibility: 'published',
        });
      const coverAsset = ensureSeriesAsset(resolvedCoverUrl, `${seriesTitle} · 封面`);
      const referenceAsset = ensureSeriesAsset(
        displayReferenceImageUrl,
        `${seriesTitle} · 参考母版`
      );
      const sampleAssetIds = Array.from(
        new Set(
          sampleUrls.map(
            (url) => ensureSeriesAsset(url, `${seriesTitle} · 样册内页`).id
          )
        )
      );

      const mapScale = (shotType: RdShotScaleType): LookbookShotScale => {
        if (shotType === 'full') return 'wide';
        if (shotType === 'half') return 'medium';
        return 'closeup';
      };

      const packagedPlates: LookbookPlate[] = useTrialAsCover
        ? [
            ...selectedTrials.map((trial, tIdx) => ({
              id: `plt_${Date.now()}_trial_${tIdx + 1}`,
              image_asset_id: ensureSeriesAsset(
                trial.output_image_url,
                `${seriesTitle} · ${trial.shot_title}`
              ).id,
              image_url: trial.output_image_url,
              title:
                tIdx === 0
                  ? `${seriesTitle} · 封面主片 (${trial.stand_in_model_name.split(' ')[0]})`
                  : `${trial.shot_title} (${trial.stand_in_model_name.split(' ')[0]})`,
              shot_scale: mapScale(trial.shot_type),
              camera_spec: trial.camera_summary,
              lighting_note: dna.optics_light_color.lighting_direction,
              caption: trial.optical_review_note,
              is_cover: tIdx === 0,
              sort_order: tIdx + 1,
            })),
            {
              id: `plt_${Date.now()}_ref`,
              image_asset_id: referenceAsset.id,
              image_url: displayReferenceImageUrl,
              title: `${seriesTitle} · 灵感光色母版`,
              shot_scale: 'candid',
              camera_spec: `${dna.optics_light_color.camera_framing} · ${dna.optics_light_color.lens_perspective}`,
              lighting_note: dna.optics_light_color.lighting_direction,
              caption: dna.narrative_hierarchy.primary_anchor,
              is_cover: false,
              sort_order: selectedTrials.length + 1,
            },
          ]
        : [
            {
              id: `plt_${Date.now()}_cover`,
              image_asset_id: referenceAsset.id,
              image_url: displayReferenceImageUrl,
              title: `${seriesTitle} · 封面主片`,
              shot_scale: 'wide',
              camera_spec: `${dna.optics_light_color.camera_framing} · ${dna.optics_light_color.lens_perspective}`,
              lighting_note: dna.optics_light_color.lighting_direction,
              caption: dna.narrative_hierarchy.primary_anchor,
              is_cover: true,
              sort_order: 1,
            },
            ...selectedTrials.map((trial, tIdx) => ({
              id: `plt_${Date.now()}_${tIdx + 1}`,
              image_asset_id: ensureSeriesAsset(
                trial.output_image_url,
                `${seriesTitle} · ${trial.shot_title}`
              ).id,
              image_url: trial.output_image_url,
              title: `${trial.shot_title} (${trial.stand_in_model_name.split(' ')[0]})`,
              shot_scale: mapScale(trial.shot_type),
              camera_spec: trial.camera_summary,
              lighting_note: dna.optics_light_color.lighting_direction,
              caption: trial.optical_review_note,
              is_cover: false,
              sort_order: tIdx + 2,
            })),
          ];

      const createdSeries = addSeries({
        id: activeSession.published_series_id,
        title: seriesTitle,
        subtitle: activeSession.subtitle || 'Editorial Theme Lookbook',
        category: activeSession.category,
        cover_asset_id: coverAsset.id,
        cover_image_url: resolvedCoverUrl,
        sample_asset_ids: sampleAssetIds,
        sample_image_urls: sampleUrls,
        plates: packagedPlates,
        source_session_id: activeSession.id,
        source_analysis_id: activeSession.current_analysis_id,
        description: `${dna.narrative_hierarchy.theme_narrative} 第一视觉焦点：${dna.narrative_hierarchy.primary_anchor}。`,
        publication_status: publishImmediately ? 'published' : 'draft',
        visual_specification: {
          category: activeSession.category,
          visual_style: dna.narrative_hierarchy.secondary_guide,
          mood: dna.narrative_hierarchy.primary_anchor,
          location: dna.staging_subtraction.scene_layers,
          lighting_design: dna.optics_light_color.lighting_direction,
          camera_setup: `${dna.optics_light_color.camera_framing} · ${dna.optics_light_color.lens_perspective}`,
          color_palette: [
            colors.dominant_hex,
            colors.secondary_hex,
            colors.accent_hex,
            colors.skin_anchor_hex,
          ],
          wardrobe_direction: dna.identity_stripping_note,
          texture_and_grain: colors.surface_micro_texture,
        },
        shot_plan: shotPlan,
        consistency_rules: [
          dna.staging_subtraction.background_control,
          colors.color_contrast_rule,
          activeSession.prompt_template.slot_guardrails,
        ],
        author_name: currentUser.name,
      });

      commitSessionUpdate({
        title: seriesTitle,
        ...(seriesTitle !== activeSession.title
          ? {
              title_source: 'manual' as const,
              title_history: [
                ...(activeSession.title_history || []),
                {
                  title: seriesTitle,
                  source: 'manual' as const,
                  changed_at: formatNowShort(),
                  reason: '归档阶段手动修改课题名',
                },
              ].slice(-20),
              pending_title_suggestion: null,
            }
          : {}),
        status:
          activeSession.status === 'archived_asset'
            ? 'archived_asset'
            : 'verified',
        published_series_id: createdSeries.id,
      });

      if (publishImmediately) {
        setCurrentView('admin-series');
      }
    } finally {
      setIsArchiving(false);
    }
  };

  return (
    <div className="space-y-5 min-w-0 anim-console-enter">
      {/* Clean Page Header with Compact Non-Overflowing Auxiliary Triggers */}
      <AdminPageHeader
        kicker="03 · 主题预研"
        title="主题预研"
        description="从参考图提纯摄影方案，验证签约模特三机位，再归档上架。"
        helpSpec={{
          title: '主题预研 · 四步标准作业流',
          boundary:
            '主线聚焦「选图 → 确认方案 → 换人试拍 → 归档上架」；底层提示词模板、精细光学微调与大模型调用日志均按需在侧边抽屉查看。',
          workflows: [
            {
              label: '选定参考图',
              detail: '选择示例、上传或 Ctrl+V 粘贴灵感大片，自动剥离原图野生人物五官。',
            },
            {
              label: '确认视觉方案',
              detail: '审阅画面主次、场景减法与 60/30/10 光色参数，微调后实时同步三机位底层脚本。',
            },
            {
              label: '换人试拍与归档',
              detail: '切换签约模特验证全景/半身/特写三机位还原度，一键发布样册或存入核心资产。',
            },
          ],
          flowChain: '1 选定参考图 → 2 确认视觉方案 → 3 换人试拍验证 → 4 归档与上架',
        }}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1">
              <Button variant="ghost" size="sm" onClick={() => setShowSessionDrawer(true)}>
                <FolderClock className="h-3.5 w-3.5 shrink-0 text-brand-strong" aria-hidden="true" />
                <span className="max-w-[140px] truncate">{activeSession.title}</span>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  ({rdSessions.length})
                </span>
              </Button>
              <HelpTooltip glossaryKey="rd_session_concept" preferredPlacement="bottom" />
            </div>

            <div className="inline-flex items-center gap-1">
              <Button variant="ghost" size="sm" onClick={() => setShowLlmLogModal(true)}>
                <Terminal className="h-3.5 w-3.5 shrink-0 text-brand-strong" aria-hidden="true" />
                <span>调用记录</span>
                <span
                  className="font-mono text-xs tabular-nums text-muted-foreground"
                  title={`当前会话 ${sessionLogCount} 条 · 全部 ${llmInvocationLogs.length} 条`}
                >
                  ({sessionLogCount}/{llmInvocationLogs.length})
                </span>
              </Button>
              <HelpTooltip glossaryKey="llm_audit_trace" preferredPlacement="bottom" />
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleCreateNewSession}
              title="新建预研课题"
            >
              <Plus className="h-3.5 w-3.5 shrink-0 text-brand-strong" aria-hidden="true" />
              <span>新建课题</span>
            </Button>

            <Button
              size="sm"
              onClick={() => setShowAgentModal(true)}
              title="AI 自主探索：Agent 自动完成解构→推演→审校，产物载入人工校准"
            >
              <Bot className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>AI 探索</span>
            </Button>
          </div>
        }
      />

      {/* Clean 4-Step Hairline Workflow Stepper (P-W06) */}
      <nav
        aria-label="主题预研步骤导航"
        className="grid grid-cols-2 border-y border-border bg-card/60 lg:grid-cols-4"
      >
        {WORKFLOW_STEPS.map((item, idx) => {
          const isCurrent = currentStep === item.step;
          const isCompleted = !isCurrent && item.step <= completedUpToStep;
          const locked = item.step > 1 && isStepLocked;

          return (
            <button
              key={item.step}
              type="button"
              onClick={() => handleStepClick(item.step)}
              className={`relative min-w-0 flex items-center gap-3 px-4 py-3.5 text-left transition-colors ${
                idx > 0 ? 'lg:border-l lg:border-border-subtle' : ''
              } ${
                isCurrent
                  ? 'bg-secondary/70 text-foreground'
                  : locked
                  ? 'cursor-not-allowed text-muted-foreground opacity-55 hover:opacity-80'
                  : 'text-muted-foreground hover:bg-secondary/35 hover:text-foreground'
              }`}
            >
              {isCurrent && (
                <span
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-brand"
                  aria-hidden="true"
                />
              )}
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] font-mono text-[11px] font-semibold tabular-nums ${
                  isCurrent
                    ? 'bg-primary text-primary-foreground'
                    : isCompleted
                    ? 'bg-success/15 text-success'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {locked ? (
                  <Lock className="h-3 w-3" aria-hidden="true" />
                ) : isCompleted ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  `0${item.step}`
                )}
              </span>

              <div className="min-w-0">
                <div className="truncate text-[13px] font-semibold leading-tight text-foreground">
                  {item.title}
                </div>
                <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  {locked ? '需先完成底片解析' : item.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Active Step Workspace (Only ONE focused stage rendered at a time!) */}
      {(currentStep === 1 || isStepLocked) && (
        <RdReferenceIntakePanel
          activeSession={activeSession}
          referenceImageUrl={displayReferenceImageUrl}
          isExtracting={isExtracting}
          onUpdateReferenceDraft={handleUpdateReferenceDraft}
          onExtractVisualDna={handleExtractVisualDna}
          onSkipToNext={() => setCurrentStep(2)}
          restorableAnalysis={restorableAnalysis}
          onRestoreAnalysis={handleRestoreAnalysis}
          onOpenLightbox={(url, title) => setLightboxImage({ url, title })}
          onNotify={showToast}
        />
      )}

      {currentStep === 2 && !isStepLocked && (
        <RdVisualDnaInspector
          referenceImageUrl={displayReferenceImageUrl}
          title={activeSession.title}
          visualDna={activeSession.visual_dna}
          analysisAt={activeSession.reference_source.analyzed_at}
          analysisModel={activeSession.reference_source.analysis_model}
          referenceHash={activeSession.reference_source.reference_hash}
          analysisVersion={analysisVersion}
          analysisConfirmedAt={currentAnalysis?.confirmed_at}
          titleSource={activeSession.title_source}
          titleSuggestion={activeSession.pending_title_suggestion}
          recentSuggestedTitle={currentAnalysis?.suggested_title}
          onAdoptTitle={handleAdoptAnalysisTitle}
          onAdoptSuggestedTitle={handleAdoptSuggestedTitle}
          onDismissSuggestedTitle={handleDismissSuggestedTitle}
          isDeriving={isDeriving}
          onChangeVisualDna={handleChangeVisualDna}
          onRederiveMultiShots={handleRederiveMultiShots}
          onBack={() => setCurrentStep(1)}
          onNext={() => {
            handleConfirmAnalysis();
            setCurrentStep(3);
          }}
          onReparse={() => {
            setCurrentStep(1);
            void handleExtractVisualDna();
          }}
          onOpenLightbox={(url, title) => setLightboxImage({ url, title })}
        />
      )}

      {currentStep === 3 && !isStepLocked && (
        <RdPromptCompilerAndPlayground
          sessionId={activeSession.id}
          officialModels={officialModels}
          standInModelId={activeSession.stand_in_model_id}
          referenceImageUrl={displayReferenceImageUrl}
          visualDna={activeSession.visual_dna}
          promptTemplate={activeSession.prompt_template}
          derivedShots={activeSession.derived_shots}
          trialShots={displayTrials}
          isolatedTrialCount={isolatedTrialCount}
          analysisVersion={analysisVersion}
          activeShotType={activeShotType}
          isVerifyingShoot={isVerifyingShoot}
          onSelectStandInModel={handleSelectStandInModel}
          onSelectShotType={setActiveShotType}
          onUpdatePromptTemplate={handleUpdatePromptTemplate}
          onUpdateDerivedShotPrompt={handleUpdateDerivedShotPrompt}
          onRecompileActiveShot={handleRecompileSingleShot}
          onRunTrialShoot={handleRunTrialShoot}
          onRunBatchThreeShots={handleRunBatchThreeShots}
          onToggleTrialShotForLookbook={handleToggleTrialShotForLookbook}
          onDeleteTrialShot={handleDeleteTrialShot}
          onOpenLightbox={(url, title) => setLightboxImage({ url, title })}
          onBack={() => setCurrentStep(2)}
          onNext={() => setCurrentStep(4)}
        />
      )}

      {currentStep === 4 && !isStepLocked && (
        <RdArchivalStepPanel
          session={{
            ...activeSession,
            reference_source: {
              ...activeSession.reference_source,
              image_url: displayReferenceImageUrl,
            },
            trial_shots: displayTrials,
          }}
          isArchiving={isArchiving}
          coverPreference={coverPreference}
          isolatedTrialCount={isolatedTrialCount}
          publishedAnalysisId={linkedSeries?.source_analysis_id}
          linkedSeriesPublicationStatus={linkedSeries?.publication_status}
          onChangeCoverPreference={setCoverPreference}
          onUpdateMeta={handleUpdateSessionMeta}
          onArchiveToCoreAssets={handleArchiveToCoreAssets}
          onPackageAsSeries={handlePackageAsSeries}
          onNavigateToSeries={() => setCurrentView('admin-series')}
          onNavigateToAssets={() => setCurrentView('admin-assets')}
          onNavigateToTemplates={() => setCurrentView('admin-templates')}
          onBack={() => setCurrentStep(3)}
        />
      )}

      {/* Auxiliary Drawer: Historical R&D Topic Switcher */}
      <RdSessionDrawer
        isOpen={showSessionDrawer}
        sessions={rdSessions}
        activeSessionId={activeSession.id}
        onClose={() => setShowSessionDrawer(false)}
        onSelectSession={handleSelectSession}
        onCreateNewSession={handleCreateNewSession}
        onDeleteSession={handleDeleteSession}
      />

      {/* AI 探索常驻任务条（ACT-13 修正）：运行中/已完成任务一览，点击回接弹层 */}
      {agentJobs.length > 0 && (
        <div className="mb-4 space-y-2" aria-label="AI 探索任务列表">
          {agentJobs.map((job) => (
            <div
              key={job.sessionId}
              className="flex items-center gap-3 px-4 py-2.5 bg-card border border-border rounded-[2px] text-xs"
            >
              {job.status === 'running' ? (
                <Loader2 className="w-3.5 h-3.5 text-brand-strong animate-spin shrink-0" />
              ) : job.status === 'done' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-destructive shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <span className="font-medium text-foreground truncate">{job.title}</span>
                <span className="text-muted-foreground ml-2 truncate">{job.lastMessage}</span>
              </div>
              <span
                className={`font-mono text-xs px-1.5 py-0.5 rounded-[2px] border shrink-0 ${ job.status === 'running' ? 'bg-brand/10 text-brand-strong border-brand/30' : job.status === 'done' ? 'bg-success/10 text-success border-success/30' : 'bg-destructive/10 text-destructive border-destructive/30' }`}
              >
                {job.status === 'running' ? '执行中' : job.status === 'done' ? '已完成' : '失败'}
              </span>
              <button
                type="button"
                onClick={() => handleOpenAgentJob(job)}
                className="px-2.5 py-1 rounded-[2px] border border-border hover:bg-secondary text-muted-foreground hover:text-foreground whitespace-nowrap shrink-0"
              >
                {job.status === 'running' ? '查看进度' : job.consumed ? '查看' : '查看产物'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* AI 自主探索弹层（ACT-13）：SSE 实时进度 + 产物载入人工校准 */}
      <AgentExploreModal
        isOpen={showAgentModal}
        resumeJob={resumeAgentJob}
        referenceImageUrl={displayReferenceImageUrl}
        referenceLabel={`${activeSession.reference_source.platform_tag} · ${activeSession.category}`}
        defaultTitle={activeSession.title}
        defaultCategory={activeSession.category}
        defaultDirectorNote={activeSession.reference_source.director_note}
        onMinimize={handleAgentJobUpsert}
        onClose={() => {
          setShowAgentModal(false);
          setResumeAgentJob(null);
        }}
        onCompleted={handleAgentExploreCompleted}
      />

      {/* Portal-Mounted Modal: Full LLM Invocation & Payload Audit */}
      {showLlmLogModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="大模型调用与请求响应记录"
            className="fixed inset-0 glass-backdrop anim-backdrop-in z-[80] flex items-center justify-center p-4"
            onClick={() => setShowLlmLogModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="surface-modal anim-modal-in flex max-h-[88vh] w-full max-w-6xl flex-col overflow-hidden"
            >
              <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
                <div className="min-w-0 space-y-0.5">
                  <h3 className="font-editorial text-[22px] leading-tight text-foreground">
                    大模型调用与请求响应记录
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    完整留存每一次视觉方案解析、三机位推演与试拍审校的输入指令、多模态图像元信息、返回 JSON 与耗时指标。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLlmLogModal(false)}
                  className="p-2 rounded-[2px] hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors shrink-0"
                  title="关闭 (Esc)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto flex-1">
                <LlmInvocationLogTable
                  logs={llmInvocationLogs}
                  activeSessionId={activeSession.id}
                  linkedLogIds={activeSession.llm_call_ids}
                  defaultScopeToSession={true}
                />
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Fullscreen Lightbox */}
      {lightboxImage && (
        <LightboxModal
          isOpen={true}
          imageUrl={lightboxImage.url}
          title={lightboxImage.title}
          onClose={() => setLightboxImage(null)}
        />
      )}
    </div>
  );
};

export default AdminPhotoshootRdLab;
