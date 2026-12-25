import React, { useRef, useState, useEffect } from 'react';
import {
  ThemeRdSession,
  RdReferenceSourceType,
  RdPlatformTag,
  RdTitleSource,
  RdVisualAnalysisSnapshot,
} from '../../../types';
import {
  STUDIO_RD_REFERENCE_PRESETS,
  StudioRdPresetReference,
  PHOTOGRAPHY_CATEGORY_GROUPS,
  findPhotographyCategoryMeta,
  isCustomLegacyCategory,
  RD_TITLE_SOURCE_LABELS,
  getRdAnalysisVersion,
} from '../../../data';
import { SafeImage } from '../../common/SafeImage';
import { ViewfinderCorners } from '../../common/ViewfinderCorners';
import { HelpTooltip } from '../../common/HelpTooltip';
import { SegmentedControl } from '../../ui';
import {
  Upload,
  Link2,
  Film,
  Sparkles,
  Maximize2,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';

interface RdReferenceIntakePanelProps {
  activeSession: ThemeRdSession;
  /** 参考图展示地址；由 asset_id 解析，activeSession 上的 URL 仅作缓存。 */
  referenceImageUrl?: string;
  isExtracting: boolean;
  onUpdateReferenceDraft: (updates: {
    title?: string;
    titleSource?: RdTitleSource;
    category?: string;
    sourceType?: RdReferenceSourceType;
    platformTag?: RdPlatformTag;
    imageUrl?: string;
    directorNote?: string;
    stripOriginalIdentity?: boolean;
  }) => void;
  onExtractVisualDna: () => void;
  onSkipToNext: () => void;
  restorableAnalysis?: RdVisualAnalysisSnapshot | null;
  onRestoreAnalysis?: (analysisId: string) => void;
  onOpenLightbox: (url: string, title: string) => void;
  onNotify?: (message: string, type?: 'success' | 'info' | 'error') => void;
}

const PLATFORM_OPTIONS: RdPlatformTag[] = [
  '小红书采集',
  'Instagram采集',
  'Pinterest画板',
  '杂志Editorial',
  '工坊底片库',
];

type IntakeMode = 'presets' | 'upload' | 'url_paste';

function isValidImageUrlInput(raw: string): boolean {
  const val = raw.trim();
  if (!val) return false;
  return (
    val.startsWith('https://') ||
    val.startsWith('http://') ||
    val.startsWith('/') ||
    val.startsWith('data:image/')
  );
}

export const RdReferenceIntakePanel: React.FC<RdReferenceIntakePanelProps> = ({
  activeSession,
  referenceImageUrl,
  isExtracting,
  onUpdateReferenceDraft,
  onExtractVisualDna,
  onSkipToNext,
  restorableAnalysis,
  onRestoreAnalysis,
  onOpenLightbox,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [intakeMode, setIntakeMode] = useState<IntakeMode>(() => {
    const st = activeSession.reference_source.source_type;
    if (st === 'local_upload') return 'upload';
    if (st === 'external_url' || st === 'clipboard_paste') return 'url_paste';
    return 'presets';
  });
  const [externalUrlInput, setExternalUrlInput] = useState(
    activeSession.reference_source.source_type === 'external_url'
      ? activeSession.reference_source.image_url
      : ''
  );
  const [urlError, setUrlError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showAdvancedMeta, setShowAdvancedMeta] = useState(false);
  // 课题名输入使用本地草稿，blur/Enter 时才落库，避免每敲一个字都写一条历史。
  const [titleDraft, setTitleDraft] = useState(activeSession.title);

  // Sync local intake UI state whenever active session switches
  useEffect(() => {
    const st = activeSession.reference_source.source_type;
    if (st === 'local_upload') setIntakeMode('upload');
    else if (st === 'external_url' || st === 'clipboard_paste') setIntakeMode('url_paste');
    else setIntakeMode('presets');

    setExternalUrlInput(
      st === 'external_url' ? activeSession.reference_source.image_url : ''
    );
    setUrlError(null);
    setTitleDraft(activeSession.title);
  }, [activeSession.id, activeSession.title]);

  const commitTitleDraft = () => {
    const nextTitle = titleDraft.trim();
    if (!nextTitle) {
      setTitleDraft(activeSession.title);
      return;
    }
    if (nextTitle !== activeSession.title) {
      onUpdateReferenceDraft({ title: nextTitle, titleSource: 'manual' });
    }
  };

  const readImageFile = (file: File, sourceType: RdReferenceSourceType) => {
    if (!file.type.startsWith('image/')) {
      onNotify?.('请上传 JPG、PNG 或 WebP 格式的图片文件', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl) {
        onUpdateReferenceDraft({
          sourceType,
          imageUrl: dataUrl,
          title:
            activeSession.title === '未命名主题预研课题'
              ? file.name.replace(/\.[^/.]+$/, '') || activeSession.title
              : activeSession.title,
          titleSource:
            activeSession.title === '未命名主题预研课题' ? 'auto' : undefined,
        });
        onNotify?.(
          sourceType === 'clipboard_paste'
            ? '已从剪贴板载入参考截图，请点击「开始解析视觉方案」'
            : `已载入本地参考图「${file.name}」`,
          'info'
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePasteEvent = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          readImageFile(file, 'clipboard_paste');
          return;
        }
      }
    }
  };

  const handleApplyPreset = (preset: StudioRdPresetReference) => {
    setUrlError(null);
    const preservesCustomTitle = !(
      activeSession.status === 'extracting' ||
      STUDIO_RD_REFERENCE_PRESETS.some((p) => p.title === activeSession.title) ||
      activeSession.title === '未命名主题预研课题'
    );
    onUpdateReferenceDraft({
      sourceType: 'studio_library',
      platformTag: preset.platformTag,
      imageUrl: preset.imageUrl,
      title: preservesCustomTitle ? activeSession.title : preset.title,
      titleSource: preservesCustomTitle ? activeSession.title_source : 'preset',
      category: preset.category,
      directorNote: preset.defaultDirectorNote,
    });
    if (
      preservesCustomTitle &&
      activeSession.title !== preset.title &&
      activeSession.reference_source.image_url !== preset.imageUrl
    ) {
      onNotify?.(
        `参考图已切换为「${preset.title.split('·')[0].trim()}」，课题名仍为「${activeSession.title}」，可在「采编归属设置」中修改。`,
        'info'
      );
    }
  };

  const handleApplyExternalUrl = () => {
    const trimmed = externalUrlInput.trim();
    if (!isValidImageUrlInput(trimmed)) {
      setUrlError('请输入有效的图片地址（支持 https://、http:// 或站内路径）');
      return;
    }
    setUrlError(null);
    onUpdateReferenceDraft({
      sourceType: 'external_url',
      imageUrl: trimmed,
    });
    onNotify?.('外部参考图链接已载入，点击下方解析即可提纯光学方案', 'info');
  };

  const hasExistingPlan = activeSession.status !== 'extracting';
  const analyzedUrl = activeSession.reference_source.analyzed_image_url;
  const isReferenceDirty =
    hasExistingPlan &&
    Boolean(analyzedUrl) &&
    activeSession.reference_source.image_url !== analyzedUrl;

  const displayImageUrl =
    referenceImageUrl || activeSession.reference_source.image_url;
  const currentPreset = STUDIO_RD_REFERENCE_PRESETS.find(
    (preset) => preset.imageUrl === activeSession.reference_source.image_url
  );
  const analysisVersion = getRdAnalysisVersion(activeSession);
  const titleSourceLabel =
    RD_TITLE_SOURCE_LABELS[activeSession.title_source || 'legacy'];
  const previousTitleEntry = [...(activeSession.title_history || [])]
    .reverse()
    .find((entry) => entry.title !== activeSession.title);
  const parseStatus = isExtracting
    ? { label: '正在解析视觉方案', toneClass: 'text-brand-strong' }
    : isReferenceDirty
      ? restorableAnalysis
        ? { label: '参考图已更换 · 可恢复历史版本', toneClass: 'text-brand-strong' }
        : { label: '参考图已更换 · 待重新解析', toneClass: 'text-warning' }
      : hasExistingPlan
        ? activeSession.reference_source.analyzed_at
          ? { label: '视觉方案已解析', toneClass: 'text-success' }
          : { label: '旧方案 · 未记录解析版本', toneClass: 'text-warning' }
        : { label: '等待解析参考图', toneClass: 'text-muted-foreground' };

  return (
    <div
      onPaste={handlePasteEvent}
      className="bg-card border border-border rounded-[2px] overflow-hidden surface-atelier"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border">
        {/* Left: Optically Pure Reference Specimen Canvas (Zero Scrim Washout in Light/Dark Mode) */}
        <div className="lg:col-span-5 p-5 sm:p-6 bg-secondary/55 flex flex-col justify-between gap-3.5 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <div className="font-semibold text-foreground truncate">
                {activeSession.title}
              </div>
              <div className="text-xs text-muted-foreground mt-0.5 truncate">
                当前参考底片 · {activeSession.reference_source.platform_tag} · {activeSession.category}
              </div>
            </div>
            <span className="font-mono text-xs text-muted-foreground tabular-nums shrink-0">
              {activeSession.session_code}
            </span>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) readImageFile(file, 'local_upload');
            }}
            className={`relative aspect-[4/5] max-h-[400px] w-full mx-auto rounded-[2px] overflow-hidden bg-muted border transition-colors fx-optical-frame group ${ isDragging ? 'border-brand ring-2 ring-brand/30' : 'border-border' }`}
          >
            <ViewfinderCorners tone="media" insetClassName="inset-2.5" />
            <SafeImage
              src={displayImageUrl}
              alt={activeSession.title}
              fallbackTitle={activeSession.title}
              className="w-full h-full object-cover"
            />

            <button
              type="button"
              onClick={() =>
                onOpenLightbox(displayImageUrl, activeSession.title)
              }
              className="absolute top-3 right-3 glass-badge p-1.5 rounded-[2px] text-foreground hover:text-brand-strong transition-colors"
              title="放大检视无损原图"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1 text-xs text-muted-foreground">
            <div className="flex items-center justify-between gap-2">
              <span>支持拖拽图片至此，或按 Ctrl+V 直接粘贴截图</span>
              <span className="shrink-0">
                <HelpTooltip glossaryKey="identity_stripping">
                  {activeSession.reference_source.strip_original_identity
                    ? '剥离原图五官'
                    : '保留原图特征'}
                </HelpTooltip>
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              仅提取光影、构图、色彩与材质；请确认你拥有该参考图的使用权。
            </p>
          </div>
        </div>

        {/* Right: Focused Step-1 Onboarding Controls */}
        <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span className={`font-medium ${parseStatus.toneClass}`}>{parseStatus.label}</span>
                <span className="truncate text-muted-foreground">
                  · {currentPreset ? currentPreset.title.split('·')[0].trim() : '自定义参考图'}
                </span>
              </div>
              <span
                className="font-mono tabular-nums text-muted-foreground"
                title={
                  activeSession.reference_source.analyzed_at
                    ? `解析于 ${activeSession.reference_source.analyzed_at} · ${
                        activeSession.reference_source.analysis_model || 'unknown'
                      } · REF-${activeSession.reference_source.reference_hash || '--------'}`
                    : activeSession.session_code
                }
              >
                {analysisVersion > 0 ? `方案 v${analysisVersion} · ` : '未版本化 · '}
                {activeSession.reference_source.reference_hash
                  ? `REF-${activeSession.reference_source.reference_hash}`
                  : activeSession.session_code}
              </span>
            </div>

            {isReferenceDirty && (
              <div className="rounded-[2px] border border-warning/35 bg-warning/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-warning min-w-0">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {restorableAnalysis
                      ? `这张图在 ${restorableAnalysis.analyzed_at} 解析过（${restorableAnalysis.analysis_model}），可恢复该版本，无需重新调用模型。`
                      : '参考底片已更换，请点击「重新解析视觉方案」提取新底片参数后再进入后续试拍。'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {restorableAnalysis && onRestoreAnalysis && (
                    <button
                      type="button"
                      onClick={() => onRestoreAnalysis(restorableAnalysis.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:text-brand-strong shrink-0 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>恢复该图方案</span>
                    </button>
                  )}
                  {analyzedUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateReferenceDraft({
                          imageUrl: analyzedUrl,
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:text-brand-strong shrink-0 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>恢复上一张底片</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 1. Source Picker Tabs */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-foreground inline-flex items-center gap-1.5">
                  <span>选择灵感参考图</span>
                  <HelpTooltip
                    glossaryKey="reference_donor_concept"
                    preferredPlacement="bottom"
                  />
                </span>

                <SegmentedControl
                  ariaLabel="参考图采编方式"
                  value={intakeMode}
                  onChange={setIntakeMode}
                  options={[
                    { id: 'presets', label: '精选示例', icon: Film },
                    { id: 'upload', label: '上传图片', icon: Upload },
                    { id: 'url_paste', label: '粘贴 / 链接', icon: Link2 },
                  ]}
                />
              </div>

              {/* Tab Content */}
              {intakeMode === 'presets' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {STUDIO_RD_REFERENCE_PRESETS.map((preset) => {
                    const isSelected =
                      activeSession.reference_source.image_url === preset.imageUrl;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyPreset(preset)}
                        className={`min-w-0 p-2 rounded-[2px] border text-left transition-colors flex flex-col gap-1.5 ${ isSelected ? 'border-brand bg-secondary' : 'border-border hover:bg-secondary' }`}
                      >
                        <div className="aspect-[16/10] w-full rounded-[2px] overflow-hidden bg-muted fx-optical-frame">
                          <SafeImage
                            src={preset.imageUrl}
                            alt={preset.title}
                            fallbackTitle={preset.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="text-xs font-medium text-foreground truncate">
                          {preset.title.split('·')[0].trim()}
                        </div>
                        <div className="text-xs text-muted-foreground truncate">
                          {preset.category}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {intakeMode === 'upload' && (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border border-dashed border-border hover:border-foreground/40 rounded-[2px] p-6 text-center cursor-pointer bg-secondary transition-colors"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) readImageFile(file, 'local_upload');
                      e.target.value = '';
                    }}
                  />
                  <Upload className="w-5 h-5 text-brand-strong mx-auto mb-2" />
                  <div className="text-xs font-medium text-foreground">
                    点击选择本地参考图，或直接拖拽到左侧画幅区
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    支持 JPG / PNG / WebP，建议长边 ≥ 1200px；未选择新文件时，解析仍使用左侧当前参考图。
                  </div>
                </div>
              )}

              {intakeMode === 'url_paste' && (
                <div className="space-y-2.5 bg-secondary rounded-[2px] p-4 border border-border">
                  <div className="text-xs text-muted-foreground">
                    方式 A：复制小红书 / 网页图片后，直接按{' '}
                    <kbd className="px-1.5 py-0.5 rounded-[2px] bg-card border border-border font-mono text-xs text-foreground">
                      Ctrl+V
                    </kbd>{' '}
                    粘贴载入。
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={externalUrlInput}
                      onChange={(e) => {
                        setExternalUrlInput(e.target.value);
                        if (urlError) setUrlError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleApplyExternalUrl();
                        }
                      }}
                      placeholder="方式 B：粘贴公开可访问的图片链接 URL..."
                      className="h-9 flex-1 min-w-0 bg-input border border-border rounded-[2px] px-3 text-xs text-foreground font-mono focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                    />
                    <button
                      type="button"
                      onClick={handleApplyExternalUrl}
                      className="h-9 px-3.5 rounded-[2px] bg-card hover:bg-secondary border border-border text-xs font-medium text-foreground shrink-0 whitespace-nowrap anim-press"
                    >
                      载入图片
                    </button>
                  </div>
                  {urlError && (
                    <div className="text-xs text-destructive">{urlError}</div>
                  )}
                </div>
              )}
            </div>

            {/* 2. Single Clean Intent Note (Optional) */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <label className="text-xs font-semibold text-foreground inline-flex items-center gap-1">
                  <span>
                    参考重点说明{' '}
                    <span className="font-normal text-muted-foreground">（选填）</span>
                  </span>
                  <HelpTooltip glossaryKey="director_intent_note" />
                </label>
                <span className="text-xs text-muted-foreground">
                  引导模型重点提取哪些光影技法、忽略哪些杂物
                </span>
              </div>
              <textarea
                rows={2}
                value={activeSession.reference_source.director_note}
                onChange={(e) => onUpdateReferenceDraft({ directorNote: e.target.value })}
                placeholder="例如：重点提取低角度硬光轮廓与亚麻材质褶皱，不要原图人物妆面与路牌杂物..."
                className="w-full bg-input border border-border rounded-[2px] px-3.5 py-2.5 text-xs text-foreground leading-relaxed focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
              />
            </div>

            {/* 3. Progressive Disclosure: Auxiliary Metadata Collapsed by Default */}
            <div className="border-t border-border pt-3.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground py-1 gap-2">
                <div className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-brand-strong shrink-0" />
                  <span className="font-medium text-foreground shrink-0">采编归属设置</span>
                  <HelpTooltip glossaryKey="intake_metadata_config" />
                  <span className="truncate">
                    · {activeSession.category} · {activeSession.reference_source.platform_tag} ·{' '}
                    {activeSession.reference_source.strip_original_identity
                      ? '已剥离原图五官'
                      : '保留原图特征'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdvancedMeta((v) => !v)}
                  className="inline-flex items-center gap-1 shrink-0 hover:text-foreground transition-colors"
                >
                  <span>{showAdvancedMeta ? '收起' : '修改'}</span>
                  {showAdvancedMeta ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {showAdvancedMeta && (
                <div className="mt-3 pt-3 border-t border-border space-y-3 anim-console-enter">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground block">课题名称</label>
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
                        className="h-9 w-full bg-input border border-border rounded-[2px] px-2.5 text-xs text-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                      />
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span>来源：{titleSourceLabel}</span>
                        {previousTitleEntry && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateReferenceDraft({
                                title: previousTitleEntry.title,
                                titleSource: 'manual',
                              })
                            }
                            className="underline underline-offset-2 hover:text-foreground"
                            title={`来源：${RD_TITLE_SOURCE_LABELS[previousTitleEntry.source]} · ${previousTitleEntry.reason}`}
                          >
                            恢复上一名称「{previousTitleEntry.title}」
                          </button>
                        )}
                      </div>
                      {activeSession.pending_title_suggestion && (
                        <div className="text-xs leading-relaxed text-warning">
                          本次解析建议「{activeSession.pending_title_suggestion.title}」待确认，可到 Step 2 采用或保留现名。
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground flex items-center gap-1">
                        <span>摄影分类</span>
                        <HelpTooltip
                          glossaryKey="photography_taxonomy"
                          footerHint={
                            findPhotographyCategoryMeta(activeSession.category)
                              ? `当前「${activeSession.category}」光学倾向：${findPhotographyCategoryMeta(activeSession.category)?.typicalOpticalHint}`
                              : undefined
                          }
                        />
                      </label>
                      <select
                        value={activeSession.category}
                        onChange={(e) => onUpdateReferenceDraft({ category: e.target.value })}
                        title={findPhotographyCategoryMeta(activeSession.category)?.typicalOpticalHint}
                        className="h-9 w-full bg-input border border-border rounded-[2px] px-2.5 text-xs text-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                      >
                        {isCustomLegacyCategory(activeSession.category) && (
                          <option value={activeSession.category}>
                            {activeSession.category}
                          </option>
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

                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground block">来源渠道</label>
                      <select
                        value={activeSession.reference_source.platform_tag}
                        onChange={(e) =>
                          onUpdateReferenceDraft({
                            platformTag: e.target.value as RdPlatformTag,
                          })
                        }
                        className="h-9 w-full bg-input border border-border rounded-[2px] px-2.5 text-xs text-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                      >
                        {PLATFORM_OPTIONS.map((plat) => (
                          <option key={plat} value={plat}>
                            {plat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs text-muted-foreground hover:text-foreground">
                    <input
                      type="checkbox"
                      checked={activeSession.reference_source.strip_original_identity}
                      onChange={(e) =>
                        onUpdateReferenceDraft({ stripOriginalIdentity: e.target.checked })
                      }
                      className="rounded-[2px] border-border text-brand-strong focus:ring-brand"
                    />
                    <ShieldCheck className="w-3.5 h-3.5 text-success shrink-0" />
                    <span>自动剥离原图野生人物五官骨相，仅提取可迁移的摄影视觉方案</span>
                    <HelpTooltip glossaryKey="identity_stripping" />
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Primary Step-1 Action Row */}
          <div className="pt-3 border-t border-border flex flex-wrap items-center justify-end gap-2.5">
            <span className="mr-auto text-xs text-muted-foreground">
              本次将解析左侧当前图
              <span className="ml-1 text-foreground">
                · {currentPreset ? currentPreset.title.split('·')[0].trim() : '自定义参考图'}
              </span>
              {intakeMode === 'url_paste' &&
                externalUrlInput.trim() &&
                externalUrlInput.trim() !== activeSession.reference_source.image_url && (
                  <span className="ml-1 text-warning">· 链接尚未载入</span>
                )}
            </span>
            {hasExistingPlan && !isReferenceDirty && (
              <button
                type="button"
                onClick={onSkipToNext}
                className="px-3.5 py-2.5 rounded-[2px] border border-border bg-secondary hover:bg-secondary text-foreground text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>查看当前方案</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={onExtractVisualDna}
              disabled={isExtracting}
              className="px-5 py-2.5 rounded-[2px] bg-primary text-primary-foreground hover:bg-primary-hover font-medium text-xs anim-press flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-50"
            >
              <Sparkles className={`w-3.5 h-3.5 ${isExtracting ? 'animate-spin' : ''}`} />
              <span>
                {isExtracting
                  ? '正在解析画面主次与光色参数...'
                  : hasExistingPlan
                    ? '重新解析视觉方案'
                    : '开始解析视觉方案'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
