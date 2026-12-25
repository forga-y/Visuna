import React, { useEffect, useState } from 'react';
import { PublicationStatus, ThemeRdSession } from '../../../types';
import {
  PHOTOGRAPHY_CATEGORY_GROUPS,
  getRdAnalysisVersion,
  isCustomLegacyCategory,
} from '../../../data';
import { SafeImage } from '../../common/SafeImage';
import { ViewfinderCorners } from '../../common/ViewfinderCorners';
import { HelpTooltip } from '../../common/HelpTooltip';
import { SegmentedControl } from '../../ui';
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  Save,
  Check,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';

export type RdCoverPreference = 'selected_trial' | 'reference_master';

interface RdArchivalStepPanelProps {
  session: ThemeRdSession;
  isArchiving: boolean;
  coverPreference: RdCoverPreference;
  isolatedTrialCount?: number;
  /** 已关联样册自身记录的解析来源；样册是独立模型，不在会话上重复存。 */
  publishedAnalysisId?: string;
  /** 已关联样册的发布状态；会话不重复存储草稿/上架状态。 */
  linkedSeriesPublicationStatus?: PublicationStatus;
  onChangeCoverPreference: (pref: RdCoverPreference) => void;
  onUpdateMeta: (updates: {
    title?: string;
    subtitle?: string;
    category?: string;
  }) => void;
  onArchiveToCoreAssets: (titleOverride?: string) => void;
  onPackageAsSeries: (publishImmediately: boolean, titleOverride?: string) => void;
  onNavigateToSeries: () => void;
  onNavigateToAssets: () => void;
  onNavigateToTemplates?: () => void;
  onBack: () => void;
}

export const RdArchivalStepPanel: React.FC<RdArchivalStepPanelProps> = ({
  session,
  isArchiving,
  coverPreference,
  isolatedTrialCount = 0,
  publishedAnalysisId,
  linkedSeriesPublicationStatus,
  onChangeCoverPreference,
  onUpdateMeta,
  onArchiveToCoreAssets,
  onPackageAsSeries,
  onNavigateToSeries,
  onNavigateToAssets,
  onNavigateToTemplates,
  onBack,
}) => {
  const [titleDraft, setTitleDraft] = useState(session.title);

  useEffect(() => {
    setTitleDraft(session.title);
  }, [session.id, session.title]);

  const commitTitleDraft = () => {
    const nextTitle = titleDraft.trim();
    if (!nextTitle) {
      setTitleDraft(session.title);
      return;
    }
    if (nextTitle !== session.title) {
      onUpdateMeta({ title: nextTitle });
    }
  };

  const colors = session.visual_dna.optics_light_color.color_relationship;
  const selectedTrials = session.trial_shots.filter((t) => t.selected_for_lookbook);
  const verifiedSelectedTrials = selectedTrials.filter(
    (t) =>
      t.hierarchy_check_passed &&
      t.review_source !== 'structured_fallback' &&
      t.review_source !== 'fallback_after_error'
  );
  const hasAnySelected = selectedTrials.length > 0;
  const hasSelectedTrials = verifiedSelectedTrials.length > 0;

  const effectiveCoverUrl =
    coverPreference === 'selected_trial' && verifiedSelectedTrials.length > 0
      ? verifiedSelectedTrials[0].output_image_url
      : session.reference_source.image_url;

  return (
    <div className="bg-card border border-border rounded-[2px] overflow-hidden surface-atelier">
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border">
        {/* Left: Clean Visual Delivery Summary & Explicit Cover Selector */}
        <div className="lg:col-span-5 p-6 space-y-5 bg-secondary/55 min-w-0">
          <div className="flex items-start gap-4">
            <div className="relative w-24 aspect-[3/4] rounded-[2px] overflow-hidden bg-muted shrink-0 border border-border fx-optical-frame">
              <ViewfinderCorners tone="media" insetClassName="inset-1.5" />
              <SafeImage
                src={effectiveCoverUrl}
                alt={session.title}
                fallbackTitle={session.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="text-xs text-muted-foreground">即将归档的主题方案</div>
              <h3 className="text-base font-bold text-foreground leading-snug">
                {session.title || '未命名主题方案'}
              </h3>
              <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                {session.visual_dna.narrative_hierarchy.theme_narrative}
              </p>

              {/* Color Ratio Strip */}
              <div className="pt-1 space-y-1.5">
                <div className="h-2 w-full overflow-hidden flex border border-border">
                  <div
                    className="h-full"
                    style={{ width: '60%', backgroundColor: colors.dominant_hex }}
                    title={`主导色 60%: ${colors.dominant_hex}`}
                  />
                  <div
                    className="h-full"
                    style={{ width: '30%', backgroundColor: colors.secondary_hex }}
                    title={`辅助色 30%: ${colors.secondary_hex}`}
                  />
                  <div
                    className="h-full"
                    style={{ width: '10%', backgroundColor: colors.accent_hex }}
                    title={`点缀色 10%: ${colors.accent_hex}`}
                  />
                </div>
                <div className="text-xs font-mono text-muted-foreground tabular-nums">
                  {colors.dominant_hex} · {colors.secondary_hex} · {colors.accent_hex}
                </div>
              </div>
            </div>
          </div>

          {hasSelectedTrials && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-foreground inline-flex items-center gap-1">
                <span>样册封面图来源</span>
                <HelpTooltip glossaryKey="cover_source_strategy" />
              </div>
              <SegmentedControl
                ariaLabel="选择样册封面图来源"
                value={coverPreference}
                onChange={onChangeCoverPreference}
                options={[
                  { id: 'selected_trial', label: '模特试拍首图（推荐）' },
                  { id: 'reference_master', label: '灵感参考原图' },
                ]}
              />
            </div>
          )}

          {/* Packaging Readiness Checklist */}
          <div className="border-t border-border pt-4 space-y-2.5 text-xs">
            <div className="font-semibold text-foreground">交付内容清单</div>
            <div className="space-y-2 text-muted-foreground">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1">
                  <span>三层九维视觉规格书</span>
                  <HelpTooltip glossaryKey="visual_dna_blueprint" />
                </span>
                <span className="font-mono text-foreground tabular-nums">
                  {getRdAnalysisVersion(session) > 0
                    ? `方案 v${getRdAnalysisVersion(session)}`
                    : '旧方案'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1">
                  <span>标准商业分镜脚本（全景 / 半身 / 特写）</span>
                  <HelpTooltip glossaryKey="three_camera_coverage" />
                </span>
                <span className="font-mono text-foreground tabular-nums">
                  {session.derived_shots.length} 组机位
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1">
                  <span>已勾选入册试拍样张</span>
                  <HelpTooltip glossaryKey="lookbook_candidate_pool" />
                </span>
                <span
                  className={`font-mono tabular-nums ${ hasSelectedTrials ? 'text-foreground' : 'text-warning' }`}
                >
                  {selectedTrials.length} 张
                  {hasAnySelected && (
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      · 通过 {verifiedSelectedTrials.length}
                    </span>
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1">
                  <span>关联大模型审计记录</span>
                  <HelpTooltip glossaryKey="llm_audit_trace" />
                </span>
                <span className="font-mono text-foreground tabular-nums">
                  {session.llm_call_ids.length} 条
                </span>
              </div>
            </div>
            {isolatedTrialCount > 0 && (
              <div className="rounded-[2px] border border-border bg-secondary px-2.5 py-1.5 text-xs leading-relaxed text-muted-foreground">
                另有 {isolatedTrialCount} 条审校记录来自旧解析版本，已隔离，不进入本次样册。
              </div>
            )}
          </div>
        </div>

        {/* Right: Naming & Dual-Track Delivery Actions */}
        <div className="lg:col-span-7 p-6 space-y-6 min-w-0">
          <div className="space-y-4">
            <div>
              <h3 className="font-editorial text-[22px] leading-tight text-foreground">确认命名与归档方式</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                可直接封装为正式客户样册上架，或仅将提纯后的视觉方案存入核心资产库留作复用。
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-5 space-y-1.5">
                <label className="text-xs font-medium text-foreground block">
                  主题中文名称
                </label>
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={commitTitleDraft}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.currentTarget.blur();
                    }
                  }}
                  placeholder="如：雨夜石库门 · 冷暖倒影"
                  className="h-9 w-full bg-input border border-border rounded-[2px] px-3 text-xs text-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                />
              </div>

              <div className="sm:col-span-4 space-y-1.5">
                <label className="text-xs font-medium text-foreground block">
                  英文副标题
                </label>
                <input
                  type="text"
                  value={session.subtitle}
                  onChange={(e) => onUpdateMeta({ subtitle: e.target.value })}
                  placeholder="Editorial Lookbook"
                  className="h-9 w-full bg-input border border-border rounded-[2px] px-3 text-xs text-foreground font-mono focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                />
              </div>

              <div className="sm:col-span-3 space-y-1.5">
                <label className="text-xs font-medium text-foreground inline-flex items-center gap-1">
                  <span>所属分类</span>
                  <HelpTooltip glossaryKey="photography_taxonomy" />
                </label>
                <select
                  value={session.category}
                  onChange={(e) => onUpdateMeta({ category: e.target.value })}
                  className="h-9 w-full bg-input border border-border rounded-[2px] px-2.5 text-xs text-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                >
                  {isCustomLegacyCategory(session.category) && (
                    <option value={session.category}>{session.category}</option>
                  )}
                  {PHOTOGRAPHY_CATEGORY_GROUPS.map((group) => (
                    <optgroup key={group.groupKey} label={group.groupLabel}>
                      {group.items.map((cat) => (
                        <option key={cat.value} value={cat.value}>
                          {cat.value}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {!hasSelectedTrials && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-[2px] border border-warning/30 bg-warning/5 px-3 py-2 text-xs leading-relaxed text-warning">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="min-w-0 flex-1">
                {hasAnySelected
                  ? '已勾选的样张尚未通过参数审校，暂不能封装样册。请先重新审校，或勾选已通过样张。'
                  : '还没有勾选入册的试拍样张，暂不能封装样册。可先沉淀参考底片到核心资产，或回 Step 3 完成至少一镜试拍并勾选。'}
              </span>
              <button
                type="button"
                onClick={onBack}
                className="shrink-0 self-start sm:self-auto rounded-[2px] border border-warning/40 px-2.5 py-1 font-medium text-warning hover:bg-warning/10"
              >
                去试拍
              </button>
            </div>
          )}

          {session.published_series_id &&
            publishedAnalysisId &&
            publishedAnalysisId !== session.current_analysis_id && (
              <div className="flex items-start gap-2 rounded-[2px] border border-warning/30 bg-warning/5 px-3 py-2 text-xs leading-relaxed text-warning">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  已上架样册基于旧解析版本，当前方案已切换。请重新确认勾选样张并封装，避免客户预约到与当前 DNA 不一致的样册。
                </span>
              </div>
            )}

          <div className="divide-y divide-border border-t border-b border-border">
            {/* Path 1: Publish to Lookbook Management (Primary) */}
            <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="text-sm font-semibold text-foreground flex flex-wrap items-center gap-1.5">
                  <span>封装为商业拍摄样册</span>
                  <HelpTooltip glossaryKey="dual_track_series_package" />
                  {session.published_series_id && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-normal ${ linkedSeriesPublicationStatus === 'published' ? 'text-success' : 'text-warning' }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {linkedSeriesPublicationStatus === 'published'
                        ? '已上架样册'
                        : linkedSeriesPublicationStatus === 'archived'
                          ? '样册已归档'
                          : '已存样册草稿'}
                    </span>
                  )}
                  {session.published_series_id && (
                    <button
                      type="button"
                      onClick={onNavigateToSeries}
                      className="inline-flex items-center gap-1 text-xs font-normal text-brand-strong hover:underline"
                    >
                      <span>前往样册管理</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  生成包含光色规范、三机位分镜与内页正片（Contact Sheet）的完整样册，上架后客户可直接预约同款拍摄。
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onPackageAsSeries(false, titleDraft)}
                  disabled={isArchiving || !hasSelectedTrials}
                  title={
                    !hasSelectedTrials
                      ? hasAnySelected
                        ? '已勾选样张尚未通过参数审校'
                        : '先在 Step 3 完成至少一镜试拍并勾选入册样张'
                      : undefined
                  }
                  className="px-3.5 py-2 rounded-[2px] border border-border bg-secondary hover:bg-secondary text-foreground text-xs font-medium anim-press flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>
                    {session.published_series_id
                      ? linkedSeriesPublicationStatus === 'published'
                        ? '转为草稿'
                        : '更新草稿'
                      : '存为草稿'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onPackageAsSeries(true, titleDraft)}
                  disabled={isArchiving || !hasSelectedTrials}
                  title={
                    !hasSelectedTrials
                      ? hasAnySelected
                        ? '已勾选样张尚未通过参数审校'
                        : '先在 Step 3 完成至少一镜试拍并勾选入册样张'
                      : undefined
                  }
                  className="px-4 py-2 rounded-[2px] bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-medium anim-press flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {linkedSeriesPublicationStatus === 'published'
                      ? '同步更新上架'
                      : '正式上架样册'}
                  </span>
                </button>
              </div>
            </div>

            {/* Path 2: Archive to Core Assets Only (Secondary) */}
            <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="text-sm font-semibold text-foreground flex flex-wrap items-center gap-1.5">
                  <span>仅沉淀至核心资产库</span>
                  <HelpTooltip glossaryKey="dual_track_core_asset" />
                  {session.archived_image_asset_id && (
                    <>
                      <span className="inline-flex items-center gap-1 text-xs font-normal text-success">
                        <Check className="w-3.5 h-3.5" /> 已入库
                      </span>
                      <button
                        type="button"
                        onClick={onNavigateToAssets}
                        className="inline-flex items-center gap-1 text-xs font-normal text-brand-strong hover:underline"
                      >
                        <span>前往核心资产</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                      {onNavigateToTemplates && (
                        <button
                          type="button"
                          onClick={onNavigateToTemplates}
                          className="inline-flex items-center gap-1 text-xs font-normal text-brand-strong hover:underline"
                        >
                          <span>前往模板管理</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      )}
                    </>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  暂不对客户展示，将参考底片存入「核心资产」，并将四槽位提示词配方同步沉淀至「模板管理」持续迭代版本。
                </p>
              </div>

              <button
                type="button"
                onClick={() => onArchiveToCoreAssets(titleDraft)}
                disabled={isArchiving}
                className="px-3.5 py-2 rounded-[2px] border border-border bg-card hover:bg-secondary text-foreground text-xs font-medium anim-press flex items-center gap-1.5 shrink-0 whitespace-nowrap disabled:opacity-50"
              >
                <Database className="w-3.5 h-3.5 text-brand-strong" />
                <span>{session.archived_image_asset_id ? '更新资产库版本' : '存入核心资产'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Step Footer */}
      <div className="px-6 py-3.5 bg-secondary border-t border-border flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-1.5 rounded-[2px] text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors flex items-center gap-1.5 whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>上一步：换人试拍验证</span>
        </button>

        <span className="text-xs text-muted-foreground hidden sm:inline">
          所有解析结果与大模型调用日志已自动实时保存
        </span>
      </div>
    </div>
  );
};
