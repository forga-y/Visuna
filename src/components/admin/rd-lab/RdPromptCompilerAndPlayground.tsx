import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Character,
  DerivedShotSpec,
  RdShotScaleType,
  RdTrialShotRecord,
  StructuredPromptTemplate,
  VisualDnaBlueprint,
} from '../../../types';
import { scanAndPurgeBuzzwords } from '../../../data';
import { SafeImage } from '../../common/SafeImage';
import { HelpTooltip } from '../../common/HelpTooltip';
import { ViewfinderCorners } from '../../common/ViewfinderCorners';
import { SegmentedControl } from '../../ui';
import {
  Play,
  Layers,
  Copy,
  Check,
  ShieldCheck,
  AlertTriangle,
  Maximize2,
  CheckSquare,
  Square,
  Sparkles,
  Code2,
  ArrowLeft,
  ArrowRight,
  X,
  Trash2,
  RotateCcw,
  Sliders,
} from 'lucide-react';

interface RdPromptCompilerAndPlaygroundProps {
  sessionId: string;
  officialModels: Character[];
  standInModelId: string;
  referenceImageUrl: string;
  visualDna: VisualDnaBlueprint;
  promptTemplate: StructuredPromptTemplate;
  derivedShots: DerivedShotSpec[];
  trialShots: RdTrialShotRecord[];
  isolatedTrialCount?: number;
  analysisVersion?: number;
  activeShotType: RdShotScaleType;
  isVerifyingShoot: boolean;
  onSelectStandInModel: (modelId: string) => void;
  onSelectShotType: (shotType: RdShotScaleType) => void;
  onUpdatePromptTemplate: (updates: Partial<StructuredPromptTemplate>) => void;
  onUpdateDerivedShotPrompt: (
    shotType: RdShotScaleType,
    updates: Partial<DerivedShotSpec>
  ) => void;
  onRecompileActiveShot: (shotType: RdShotScaleType) => void;
  onRunTrialShoot: () => void;
  onRunBatchThreeShots: () => void;
  onToggleTrialShotForLookbook: (trialId: string) => void;
  onDeleteTrialShot: (trialId: string) => void;
  onOpenLightbox: (url: string, title: string) => void;
  onBack: () => void;
  onNext: () => void;
}

/** 只有真实审校通过（非结构化占位）的试拍记录才能进入上架候选。 */
const isTrialApproved = (trial: RdTrialShotRecord): boolean =>
  trial.hierarchy_check_passed &&
  trial.review_source !== 'structured_fallback' &&
  trial.review_source !== 'fallback_after_error';

const SHOT_SCALE_META: Record<
  RdShotScaleType,
  { label: string; focal: string; frameClass: string }
> = {
  full: {
    label: '全景全身',
    focal: '35mm',
    frameClass: 'scale-100 object-center',
  },
  half: {
    label: '中景半身',
    focal: '85mm',
    frameClass: 'scale-[1.14] object-[50%_18%]',
  },
  macro: {
    label: '微距特写',
    focal: '90mm',
    frameClass: 'scale-[1.46] object-[50%_20%]',
  },
};

export const RdPromptCompilerAndPlayground: React.FC<
  RdPromptCompilerAndPlaygroundProps
> = ({
  sessionId,
  officialModels,
  standInModelId,
  referenceImageUrl,
  visualDna,
  promptTemplate,
  derivedShots,
  trialShots,
  isolatedTrialCount = 0,
  analysisVersion,
  activeShotType,
  isVerifyingShoot,
  onSelectStandInModel,
  onSelectShotType,
  onUpdatePromptTemplate,
  onUpdateDerivedShotPrompt,
  onRecompileActiveShot,
  onRunTrialShoot,
  onRunBatchThreeShots,
  onToggleTrialShotForLookbook,
  onDeleteTrialShot,
  onOpenLightbox,
  onBack,
  onNext,
}) => {
  const [showPromptDrawer, setShowPromptDrawer] = useState(false);
  const [promptLangTab, setPromptLangTab] = useState<'zh' | 'en' | 'slots'>('zh');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [manualPreviewId, setManualPreviewId] = useState<string | null>(null);
  const [enableColorCastSim, setEnableColorCastSim] = useState<boolean>(true);
  const prevTopTrialIdRef = useRef<string | undefined>(trialShots[0]?.id);

  // Reset manual preview pointer when switching R&D sessions
  useEffect(() => {
    setManualPreviewId(null);
    prevTopTrialIdRef.current = trialShots[0]?.id;
  }, [sessionId]);

  // Auto-focus newly generated trial shot immediately upon completion
  useEffect(() => {
    const newestId = trialShots[0]?.id;
    if (newestId && newestId !== prevTopTrialIdRef.current) {
      setManualPreviewId(newestId);
    }
    prevTopTrialIdRef.current = newestId;
  }, [trialShots]);

  // Escape & body scroll lock for Prompt Compiler Drawer
  useEffect(() => {
    if (!showPromptDrawer) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowPromptDrawer(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showPromptDrawer]);

  const activeDerivedShot = useMemo(() => {
    return (
      derivedShots.find((s) => s.shot_type === activeShotType) ||
      derivedShots[0] || {
        shot_type: activeShotType,
        shot_code: 'SHOT-02 · 中景半身',
        title: '标准商业人像分镜',
        framing_and_angle: '平视机位 · 腰部以上半身',
        lens_and_aperture: '85mm f/1.4',
        subject_pose_direction: '躯干微侧 30°，平视镜头',
        background_control_note: '浅景深纯化背景负空间',
        compiled_prompt_zh: promptTemplate.compiled_prompt_zh,
        compiled_prompt_en: promptTemplate.compiled_prompt_en,
      }
    );
  }, [derivedShots, activeShotType, promptTemplate]);

  const activeStandInModel = useMemo(
    () => officialModels.find((m) => m.id === standInModelId) || officialModels[0],
    [officialModels, standInModelId]
  );

  // Resolve matching trial record without stale model/angle lock!
  const activeTrialPreview = useMemo(() => {
    if (manualPreviewId) {
      const explicit = trialShots.find((t) => t.id === manualPreviewId);
      if (explicit) return explicit;
    }
    return (
      trialShots.find(
        (t) =>
          t.stand_in_model_id === standInModelId && t.shot_type === activeShotType
      ) || null
    );
  }, [trialShots, manualPreviewId, standInModelId, activeShotType]);

  const effectiveShotType: RdShotScaleType =
    activeTrialPreview?.shot_type || activeShotType;
  const effectiveScaleMeta = SHOT_SCALE_META[effectiveShotType];

  const liveViewfinderImageUrl =
    activeTrialPreview?.output_image_url ||
    activeStandInModel?.purified_image_url ||
    activeStandInModel?.cover_image_url ||
    referenceImageUrl;

  const liveBuzzwordScan = useMemo(() => {
    const zh = scanAndPurgeBuzzwords(activeDerivedShot.compiled_prompt_zh || '');
    const en = scanAndPurgeBuzzwords(activeDerivedShot.compiled_prompt_en || '');
    return Array.from(new Set([...zh.purged, ...en.purged]));
  }, [activeDerivedShot]);

  const handlePurgeNow = () => {
    const zhClean = scanAndPurgeBuzzwords(activeDerivedShot.compiled_prompt_zh);
    const enClean = scanAndPurgeBuzzwords(activeDerivedShot.compiled_prompt_en);
    onUpdateDerivedShotPrompt(activeShotType, {
      compiled_prompt_zh: zhClean.cleanedText,
      compiled_prompt_en: enClean.cleanedText,
    });
    const merged = Array.from(
      new Set([
        ...(promptTemplate.purged_buzzwords || []),
        ...zhClean.purged,
        ...enClean.purged,
      ])
    );
    onUpdatePromptTemplate({ purged_buzzwords: merged });
  };

  const handleCopyPrompt = () => {
    const text =
      promptLangTab === 'en'
        ? activeDerivedShot.compiled_prompt_en
        : activeDerivedShot.compiled_prompt_zh;
    navigator.clipboard?.writeText(text);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 1800);
  };

  const selectedCount = trialShots.filter((t) => t.selected_for_lookbook).length;
  const approvedSelectedCount = trialShots.filter(
    (t) => t.selected_for_lookbook && isTrialApproved(t)
  ).length;
  const colors = visualDna.optics_light_color.color_relationship;

  return (
    <>
      <div className="bg-card border border-border rounded-[2px] overflow-hidden surface-atelier">
        {/* Top Studio Control Bar: Pick Model + Pick Camera Shot + Shoot CTAs */}
        <div className="px-5 py-4 border-b border-border flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-secondary">
          <div className="flex flex-wrap items-center gap-4 min-w-0">
            {/* 1. Stand-in Studio Model Selector */}
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                <HelpTooltip
                  glossaryKey="stand_in_model_test"
                  showIconWithChildren
                  preferredPlacement="bottom"
                >
                  出镜模特
                </HelpTooltip>
              </span>
              <div className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-background border border-border rounded-[2px]">
                {officialModels.map((model) => {
                  const isSelected = model.id === standInModelId;
                  const shortName = model.name.split(' ')[0];
                  return (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => {
                        setManualPreviewId(null);
                        onSelectStandInModel(model.id);
                      }}
                      className={`pl-1.5 pr-2.5 py-1 rounded-[2px] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${ isSelected ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground' }`}
                    >
                      <div className="w-5 h-5 rounded-[2px] overflow-hidden bg-muted shrink-0">
                        <SafeImage
                          src={model.cover_image_url}
                          alt={shortName}
                          fallbackTitle={shortName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span>{shortName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. 3-Camera Shot Selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                <HelpTooltip
                  glossaryKey="shot_scale_depth"
                  showIconWithChildren
                  preferredPlacement="bottom"
                >
                  机位景别
                </HelpTooltip>
              </span>
              <div className="inline-flex items-center gap-1 p-0.5 bg-background border border-border rounded-[2px]">
                {(['full', 'half', 'macro'] as const).map((typeKey) => {
                  const item = SHOT_SCALE_META[typeKey];
                  const isSelected = activeShotType === typeKey;
                  const hasVerifiedForPair = trialShots.some(
                    (t) =>
                      t.stand_in_model_id === standInModelId && t.shot_type === typeKey
                  );
                  return (
                    <button
                      key={typeKey}
                      type="button"
                      onClick={() => {
                        setManualPreviewId(null);
                        onSelectShotType(typeKey);
                      }}
                      className={`px-2.5 py-1 rounded-[2px] text-xs font-medium transition-colors flex items-center gap-1 whitespace-nowrap ${ isSelected ? 'bg-card text-foreground border border-border' : 'text-muted-foreground hover:text-foreground' }`}
                    >
                      <span>{item.label}</span>
                      <span className="font-mono text-xs opacity-75">
                        {item.focal}
                      </span>
                      {hasVerifiedForPair && (
                        <Check className="w-3 h-3 text-success" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Prompt Compiler Drawer + Batch 3-Shot + Single Shoot */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowPromptDrawer(true)}
                className="h-9 px-3 rounded-[2px] border border-border bg-card hover:bg-secondary text-foreground text-xs font-medium anim-press flex items-center gap-1.5 whitespace-nowrap"
              >
                <Code2 className="w-3.5 h-3.5 text-brand-strong" aria-hidden="true" />
                <span>底层提示词</span>
                {liveBuzzwordScan.length > 0 && (
                  <AlertTriangle
                    className="h-3.5 w-3.5 text-warning"
                    aria-label="存在待净化的空泛词"
                  />
                )}
              </button>
              <HelpTooltip
                glossaryKey="four_slot_compiler"
                preferredPlacement="bottom"
              />
            </div>

            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={onRunBatchThreeShots}
                disabled={isVerifyingShoot}
                title="调用三机位光学一致性审校；当前为示意记录，不等同于真实出图"
                className="px-3 py-2 rounded-[2px] border border-border bg-secondary hover:bg-secondary text-foreground text-xs font-medium anim-press flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
              >
                <Layers className="w-3.5 h-3.5 text-brand-strong" />
                <span>三机位连拍</span>
              </button>
              <HelpTooltip
                glossaryKey="three_camera_coverage"
                preferredPlacement="bottom"
              />
            </div>

            <button
              type="button"
              onClick={onRunTrialShoot}
              disabled={isVerifyingShoot}
              title="调用当前机位的光学一致性审校；当前为示意记录，不等同于真实出图"
              className="px-4 py-2 rounded-[2px] bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-medium anim-press flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>
                {isVerifyingShoot
                  ? '正在试拍审校...'
                  : `试拍${SHOT_SCALE_META[activeShotType].label}`}
              </span>
            </button>
          </div>
        </div>

        {/* Main Studio Comparison & Candidate Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border">
          {/* Left (8 Cols): Clean Reference vs Stand-in Trial Viewfinder */}
          <div className="lg:col-span-8 flex flex-col justify-between min-w-0">
            {/* Optical Comparison Strip (Keeps photography unobstructed) */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/45 px-4 py-2 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                  参考底片对比
                </span>
                <span className="h-3 w-px bg-border shrink-0" aria-hidden="true" />
                <span className="truncate font-medium text-foreground">
                  {activeTrialPreview
                    ? `审校记录（示意）：${activeTrialPreview.stand_in_model_name.split(' ')[0]} · ${effectiveScaleMeta.label} (${effectiveScaleMeta.focal})`
                    : `待试拍预演：${activeStandInModel?.name.split(' ')[0] || '签约模特'} · ${effectiveScaleMeta.label} (${effectiveScaleMeta.focal})`}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEnableColorCastSim((v) => !v)}
                  className={`inline-flex h-7 items-center gap-1 rounded-[2px] border px-2 text-xs transition-colors ${
                    enableColorCastSim
                      ? 'border-border bg-card font-medium text-brand-strong'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground'
                  }`}
                  title="切换主题 60/30/10 环境光色映射模拟"
                >
                  <Sliders className="h-3 w-3" aria-hidden="true" />
                  <span>{enableColorCastSim ? '光色映射开' : '原片直出'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onOpenLightbox(
                      liveViewfinderImageUrl,
                      activeTrialPreview?.shot_title ||
                        `${activeStandInModel?.name || ''} · ${activeDerivedShot.title}`
                    )
                  }
                  className="inline-flex h-7 w-7 items-center justify-center rounded-[2px] border border-border bg-card text-foreground transition-colors hover:text-brand-strong"
                  title="全屏检视样张"
                  aria-label="全屏检视样张"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-12 bg-muted relative">
              {/* Reference Strip (4 cols) */}
              <div className="col-span-4 border-r border-border relative aspect-[3/4] max-h-[430px] overflow-hidden fx-optical-frame">
                <SafeImage
                  src={referenceImageUrl}
                  alt="参考光色母版"
                  fallbackTitle="参考母版"
                  className="w-full h-full object-cover"
                />
                <ViewfinderCorners tone="media" insetClassName="inset-2" />
              </div>

              {/* Stand-In Trial Output (8 cols) */}
              <div className="col-span-8 relative aspect-[3/2] sm:aspect-auto max-h-[430px] overflow-hidden bg-muted fx-optical-frame">
                <SafeImage
                  src={liveViewfinderImageUrl}
                  alt="试拍样张"
                  fallbackTitle="试拍样张"
                  className={`w-full h-full object-cover transition-transform duration-300 ${effectiveScaleMeta.frameClass}`}
                />
                <ViewfinderCorners tone="media" insetClassName="inset-2" />

                {/* Optional Optical Palette Cast Simulation */}
                {enableColorCastSim && (
                  <div
                    className="absolute inset-0 pointer-events-none transition-opacity duration-300"
                    style={{
                      background: `linear-gradient(135deg, ${colors.dominant_hex}33 0%, transparent 55%, ${colors.accent_hex}26 100%)`,
                      mixBlendMode: 'soft-light',
                    }}
                  />
                )}

                {isVerifyingShoot && (
                  <div className="absolute inset-0 glass-backdrop anim-backdrop-in flex flex-col items-center justify-center gap-2.5 px-6 text-center">
                    <Sparkles className="w-6 h-6 text-brand-strong animate-spin" />
                    <span className="text-xs text-on-media font-medium">
                      正在核验签约模特替换后的主次焦点与光比一致性...
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Concise Optical Verdict Strip */}
            <div className="px-5 py-3.5 border-t border-border bg-secondary flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="min-w-0 flex-1">
                <span className="font-semibold text-foreground mr-2 inline-flex items-center gap-1">
                  <span>参数审校结论</span>
                  <HelpTooltip glossaryKey="optical_audit_verdict" />
                  <span>：</span>
                </span>
                <span className="text-muted-foreground">
                  {activeTrialPreview
                    ? activeTrialPreview.optical_review_note
                    : `当前「${activeStandInModel?.name.split(' ')[0]} · ${effectiveScaleMeta.label}」尚未生成试拍记录，点击右上角「试拍」或「三机位连拍」验证还原稳定度。`}
                </span>
              </div>
              {activeTrialPreview && (
                <span
                  className={`font-medium shrink-0 whitespace-nowrap ${ activeTrialPreview.hierarchy_check_passed ? 'text-success' : 'text-warning' }`}
                >
                  {isTrialApproved(activeTrialPreview)
                    ? '参数核验通过'
                    : '审校记录为示意 · 请人工核对'}
                </span>
              )}
            </div>
          </div>

          {/* Right (4 Cols): Current Shot Brief & Verified Lookbook Rack */}
          <div className="lg:col-span-4 divide-y divide-border flex flex-col min-w-0">
            {/* Current Shot Execution Brief */}
            <div className="p-5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground truncate">
                  {activeDerivedShot.title}
                </span>
                <span className="font-mono text-xs text-brand-strong shrink-0">
                  {activeDerivedShot.lens_and_aperture.split('·')[0]}
                </span>
              </div>

              <div className="space-y-1.5 text-muted-foreground leading-relaxed">
                <div>
                  <span className="text-foreground">机位景别：</span>
                  {activeDerivedShot.framing_and_angle}
                </div>
                <div>
                  <span className="text-foreground">动作调度：</span>
                  {activeDerivedShot.subject_pose_direction}
                </div>
                <div>
                  <span className="text-foreground">背景控制：</span>
                  {activeDerivedShot.background_control_note}
                </div>
              </div>
            </div>

            {/* Verified Candidate Pool */}
            <div className="p-5 flex-1 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground inline-flex items-center gap-1">
                  <span>入册候选样张</span>
                  <HelpTooltip glossaryKey="lookbook_candidate_pool" />
                  {analysisVersion ? (
                    <span className="font-mono text-xs font-normal text-muted-foreground">
                      v{analysisVersion}
                    </span>
                  ) : null}
                </span>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  已选 {selectedCount} 镜 · 通过 {approvedSelectedCount}
                </span>
              </div>

              {isolatedTrialCount > 0 && (
                <div className="rounded-[2px] border border-border bg-secondary px-2.5 py-1.5 text-xs leading-relaxed text-muted-foreground">
                  另有 {isolatedTrialCount} 条审校记录来自旧解析版本，已隔离，不参与本次入册与上架。
                </div>
              )}

              {trialShots.length === 0 ? (
                <div className="py-8 text-center space-y-2 text-xs text-muted-foreground">
                  <div>暂无试拍样张</div>
                  <div className="text-xs">
                    点击上方「试拍」或「三机位连拍」生成验证镜头
                  </div>
                </div>
              ) : (
                <div className="max-h-[260px] overflow-y-auto divide-y divide-border rounded-[2px] border border-border">
                  {trialShots.map((shot) => {
                    const isPreviewing = activeTrialPreview?.id === shot.id;
                    const shotScale = SHOT_SCALE_META[shot.shot_type];
                    return (
                      <div
                        key={shot.id}
                        onClick={() => {
                          setManualPreviewId(shot.id);
                          onSelectShotType(shot.shot_type);
                        }}
                        className={`p-2.5 flex items-center gap-2.5 cursor-pointer transition-colors group ${
                          isPreviewing
                            ? 'bg-secondary/80'
                            : 'bg-card hover:bg-secondary/40'
                        }`}
                      >
                        <div className="w-11 h-11 rounded-[2px] overflow-hidden bg-muted shrink-0 fx-optical-frame">
                          <SafeImage
                            src={shot.output_image_url}
                            alt={shot.shot_title}
                            fallbackTitle={shot.shot_title}
                            className={`w-full h-full object-cover ${shotScale.frameClass}`}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-foreground truncate">
                            {shot.shot_title}
                          </div>
                          <div className="text-xs text-muted-foreground font-mono tabular-nums truncate">
                            {shot.stand_in_model_name.split(' ')[0]} · {shotScale.focal} ·{' '}
                            {shot.created_at.slice(11, 16) || shot.created_at}
                            <span
                              className={`ml-1.5 ${
                                isTrialApproved(shot) ? 'text-success' : 'text-warning'
                              }`}
                            >
                              {isTrialApproved(shot) ? '通过' : '待复核'}
                            </span>
                          </div>
                        </div>

                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-0.5 shrink-0"
                        >
                          <button
                            type="button"
                            onClick={() => onToggleTrialShotForLookbook(shot.id)}
                            className="p-1.5 text-muted-foreground hover:text-brand-strong"
                            title={
                              shot.selected_for_lookbook
                                ? '已勾选入册（点击取消）'
                                : '勾选纳入正式样册'
                            }
                          >
                            {shot.selected_for_lookbook ? (
                              <CheckSquare className="w-4 h-4 text-success" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (manualPreviewId === shot.id) {
                                setManualPreviewId(null);
                              }
                              onDeleteTrialShot(shot.id);
                            }}
                            className="p-1.5 text-muted-foreground hover:text-destructive opacity-70 group-hover:opacity-100 transition-opacity"
                            title="移除此条试拍记录"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Step Footer: sticky so the next decision is visible */}
      <div className="sticky bottom-0 z-20 mt-3 rounded-[2px] border border-border bg-card px-5 sm:px-6 py-3.5 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="w-full sm:w-auto px-3 py-1.5 rounded-[2px] text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors flex items-center justify-center sm:justify-start gap-1.5 whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>上一步：视觉方案</span>
        </button>

        <div className="flex w-full sm:w-auto flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
          <span
            className={`hidden sm:inline text-xs ${ approvedSelectedCount > 0 ? 'text-muted-foreground' : 'text-warning' }`}
          >
            {approvedSelectedCount > 0
              ? `已选 ${approvedSelectedCount} 镜通过审校`
              : '至少勾选 1 镜通过审校的试拍样张后可上架'}
          </span>
          <button
            type="button"
            onClick={onNext}
            className="w-full sm:w-auto px-5 py-2 rounded-[2px] bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-medium anim-press flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <span>下一步：归档与检查</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Portal-Mounted Slide-Over Drawer: 4-Slot Prompt Compiler & Anti-Buzzword Guardrail */}
      {showPromptDrawer &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="底层提示词与四槽位结构"
            className="fixed inset-0 glass-backdrop anim-backdrop-in z-[80] flex justify-end"
            onClick={() => setShowPromptDrawer(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl bg-background border-l border-border h-full flex flex-col shadow-[var(--shadow-modal)] anim-modal-in"
            >
              <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-editorial text-[22px] leading-tight text-foreground">
                    底层提示词与四槽位结构
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    当前分镜：{activeDerivedShot.title}（出镜：
                    {activeStandInModel?.name.split(' ')[0]}）
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPromptDrawer(false)}
                  className="p-2 rounded-[2px] hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                  title="关闭 (Esc)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {/* Buzzword Guardrail Status */}
                {liveBuzzwordScan.length > 0 ? (
                  <div className="bg-warning/10 border border-warning/30 rounded-[2px] p-3 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-warning">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>检测到空泛形容词：{liveBuzzwordScan.join('、')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handlePurgeNow}
                      className="px-2.5 py-1 rounded-[2px] bg-warning hover:bg-warning/90 text-warning-foreground font-medium text-xs shrink-0 whitespace-nowrap"
                    >
                      一键剥离
                    </button>
                  </div>
                ) : (
                  <div className="bg-secondary border border-border rounded-[2px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-success font-medium">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>反空泛词护栏正常（无“高级感/氛围感”等无效堆砌）</span>
                    </span>
                    {promptTemplate.purged_buzzwords.length > 0 && (
                      <span className="font-mono text-xs text-muted-foreground tabular-nums shrink-0">
                        累计净化 {promptTemplate.purged_buzzwords.length} 词
                      </span>
                    )}
                  </div>
                )}

                {/* View Mode Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SegmentedControl
                    ariaLabel="切换提示词视图"
                    value={promptLangTab}
                    onChange={setPromptLangTab}
                    options={[
                      { id: 'zh', label: '中文导演脚本' },
                      { id: 'en', label: '英文生图 Prompt' },
                      { id: 'slots', label: '四槽位解耦结构' },
                    ]}
                  />

                  <div className="flex items-center gap-3">
                    {promptLangTab !== 'slots' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onRecompileActiveShot(activeShotType)}
                          className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 whitespace-nowrap"
                          title="按当前四槽位与视觉方案重置此机位提示词"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>按槽位重编译</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleCopyPrompt}
                          className="text-xs font-mono text-muted-foreground hover:text-foreground flex items-center gap-1 whitespace-nowrap"
                        >
                          {copiedPrompt ? (
                            <Check className="w-3.5 h-3.5 text-success" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedPrompt ? '已复制' : '复制'}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {promptLangTab === 'zh' && (
                  <div className="space-y-1.5">
                    <label className="text-xs text-muted-foreground block">
                      可直接编辑当前机位中文执行脚本：
                    </label>
                    <textarea
                      rows={7}
                      value={activeDerivedShot.compiled_prompt_zh}
                      onChange={(e) =>
                        onUpdateDerivedShotPrompt(activeShotType, {
                          compiled_prompt_zh: e.target.value,
                        })
                      }
                      className="w-full bg-input border border-border rounded-[2px] p-3 text-xs text-foreground font-mono leading-relaxed focus:outline-hidden focus:border-brand"
                    />
                  </div>
                )}

                {promptLangTab === 'en' && (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs text-muted-foreground block">
                        Positive Prompt (英文生图执行提示词)：
                      </label>
                      <textarea
                        rows={7}
                        value={activeDerivedShot.compiled_prompt_en}
                        onChange={(e) =>
                          onUpdateDerivedShotPrompt(activeShotType, {
                            compiled_prompt_en: e.target.value,
                          })
                        }
                        className="w-full bg-input border border-border rounded-[2px] p-3 text-xs text-foreground font-mono leading-relaxed focus:outline-hidden focus:border-brand"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs text-muted-foreground inline-flex items-center gap-1">
                        <span>Negative Prompt (负向干扰抑制词)：</span>
                        <HelpTooltip glossaryKey="negative_prompt_guard" />
                      </label>
                      <textarea
                        rows={3}
                        value={promptTemplate.negative_prompt}
                        onChange={(e) =>
                          onUpdatePromptTemplate({ negative_prompt: e.target.value })
                        }
                        className="w-full bg-input border border-border rounded-[2px] p-3 text-xs text-muted-foreground font-mono leading-relaxed focus:text-foreground focus:outline-hidden focus:border-brand"
                      />
                    </div>
                  </div>
                )}

                {promptLangTab === 'slots' && (
                  <div className="divide-y divide-border/60 border border-border rounded-[2px] bg-secondary text-xs font-mono overflow-hidden">
                    <div className="p-3.5 space-y-1">
                      <div className="text-brand-strong font-semibold">
                        Slot A · 签约模特骨相锚点（独立解耦）
                      </div>
                      <div className="text-foreground leading-relaxed">
                        {promptTemplate.slot_subject}
                      </div>
                    </div>
                    <div className="p-3.5 space-y-1">
                      <div className="text-brand-strong font-semibold">
                        Slot B · 当前机位构图与调度
                      </div>
                      <div className="text-foreground leading-relaxed">
                        {activeDerivedShot.framing_and_angle} ·{' '}
                        {activeDerivedShot.subject_pose_direction}
                      </div>
                    </div>
                    <div className="p-3.5 space-y-1">
                      <div className="text-brand-strong font-semibold">
                        Slot C · 锁定主题光色与场景 DNA
                      </div>
                      <div className="text-foreground leading-relaxed">
                        {promptTemplate.slot_theme_dna}
                      </div>
                    </div>
                    <div className="p-3.5 space-y-1.5">
                      <div className="text-brand-strong font-semibold">
                        Slot D · 光学真实感护栏（修改后自动同步全部机位）
                      </div>
                      <input
                        type="text"
                        value={promptTemplate.slot_guardrails}
                        onChange={(e) =>
                          onUpdatePromptTemplate({ slot_guardrails: e.target.value })
                        }
                        className="w-full bg-input border border-border rounded-[2px] px-2.5 py-1.5 text-xs text-foreground focus:outline-hidden focus:border-brand"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-border bg-secondary flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowPromptDrawer(false);
                    onRunTrialShoot();
                  }}
                  disabled={isVerifyingShoot}
                  className="px-4 py-2 rounded-[2px] bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-medium flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>按此提示词立即试拍</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPromptDrawer(false)}
                  className="px-4 py-2 rounded-[2px] border border-border bg-card hover:bg-secondary text-foreground text-xs font-medium whitespace-nowrap"
                >
                  关闭
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
