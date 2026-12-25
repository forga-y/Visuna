import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  RdPendingTitleSuggestion,
  RdTitleSource,
  VisualDnaBlueprint,
} from '../../../types';
import { RD_TITLE_SOURCE_LABELS } from '../../../data';
import { SafeImage } from '../../common/SafeImage';
import { ViewfinderCorners } from '../../common/ViewfinderCorners';
import { HelpTooltip } from '../../common/HelpTooltip';
import { SegmentedControl } from '../../ui';
import {
  RefreshCw,
  Pencil,
  ArrowLeft,
  ArrowRight,
  X,
  Maximize2,
  ShieldCheck,
} from 'lucide-react';

interface RdVisualDnaInspectorProps {
  referenceImageUrl: string;
  title: string;
  visualDna: VisualDnaBlueprint;
  analysisAt?: string;
  analysisModel?: string;
  referenceHash?: string;
  analysisVersion?: number;
  analysisConfirmedAt?: string;
  titleSource?: RdTitleSource;
  titleSuggestion?: RdPendingTitleSuggestion | null;
  recentSuggestedTitle?: string;
  onAdoptTitle?: (title: string) => void;
  onAdoptSuggestedTitle?: () => void;
  onDismissSuggestedTitle?: () => void;
  isDeriving: boolean;
  onChangeVisualDna: (nextDna: VisualDnaBlueprint) => void;
  onRederiveMultiShots: () => void;
  onBack: () => void;
  onNext: () => void;
  onReparse?: () => void;
  onOpenLightbox: (url: string, title: string) => void;
}

type DnaLayerTab = 'L1' | 'L2' | 'L3';

/** 方案摘要行：主视图只保留可决策的短句，完整参数在微调抽屉里。 */
const SummaryRow: React.FC<{ label: string; value: string; mono?: boolean }> = ({
  label,
  value,
  mono,
}) => (
  <div className="min-w-0">
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd
      className={`mt-1 line-clamp-2 break-words text-xs leading-relaxed text-foreground ${ mono ? 'font-mono text-xs' : '' }`}
    >
      {value}
    </dd>
  </div>
);

export const RdVisualDnaInspector: React.FC<RdVisualDnaInspectorProps> = ({
  referenceImageUrl,
  title,
  visualDna,
  analysisAt,
  analysisModel,
  referenceHash,
  analysisVersion,
  analysisConfirmedAt,
  titleSource,
  titleSuggestion,
  recentSuggestedTitle,
  onAdoptTitle,
  onAdoptSuggestedTitle,
  onDismissSuggestedTitle,
  isDeriving,
  onChangeVisualDna,
  onRederiveMultiShots,
  onBack,
  onNext,
  onReparse,
  onOpenLightbox,
}) => {
  const [drawerLayer, setDrawerLayer] = useState<DnaLayerTab | null>(null);

  useEffect(() => {
    if (!drawerLayer) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerLayer(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [drawerLayer]);

  const updateNarrative = (
    key: keyof VisualDnaBlueprint['narrative_hierarchy'],
    value: string
  ) => {
    onChangeVisualDna({
      ...visualDna,
      narrative_hierarchy: {
        ...visualDna.narrative_hierarchy,
        [key]: value,
      },
    });
  };

  const updateStaging = (
    key: keyof VisualDnaBlueprint['staging_subtraction'],
    value: string
  ) => {
    onChangeVisualDna({
      ...visualDna,
      staging_subtraction: {
        ...visualDna.staging_subtraction,
        [key]: value,
      },
    });
  };

  const updateOptics = (
    key: 'camera_framing' | 'lens_perspective' | 'lighting_direction',
    value: string
  ) => {
    onChangeVisualDna({
      ...visualDna,
      optics_light_color: {
        ...visualDna.optics_light_color,
        [key]: value,
      },
    });
  };

  const updateColorRel = (
    key: keyof VisualDnaBlueprint['optics_light_color']['color_relationship'],
    value: string
  ) => {
    onChangeVisualDna({
      ...visualDna,
      optics_light_color: {
        ...visualDna.optics_light_color,
        color_relationship: {
          ...visualDna.optics_light_color.color_relationship,
          [key]: value,
        },
      },
    });
  };

  const colors = visualDna.optics_light_color.color_relationship;

  return (
    <>
      <div className="bg-card border border-border rounded-[2px] overflow-hidden surface-atelier">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(240px,300px)_minmax(0,1fr)] divide-y lg:divide-y-0 lg:divide-x divide-border">
          {/* Left: Reference Image & 60/30/10 Color Palette Anchor */}
          <div className="p-5 sm:p-6 bg-secondary/55 space-y-4 min-w-0">
            <div className="mx-auto w-full max-w-[360px] lg:mx-0 lg:max-w-none">
            <div className="mb-2 flex items-center justify-between text-xs font-mono text-muted-foreground">
              <span>参考底片</span>
              <span className="text-brand-strong">当前样片</span>
            </div>
            <div className="relative aspect-[4/5] max-h-[280px] sm:max-h-[320px] lg:max-h-[340px] w-full rounded-[2px] overflow-hidden bg-muted border border-border fx-optical-frame">
              <ViewfinderCorners tone="media" insetClassName="inset-2" />
              <SafeImage
                src={referenceImageUrl}
                alt={title}
                fallbackTitle={title}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => onOpenLightbox(referenceImageUrl, title)}
                className="absolute top-2.5 right-2.5 glass-badge p-1.5 rounded-[2px] text-foreground hover:text-brand-strong transition-colors"
                title="放大检视参考原图"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 60/30/10 Color Proportion Bar */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground inline-flex items-center gap-1">
                  <span>色彩配比 (60 / 30 / 10)</span>
                  <HelpTooltip glossaryKey="color_ratio_60_30_10" />
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerLayer('L3')}
                  className="text-brand-strong hover:underline text-xs"
                >
                  调色板微调
                </button>
              </div>

              <div className="h-2.5 w-full overflow-hidden flex border border-border">
                <div
                  className="h-full"
                  style={{ width: '60%', backgroundColor: colors.dominant_hex }}
                />
                <div
                  className="h-full"
                  style={{ width: '30%', backgroundColor: colors.secondary_hex }}
                />
                <div
                  className="h-full"
                  style={{ width: '10%', backgroundColor: colors.accent_hex }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                {[
                  { label: '主导 60%', hex: colors.dominant_hex, isSkin: false },
                  { label: '辅助 30%', hex: colors.secondary_hex, isSkin: false },
                  { label: '点缀 10%', hex: colors.accent_hex, isSkin: false },
                  { label: '肤色锚点', hex: colors.skin_anchor_hex, isSkin: true },
                ].map((sw) => (
                  <div key={sw.label} className="flex items-center gap-1.5 text-muted-foreground">
                    <span
                      className="w-3 h-3 rounded-full border border-border shrink-0"
                      style={{ backgroundColor: sw.hex }}
                    />
                    {sw.isSkin ? (
                      <HelpTooltip glossaryKey="skin_tone_anchor">
                        {sw.label}
                      </HelpTooltip>
                    ) : (
                      <span>{sw.label}</span>
                    )}
                    <span className="text-foreground">{sw.hex}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Identity Stripping Summary */}
            <div className="pt-3 border-t border-border space-y-1 text-xs leading-relaxed">
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                <ShieldCheck className="w-3.5 h-3.5 text-success shrink-0" />
                <span>主体五官解耦说明</span>
                <HelpTooltip glossaryKey="identity_stripping" />
              </div>
              <p className="text-muted-foreground pl-5">
                {visualDna.identity_stripping_note}
              </p>
            </div>
            </div>
          </div>

          {/* Right: Decision-first summary; full parameters live in the calibration drawer. */}
          <div className="min-w-0 divide-y divide-border">
            {/* Decision header */}
            <div className="px-6 py-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-editorial text-[21px] leading-snug text-foreground inline-flex items-center gap-1.5">
                    <span>摄影视觉方案</span>
                    <HelpTooltip
                      glossaryKey="visual_dna_blueprint"
                      preferredPlacement="bottom"
                    />
                  </h3>
                  <span
                    className={`text-xs font-mono ${ analysisConfirmedAt ? 'text-success' : 'text-brand-strong' }`}
                    title={
                      analysisConfirmedAt
                        ? `确认于 ${analysisConfirmedAt}`
                        : '需人工确认方案后才能进入试拍'
                    }
                  >
                    {analysisConfirmedAt ? '已确认' : '待确认'}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span className="font-medium text-foreground">{title}</span>
                  <span className="text-muted-foreground">
                    · {RD_TITLE_SOURCE_LABELS[titleSource || 'legacy']}
                  </span>
                  {analysisVersion ? (
                    <span className="font-mono text-muted-foreground">
                      · 方案 v{analysisVersion}
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  先确认叙事与光色，再进入换人试拍；完整参数可展开校准。若参考图已更换，请回到上一步重新解析。
                </p>
                {(analysisAt || analysisModel || referenceHash) && (
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-mono text-muted-foreground">
                    {analysisAt && <span>解析 {analysisAt}</span>}
                    {analysisModel && <span>· {analysisModel}</span>}
                    {referenceHash && <span>· REF-{referenceHash}</span>}
                  </div>
                )}
                {titleSuggestion && (
                  <div className="mt-2 rounded-[2px] border border-border bg-secondary px-3 py-2">
                    <div className="text-xs leading-relaxed text-foreground">
                      本次解析建议课题名「{titleSuggestion.title}」
                      <span className="text-muted-foreground">
                        ；当前保留「{titleSuggestion.previous_title}」（手动命名）。
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={onAdoptSuggestedTitle}
                        className="font-medium text-brand-strong hover:underline"
                      >
                        采用建议
                      </button>
                      <button
                        type="button"
                        onClick={onDismissSuggestedTitle}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        保留现名
                      </button>
                    </div>
                  </div>
                )}
                {!titleSuggestion &&
                  recentSuggestedTitle &&
                  recentSuggestedTitle !== title && (
                    <div className="mt-1 text-xs text-muted-foreground">
                      最近解析建议「{recentSuggestedTitle}」
                      <button
                        type="button"
                        onClick={() => onAdoptTitle?.(recentSuggestedTitle)}
                        className="ml-1 underline underline-offset-2 hover:text-foreground"
                      >
                        采用
                      </button>
                    </div>
                  )}
                {!analysisAt && !analysisModel && !referenceHash && (
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-warning">
                    <span>旧会话未记录解析版本；建议立即重新解析，或回 Step 1 调整参考图。</span>
                    {onReparse && (
                      <button
                        type="button"
                        onClick={onReparse}
                        className="font-medium underline underline-offset-2 hover:text-foreground"
                      >
                        立即重新解析
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onBack}
                      className="font-medium underline underline-offset-2 hover:text-foreground"
                    >
                      去 Step 1
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrawerLayer('L1')}
                  className="px-3 py-1.5 rounded-[2px] border border-border bg-secondary hover:bg-secondary text-foreground text-xs font-medium anim-press flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5 text-brand-strong" />
                  <span>查看完整参数</span>
                </button>
                <button
                  type="button"
                  onClick={onRederiveMultiShots}
                  disabled={isDeriving}
                  className="px-3 py-1.5 rounded-[2px] border border-border bg-card hover:bg-secondary text-foreground text-xs font-medium anim-press flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 text-brand-strong ${isDeriving ? 'animate-spin' : ''}`}
                  />
                  <span>{isDeriving ? '正在同步分镜...' : '重新推演三机位'}</span>
                </button>
                <HelpTooltip
                  glossaryKey="three_camera_coverage"
                  preferredPlacement="bottom"
                />
              </div>
            </div>

            {/* Decision sentence + 3 visual anchors */}
            <div className="px-6 py-4 space-y-3">
              <div className="font-mono text-xs text-muted-foreground">
                叙事方案主旨
              </div>
              <p className="text-sm font-medium leading-relaxed text-foreground">
                {visualDna.narrative_hierarchy.theme_narrative}
              </p>

              <div className="grid grid-cols-1 divide-y divide-border rounded-[2px] border border-border bg-muted/25 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="min-w-0 p-3.5">
                  <div className="text-xs text-muted-foreground">
                    <HelpTooltip glossaryKey="primary_visual_anchor">
                      第一视觉焦点
                    </HelpTooltip>
                  </div>
                  <div className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-foreground">
                    {visualDna.narrative_hierarchy.primary_anchor}
                  </div>
                </div>
                <div className="min-w-0 p-3.5">
                  <div className="text-xs text-muted-foreground">
                    <HelpTooltip glossaryKey="secondary_leading_line">
                      第二引导线条
                    </HelpTooltip>
                  </div>
                  <div className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-foreground">
                    {visualDna.narrative_hierarchy.secondary_guide}
                  </div>
                </div>
                <div className="min-w-0 p-3.5">
                  <div className="text-xs text-muted-foreground">
                    <HelpTooltip glossaryKey="ambient_restraint_layer">
                      第三环境衬底
                    </HelpTooltip>
                  </div>
                  <div className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-foreground">
                    {visualDna.narrative_hierarchy.ambient_restraint}
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: execution summary */}
            <div className="px-6 py-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-brand-strong inline-flex items-center gap-1">
                  <span>拍摄执行摘要</span>
                  <HelpTooltip glossaryKey="staging_and_subtraction" />
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerLayer('L3')}
                  className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Pencil className="w-3 h-3" />
                  <span>校准机位与光色</span>
                </button>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                <SummaryRow
                  label="空间层次"
                  value={visualDna.staging_subtraction.scene_layers}
                />
                <SummaryRow
                  label="人物动作"
                  value={visualDna.staging_subtraction.subject_action}
                />
                <SummaryRow
                  label="背景减法"
                  value={visualDna.staging_subtraction.background_control}
                />
                <SummaryRow
                  label="机位与景别"
                  value={visualDna.optics_light_color.camera_framing}
                />
                <SummaryRow
                  label="焦段与视角"
                  value={visualDna.optics_light_color.lens_perspective}
                  mono
                />
                <SummaryRow
                  label="光线与光比"
                  value={visualDna.optics_light_color.lighting_direction}
                />
                <SummaryRow
                  label="色彩关系"
                  value={colors.color_contrast_rule}
                />
                <SummaryRow
                  label="材质肌理"
                  value={colors.surface_micro_texture}
                />
              </dl>

              <p className="text-xs leading-relaxed text-muted-foreground">
                主视图只保留决策摘要；光位、焦段、色彩与负面词可在「查看完整参数」抽屉中逐项校准。
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Step Footer: sticky so the decision is always visible */}
      <div className="sticky bottom-0 z-20 mt-3 rounded-[2px] border border-border bg-card px-5 sm:px-6 py-3.5 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="w-full sm:w-auto px-3 py-1.5 rounded-[2px] text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors flex items-center justify-center sm:justify-start gap-1.5 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>上一步：更换参考图</span>
          </button>

          <div className="flex w-full sm:w-auto flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
            <span className="hidden sm:inline text-xs text-muted-foreground">
              确认后进入签约模特三机位试拍
            </span>
            <button
              type="button"
              onClick={onNext}
              className="w-full sm:w-auto px-5 py-2 rounded-[2px] bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-medium anim-press flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <span>
                {analysisConfirmedAt
                  ? '方案已确认，进入换人试拍'
                  : '确认方案，进入换人试拍'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      {/* Portal-Mounted Slide-Over Calibration Drawer (Expert Fine-Tuning) */}
      {drawerLayer &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="微调摄影视觉参数"
            className="fixed inset-0 glass-backdrop anim-backdrop-in z-[80] flex justify-end"
            onClick={() => setDrawerLayer(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl bg-background border-l border-border h-full flex flex-col shadow-[var(--shadow-modal)] anim-modal-in"
            >
              <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-editorial text-[22px] leading-tight text-foreground">微调摄影视觉参数</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    修改后将实时重编译三机位底层提示词，也可一键调用大模型重新推演分镜
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerLayer(null)}
                  className="p-2 rounded-[2px] hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                  title="关闭 (Esc)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Layer Switcher inside Drawer */}
              <div className="px-5 py-3 border-b border-border bg-muted/35">
                <SegmentedControl
                  ariaLabel="切换视觉参数层级"
                  value={drawerLayer}
                  onChange={setDrawerLayer}
                  options={[
                    { id: 'L1', label: '主次与叙事' },
                    { id: 'L2', label: '场景与减法' },
                    { id: 'L3', label: '机位与光色' },
                  ]}
                />
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {drawerLayer === 'L1' && (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground block">
                        叙事瞬间与摄影母题（避免“高级感/氛围感”等空泛词）
                      </label>
                      <textarea
                        rows={3}
                        value={visualDna.narrative_hierarchy.theme_narrative}
                        onChange={(e) => updateNarrative('theme_narrative', e.target.value)}
                        className="w-full bg-input border border-border rounded-[2px] p-3 text-xs text-foreground leading-relaxed focus:outline-hidden focus:border-brand"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground block">
                        第一视觉焦点
                      </label>
                      <textarea
                        rows={2}
                        value={visualDna.narrative_hierarchy.primary_anchor}
                        onChange={(e) => updateNarrative('primary_anchor', e.target.value)}
                        className="w-full bg-input border border-border rounded-[2px] p-3 text-xs text-foreground leading-relaxed focus:outline-hidden focus:border-brand"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground block">
                        第二引导线条
                      </label>
                      <textarea
                        rows={2}
                        value={visualDna.narrative_hierarchy.secondary_guide}
                        onChange={(e) => updateNarrative('secondary_guide', e.target.value)}
                        className="w-full bg-input border border-border rounded-[2px] p-3 text-xs text-foreground leading-relaxed focus:outline-hidden focus:border-brand"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground block">
                        第三环境衬底
                      </label>
                      <textarea
                        rows={2}
                        value={visualDna.narrative_hierarchy.ambient_restraint}
                        onChange={(e) => updateNarrative('ambient_restraint', e.target.value)}
                        className="w-full bg-input border border-border rounded-[2px] p-3 text-xs text-foreground leading-relaxed focus:outline-hidden focus:border-brand"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground block">
                        原图人物特征剥离说明
                      </label>
                      <input
                        type="text"
                        value={visualDna.identity_stripping_note}
                        onChange={(e) =>
                          onChangeVisualDna({
                            ...visualDna,
                            identity_stripping_note: e.target.value,
                          })
                        }
                        className="w-full bg-input border border-border rounded-[2px] px-3 py-2 text-xs text-foreground focus:outline-hidden focus:border-brand"
                      />
                    </div>
                  </>
                )}

                {drawerLayer === 'L2' && (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground block">
                        前 / 中 / 后景空间物理层次
                      </label>
                      <textarea
                        rows={3}
                        value={visualDna.staging_subtraction.scene_layers}
                        onChange={(e) => updateStaging('scene_layers', e.target.value)}
                        className="w-full bg-input border border-border rounded-[2px] p-3 text-xs text-foreground leading-relaxed focus:outline-hidden focus:border-brand"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground block">
                        人物躯干重心与动作支点
                      </label>
                      <textarea
                        rows={3}
                        value={visualDna.staging_subtraction.subject_action}
                        onChange={(e) => updateStaging('subject_action', e.target.value)}
                        className="w-full bg-input border border-border rounded-[2px] p-3 text-xs text-foreground leading-relaxed focus:outline-hidden focus:border-brand"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground block">
                        背景控制与减法规则
                      </label>
                      <textarea
                        rows={3}
                        value={visualDna.staging_subtraction.background_control}
                        onChange={(e) => updateStaging('background_control', e.target.value)}
                        className="w-full bg-input border border-border rounded-[2px] p-3 text-xs text-foreground leading-relaxed focus:outline-hidden focus:border-brand"
                      />
                    </div>
                  </>
                )}

                {drawerLayer === 'L3' && (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground block">
                        机位高度、俯仰角与景别
                      </label>
                      <textarea
                        rows={2}
                        value={visualDna.optics_light_color.camera_framing}
                        onChange={(e) => updateOptics('camera_framing', e.target.value)}
                        className="w-full bg-input border border-border rounded-[2px] p-3 text-xs text-foreground leading-relaxed focus:outline-hidden focus:border-brand"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground block">
                        镜头焦段、光圈与快门视角
                      </label>
                      <textarea
                        rows={2}
                        value={visualDna.optics_light_color.lens_perspective}
                        onChange={(e) => updateOptics('lens_perspective', e.target.value)}
                        className="w-full bg-input border border-border rounded-[2px] p-3 text-xs text-foreground leading-relaxed focus:outline-hidden focus:border-brand"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground inline-flex items-center gap-1">
                        <span>光线方向、光质软硬与光比</span>
                        <HelpTooltip glossaryKey="clock_lighting_ratio" />
                      </label>
                      <textarea
                        rows={2}
                        value={visualDna.optics_light_color.lighting_direction}
                        onChange={(e) => updateOptics('lighting_direction', e.target.value)}
                        className="w-full bg-input border border-border rounded-[2px] p-3 text-xs text-foreground leading-relaxed focus:outline-hidden focus:border-brand"
                      />
                    </div>

                    <div className="space-y-2 pt-2 border-t border-border">
                      <div className="text-xs font-medium text-foreground inline-flex items-center gap-1">
                        <span>60 / 30 / 10 色板与肤色锚点</span>
                        <HelpTooltip glossaryKey="skin_tone_anchor" />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                        {[
                          { key: 'dominant_hex' as const, label: '60% 主导色', val: colors.dominant_hex },
                          { key: 'secondary_hex' as const, label: '30% 辅助色', val: colors.secondary_hex },
                          { key: 'accent_hex' as const, label: '10% 点缀色', val: colors.accent_hex },
                          { key: 'skin_anchor_hex' as const, label: '肤色锚点', val: colors.skin_anchor_hex },
                        ].map((sw) => (
                          <div
                            key={sw.key}
                            className="flex items-center gap-2 p-2 rounded-[2px] border border-border bg-secondary"
                          >
                            <input
                              type="color"
                              value={
                                /^#[0-9A-Fa-f]{6}$/.test(sw.val) ? sw.val : '#222222'
                              }
                              onChange={(e) =>
                                updateColorRel(sw.key, e.target.value.toUpperCase())
                              }
                              className="w-6 h-6 rounded-[2px] border border-border cursor-pointer bg-transparent p-0 shrink-0"
                            />
                            <span className="text-muted-foreground whitespace-nowrap">
                              {sw.label}
                            </span>
                            <input
                              type="text"
                              maxLength={7}
                              value={sw.val}
                              onChange={(e) =>
                                updateColorRel(sw.key, e.target.value.toUpperCase())
                              }
                              className="w-20 ml-auto bg-input border border-border rounded-[2px] px-1.5 py-0.5 text-xs font-mono text-foreground text-right focus:outline-hidden focus:border-brand"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground block">
                        冷暖色温对冲规则
                      </label>
                      <input
                        type="text"
                        value={colors.color_contrast_rule}
                        onChange={(e) => updateColorRel('color_contrast_rule', e.target.value)}
                        className="w-full bg-input border border-border rounded-[2px] px-3 py-2 text-xs text-foreground focus:outline-hidden focus:border-brand"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground block">
                        材质与皮肤真实微肌理要求
                      </label>
                      <input
                        type="text"
                        value={colors.surface_micro_texture}
                        onChange={(e) => updateColorRel('surface_micro_texture', e.target.value)}
                        className="w-full bg-input border border-border rounded-[2px] px-3 py-2 text-xs text-foreground focus:outline-hidden focus:border-brand"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="p-4 border-t border-border bg-secondary flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onRederiveMultiShots}
                  disabled={isDeriving}
                  className="px-3.5 py-2 rounded-[2px] border border-border bg-card hover:bg-secondary text-foreground text-xs font-medium flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-brand-strong ${isDeriving ? 'animate-spin' : ''}`} />
                  <span>{isDeriving ? '正在推演...' : '按新参数重新推演三机位'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDrawerLayer(null)}
                  className="px-4 py-2 rounded-[2px] bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-medium whitespace-nowrap"
                >
                  完成微调
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
