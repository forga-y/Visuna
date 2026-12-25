import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Copy,
  Check,
  ArrowUpRight,
  Camera,
  Film,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Layers,
  Columns2,
} from 'lucide-react';
import { SafeImage } from './SafeImage';
import { ViewfinderCorners } from './ViewfinderCorners';
import { BeforeAfterSlider } from './BeforeAfterSlider';
import { useApp } from '../../context/AppContext';
import { LookbookPlate, LOOKBOOK_SHOT_SCALE_LABELS } from '../../types';

interface LightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  imageUrl: string;
  plates?: LookbookPlate[];
  initialPlateIndex?: number;
  category?: string;
  tags?: string[];
  description?: string;
  opticalDetails?: {
    camera?: string;
    lighting?: string;
    colorPalette?: string[];
    location?: string;
  };
  promptSnippet?: string;
  onUseInStudio?: () => void;
  metaLine?: string;
  beforeImageUrl?: string;
  beforeLabel?: string;
  afterLabel?: string;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  imageUrl,
  plates,
  initialPlateIndex = 0,
  category,
  tags = [],
  description,
  opticalDetails,
  promptSnippet,
  onUseInStudio,
  metaLine,
  beforeImageUrl,
  beforeLabel = '上传原图',
  afterLabel = '灰底定妆',
}) => {
  const [copied, setCopied] = useState(false);
  const [activeIndex, setActiveIndex] = useState(initialPlateIndex);
  const [showOpticalDetails, setShowOpticalDetails] = useState(false);
  const [showCompareMode, setShowCompareMode] = useState(false);
  const { showToast, currentUser } = useApp();
  const filmstripRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; scrollLeft: number; moved: boolean }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const hasMultiPlates = Array.isArray(plates) && plates.length > 0;
  const activePlate = hasMultiPlates
    ? plates[Math.min(Math.max(activeIndex, 0), plates.length - 1)]
    : null;

  useEffect(() => {
    setActiveIndex(initialPlateIndex);
  }, [initialPlateIndex, isOpen]);

  useEffect(() => {
    setShowOpticalDetails(false);
    setShowCompareMode(false);
  }, [title, isOpen]);

  const canCompareBeforeAfter = Boolean(
    beforeImageUrl && beforeImageUrl !== (activePlate ? activePlate.image_url : imageUrl)
  );

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
      if (hasMultiPlates && plates.length > 1) {
        if (e.key === 'ArrowLeft') {
          setActiveIndex((prev) => (prev - 1 + plates.length) % plates.length);
        } else if (e.key === 'ArrowRight') {
          setActiveIndex((prev) => (prev + 1) % plates.length);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, hasMultiPlates, plates]);

  if (!isOpen || typeof document === 'undefined') return null;

  const displayImageUrl = activePlate ? activePlate.image_url : imageUrl;
  const displayCamera = activePlate?.camera_spec || opticalDetails?.camera;
  const displayLighting = activePlate?.lighting_note || opticalDetails?.lighting;

  const handleCopyPrompt = () => {
    if (promptSnippet) {
      navigator.clipboard.writeText(promptSnippet);
      setCopied(true);
      showToast('提示词已复制到剪贴板', 'success');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return createPortal(
    <div
      data-lightbox-modal="true"
      className="glass-backdrop anim-backdrop-in fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-6"
    >
      {/* Background click to dismiss */}
      <button
        type="button"
        aria-label="关闭灯箱"
        tabIndex={-1}
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="surface-modal anim-modal-in relative z-10 flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden border border-border md:flex-row"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭灯箱 (Esc)"
          className="glass-badge anim-press absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-[2px] transition-colors hover:bg-black/65"
          title="关闭 (Esc)"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Media Frame + Lookbook Filmstrip (Left/Top) */}
        <div className="relative flex flex-col justify-between overflow-hidden border-b border-border bg-secondary/55 p-6 sm:p-8 md:w-[55%] md:border-b-0 md:border-r">
          {canCompareBeforeAfter && (
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-2.5 pr-10">
              <span className="font-mono text-[11px] text-muted-foreground">
                {showCompareMode ? '原图 / 定妆分割对比' : '当前成片定妆视图'}
              </span>
              <button
                type="button"
                onClick={() => setShowCompareMode((prev) => !prev)}
                aria-pressed={showCompareMode}
                className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 text-xs font-medium transition-colors ${
                  showCompareMode
                    ? 'border-foreground bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground hover:border-foreground/40'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{showCompareMode ? '返回单图视图' : '原图对比'}</span>
              </button>
            </div>
          )}

          <div className="relative flex min-h-0 flex-1 items-center justify-center">
            {canCompareBeforeAfter && showCompareMode && beforeImageUrl ? (
              <div className="w-full max-w-[380px]">
                <BeforeAfterSlider
                  beforeUrl={beforeImageUrl}
                  afterUrl={displayImageUrl}
                  beforeLabel={beforeLabel}
                  afterLabel={afterLabel}
                />
              </div>
            ) : (
              <div className="fx-optical-frame relative overflow-hidden">
                <SafeImage
                  src={displayImageUrl}
                  alt={activePlate ? activePlate.title : title}
                  fallbackTitle={activePlate ? activePlate.title : title}
                  aspectRatioClass="aspect-[3/4]"
                  className="h-auto max-h-[64vh] w-full object-contain"
                />
                <ViewfinderCorners tone="media" insetClassName="inset-2.5" />
              </div>
            )}

            {hasMultiPlates && plates.length > 1 && !showCompareMode && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex((prev) => (prev - 1 + plates.length) % plates.length)
                  }
                  className="glass-badge absolute left-2.5 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[2px] transition-colors hover:bg-black/65"
                  title="上一页正片 (←)"
                  aria-label="上一页正片"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIndex((prev) => (prev + 1) % plates.length)}
                  className="glass-badge absolute right-2.5 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[2px] transition-colors hover:bg-black/65"
                  title="下一页正片 (→)"
                  aria-label="下一页正片"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          {/* Multi-Plate Contact Filmstrip */}
          {hasMultiPlates && plates.length > 1 && (
            <div className="mt-4 shrink-0 border-t border-border pt-3">
              <div className="mb-2 flex items-center justify-between font-mono text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5 font-sans-ui">
                  <Layers className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
                  <span>套系样册内页正片</span>
                </span>
                <span className="tabular-nums">
                  PLATE {String(activeIndex + 1).padStart(2, '0')} /{' '}
                  {String(plates.length).padStart(2, '0')}
                </span>
              </div>
              <div
                ref={filmstripRef}
                onPointerDown={(e) => {
                  const el = filmstripRef.current;
                  if (!el || el.scrollWidth <= el.clientWidth + 2) return;
                  dragRef.current = {
                    active: true,
                    startX: e.clientX,
                    scrollLeft: el.scrollLeft,
                    moved: false,
                  };
                }}
                onPointerMove={(e) => {
                  const st = dragRef.current;
                  const el = filmstripRef.current;
                  if (!st.active || !el) return;
                  const dx = e.clientX - st.startX;
                  if (Math.abs(dx) > 5) {
                    st.moved = true;
                    if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }
                    el.scrollLeft = st.scrollLeft - dx;
                  }
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  dragRef.current.active = false;
                  window.setTimeout(() => {
                    dragRef.current.moved = false;
                  }, 0);
                }}
                onPointerCancel={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  dragRef.current.active = false;
                }}
                className="flex cursor-grab items-center gap-2 overflow-x-auto pb-1 scrollbar-none active:cursor-grabbing select-none"
              >
                {plates.map((plt, idx) => {
                  const isCurrent = idx === activeIndex;
                  return (
                    <button
                      key={plt.id}
                      type="button"
                      onClick={(e) => {
                        if (dragRef.current.moved) {
                          e.preventDefault();
                          return;
                        }
                        setActiveIndex(idx);
                      }}
                      className={`relative h-16 w-12 shrink-0 overflow-hidden border transition-all ${
                        isCurrent
                          ? 'border-foreground opacity-100 ring-1 ring-foreground'
                          : 'border-border opacity-60 hover:opacity-100'
                      }`}
                      title={`${plt.title} (${LOOKBOOK_SHOT_SCALE_LABELS[plt.shot_scale]})`}
                    >
                      <SafeImage
                        src={plt.image_url}
                        alt={plt.title}
                        fallbackTitle={plt.title}
                        aspectRatioClass="aspect-[3/4]"
                        draggable={false}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Editorial Details Pane (Right) */}
        <div className="flex max-h-[92vh] flex-col justify-between overflow-y-auto bg-card p-7 text-card-foreground sm:p-9 md:w-[45%]">
          <div className="space-y-6">
            {/* Header info - unboxed metadata */}
            <div>
              <div className="mb-2.5 flex flex-wrap items-center gap-2 font-mono text-[11px] tracking-[0.12em] text-muted-foreground">
                {category && <span>{category}</span>}
                {category && metaLine && <span aria-hidden="true">·</span>}
                {metaLine && <span>{metaLine}</span>}
              </div>
              <h2 className="font-serif-editorial text-2xl leading-tight text-foreground sm:text-[1.85rem]">
                {title}
              </h2>
              {subtitle && (
                <p className="mt-1.5 font-serif-editorial text-base tracking-wide text-muted-foreground">
                  {subtitle}
                </p>
              )}
            </div>

            {/* Active Plate Metadata — flat hairline section without box-in-box nesting */}
            {activePlate && (
              <div className="space-y-1.5 border-t border-border pt-4 text-xs">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="font-semibold tabular-nums text-brand-strong">
                    PLATE {String(activeIndex + 1).padStart(2, '0')} ·{' '}
                    {LOOKBOOK_SHOT_SCALE_LABELS[activePlate.shot_scale]}
                  </span>
                  {activePlate.is_cover && (
                    <span className="font-sans-ui text-muted-foreground">封面主视觉</span>
                  )}
                </div>
                <div className="font-semibold text-foreground">{activePlate.title}</div>
                {activePlate.caption && (
                  <p className="leading-relaxed text-muted-foreground">{activePlate.caption}</p>
                )}
              </div>
            )}

            {/* Delivery Standard — clean 3-column hairline grid */}
            {hasMultiPlates && (
              <div className="space-y-2.5 border-t border-border pt-4">
                <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                  <span className="font-semibold uppercase tracking-wider text-brand-strong">
                    交付标准
                  </span>
                  <span className="tabular-nums">三机位成套 · {plates.length} 张内页</span>
                </div>
                <div className="grid grid-cols-3 divide-x divide-border border border-border text-center">
                  {[
                    { label: '远景', note: '全身 · 环境' },
                    { label: '中景', note: '半身 · 神态' },
                    { label: '特写', note: '局部 · 质感' },
                  ].map((item) => (
                    <div key={item.label} className="px-2 py-2">
                      <span className="block text-xs font-semibold text-foreground">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground">
                        {item.note}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Overall Series Description */}
            {description && (
              <p className="border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
                {description}
              </p>
            )}

            {/* Photography Technical Specifications - progressive disclosure */}
            {(opticalDetails || activePlate) && (
              <div className="space-y-2 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setShowOpticalDetails((prev) => !prev)}
                  aria-expanded={showOpticalDetails}
                  className="group/opt flex w-full items-center justify-between gap-3 text-left"
                >
                  <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <Camera className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
                    <span>摄影参数与布光规范</span>
                  </span>
                  <span className="flex items-center gap-1 font-mono text-xs text-muted-foreground transition-colors group-hover/opt:text-foreground">
                    {showOpticalDetails ? '收起' : '展开'}
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        showOpticalDetails ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                {!showOpticalDetails && (
                  <p className="line-clamp-2 font-mono text-xs leading-relaxed text-muted-foreground">
                    {[displayCamera, displayLighting].filter(Boolean).join(' · ') ||
                      '三机位光学参数与布光规范'}
                  </p>
                )}

                {showOpticalDetails && (
                  <div className="anim-page-enter grid grid-cols-1 gap-2.5 text-xs text-muted-foreground">
                    {displayCamera && (
                      <div className="flex items-start gap-2">
                        <span className="shrink-0 text-muted-foreground">机位镜头:</span>
                        <span className="font-mono text-foreground">{displayCamera}</span>
                      </div>
                    )}
                    {displayLighting && (
                      <div className="flex items-start gap-2">
                        <span className="shrink-0 text-muted-foreground">布光设计:</span>
                        <span className="text-foreground">{displayLighting}</span>
                      </div>
                    )}
                    {opticalDetails?.location && (
                      <div className="flex items-start gap-2">
                        <span className="shrink-0 text-muted-foreground">场景取景:</span>
                        <span className="text-foreground">{opticalDetails.location}</span>
                      </div>
                    )}
                    {opticalDetails?.colorPalette && opticalDetails.colorPalette.length > 0 && (
                      <div className="flex items-center gap-2">
                        <span className="shrink-0 text-muted-foreground">色盘构成:</span>
                        <div className="flex items-center gap-1.5">
                          {opticalDetails.colorPalette.map((color, idx) => (
                            <div
                              key={idx}
                              className="h-4 w-4 border border-border"
                              style={{ backgroundColor: color }}
                              title={color}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Tags - clean inline typography without pills */}
            {tags.length > 0 && (
              <div className="space-y-1.5 border-t border-border pt-4">
                <span className="block text-xs text-muted-foreground">适配骨相与气质</span>
                <p className="text-xs leading-normal text-muted-foreground">
                  {tags.map((t, idx) => (
                    <span key={idx}>
                      #{t}
                      {idx < tags.length - 1 ? ' ' : ''}
                    </span>
                  ))}
                </p>
              </div>
            )}

            {/* Prompt snippet (Strictly internal to Admin) */}
            {currentUser.role === 'admin' && promptSnippet && (
              <div className="space-y-2 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-mono text-xs font-semibold text-brand-strong">
                    <Film className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
                    <span>内部风格规范摘要</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className="flex items-center gap-1 text-xs text-brand-strong transition-colors hover:text-foreground"
                  >
                    {copied ? (
                      <Check className="h-3 w-3 text-success" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{copied ? '已复制' : '复制'}</span>
                  </button>
                </div>
                <div className="max-h-32 overflow-y-auto border border-border bg-muted p-3 font-mono text-xs leading-relaxed text-muted-foreground">
                  {promptSnippet}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Action Bar */}
          <div className="sticky bottom-0 mt-6 flex items-center justify-between gap-3 border-t border-border bg-card pb-1 pt-4">
            <div className="min-w-0">
              <span className="block font-mono text-xs tabular-nums text-muted-foreground">
                {hasMultiPlates ? `三机位 · ${plates.length} 张内页` : '角色资产'}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-0 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                关闭预览
              </button>
            </div>
            {onUseInStudio && (
              <button
                type="button"
                onClick={() => {
                  onUseInStudio();
                  onClose();
                }}
                className="anim-press flex items-center gap-1.5 whitespace-nowrap rounded-[2px] bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-hover"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{hasMultiPlates ? '以此样册定制' : '选定此角色拍摄'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
