import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  LOOKBOOK_SHOT_SCALE_LABELS,
  PhotoshootSeries,
  resolveSeriesPlates,
} from '../../types';
import { SafeImage } from '../common/SafeImage';
import { LightboxModal } from '../common/LightboxModal';
import { ViewfinderCorners } from '../common/ViewfinderCorners';
import { Button } from '../ui';
import { LookbookCard, LOOKBOOK_GRID_CLASS } from './LookbookCard';
import {
  Aperture,
  ArrowLeft,
  ArrowRight,
  Camera,
  ChevronDown,
  Eye,
  Film,
} from 'lucide-react';

export const LookbookDetailView: React.FC = () => {
  const {
    photoshootSeries,
    selectedLookbookId,
    lookbookReturnView,
    closeLookbookDetail,
    openLookbookDetail,
    openLookbookCatalog,
    openStudioWithAssets,
  } = useApp();

  const [activePlateIndex, setActivePlateIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const filmstripRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScrollLeft: 0, moved: false });

  const series = useMemo<PhotoshootSeries | null>(
    () =>
      photoshootSeries.find(
        (s) => s.id === selectedLookbookId && s.publication_status === 'published'
      ) || null,
    [photoshootSeries, selectedLookbookId]
  );

  const plates = useMemo(() => (series ? resolveSeriesPlates(series) : []), [series]);

  const publishedSeries = useMemo(
    () => photoshootSeries.filter((s) => s.publication_status === 'published'),
    [photoshootSeries]
  );

  useEffect(() => {
    setActivePlateIndex(0);
    setLightboxOpen(false);
  }, [selectedLookbookId]);

  if (!series) {
    return (
      <div className="mx-auto max-w-[1360px] px-5 py-16 sm:px-8 lg:px-10">
        <div className="border border-dashed border-border px-6 py-16 text-center">
          <p className="text-sm font-medium text-foreground">未找到该样册</p>
          <p className="mt-1 text-xs text-muted-foreground">
            样册可能已下架或暂不可预览。
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-4"
            onClick={() => openLookbookCatalog('all')}
          >
            返回全部样册
          </Button>
        </div>
      </div>
    );
  }

  const safeActiveIndex =
    plates.length > 0 ? Math.min(activePlateIndex, plates.length - 1) : 0;
  const activePlate = plates[safeActiveIndex] || null;
  const otherSeries = publishedSeries.filter((s) => s.id !== series.id).slice(0, 4);
  const backLabel = lookbookReturnView === 'explore' ? '返回展厅首页' : '返回全部样册';

  const openLightbox = (index: number) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  const handleFilmstripPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = filmstripRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 2) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handleFilmstripPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    const el = filmstripRef.current;
    if (!state.active || !el) return;
    const dx = e.clientX - state.startX;
    if (Math.abs(dx) > 5) {
      state.moved = true;
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      el.scrollLeft = state.startScrollLeft - dx;
    }
  };

  const handleFilmstripPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current.active = false;
    window.setTimeout(() => {
      dragStateRef.current.moved = false;
    }, 0);
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-16 px-6 py-10 sm:px-10 lg:space-y-20 lg:px-14 lg:py-14">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5 text-xs">
        <button
          type="button"
          onClick={closeLookbookDetail}
          className="inline-flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{backLabel}</span>
        </button>
        <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
          <span>Monograph</span>
          <span aria-hidden="true">/</span>
          <span className="text-foreground">{series.category}</span>
        </div>
      </div>

      {/* Main Monograph Spread */}
      <section className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start lg:gap-16">
        {/* Left: Linen Mat Stage + Contact Sheet Strip + Museum Placard */}
        <div className="space-y-6 lg:col-span-7">
          <div className="bg-secondary/60 p-5 sm:p-8 lg:p-10">
            <button
              type="button"
              onClick={() => openLightbox(safeActiveIndex)}
              aria-label={`全屏查看样册 ${series.title} 内页`}
              className="group relative mx-auto block aspect-[3/4] w-full max-w-[540px] overflow-hidden bg-muted"
            >
              <SafeImage
                key={activePlate?.image_url || series.cover_image_url}
                src={activePlate?.image_url || series.cover_image_url}
                alt={activePlate?.title || series.title}
                fallbackTitle={series.title}
                aspectRatioClass="aspect-[3/4]"
                className="anim-hero-image h-full w-full object-cover anim-lens-zoom"
              />
              <ViewfinderCorners tone="media" insetClassName="inset-3.5" />
            </button>
            <div className="mx-auto mt-4 flex max-w-[540px] items-center justify-between text-xs text-muted-foreground">
              <span className="font-mono text-[11px]">点击正片进入全屏灯箱审阅</span>
              <button
                type="button"
                onClick={() => openLightbox(safeActiveIndex)}
                className="inline-flex items-center gap-1.5 font-medium text-foreground underline-offset-4 hover:text-brand-strong hover:underline"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>全屏审阅</span>
              </button>
            </div>
          </div>

          {plates.length > 0 && (
            <div className="space-y-6">
              {/* Contact Sheet Filmstrip (supports pointer-capture horizontal scrub when > 4 plates) */}
              <div
                ref={filmstripRef}
                onPointerDown={handleFilmstripPointerDown}
                onPointerMove={handleFilmstripPointerMove}
                onPointerUp={handleFilmstripPointerUp}
                onPointerCancel={handleFilmstripPointerUp}
                className={
                  plates.length > 4
                    ? 'flex cursor-grab gap-3 overflow-x-auto pb-1 scrollbar-none active:cursor-grabbing select-none'
                    : 'grid grid-cols-4 gap-3'
                }
              >
                {plates.map((plate, idx) => {
                  const isActive = idx === safeActiveIndex;
                  return (
                    <button
                      key={plate.id}
                      type="button"
                      onClick={(e) => {
                        if (dragStateRef.current.moved) {
                          e.preventDefault();
                          return;
                        }
                        setActivePlateIndex(idx);
                      }}
                      aria-label={`查看内页 ${idx + 1}：${plate.title}`}
                      aria-pressed={isActive}
                      className={`group/frame flex flex-col gap-1.5 text-left ${
                        plates.length > 4 ? 'w-[122px] shrink-0 sm:w-[136px]' : ''
                      }`}
                    >
                      <div
                        className={`relative aspect-[3/4] w-full overflow-hidden border transition-all ${
                          isActive
                            ? 'border-foreground opacity-100 ring-1 ring-foreground'
                            : 'border-border opacity-60 group-hover/frame:opacity-100'
                        }`}
                      >
                        <SafeImage
                          src={plate.image_url}
                          alt={plate.title}
                          fallbackTitle={plate.title}
                          aspectRatioClass="aspect-[3/4]"
                          loading="lazy"
                          draggable={false}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <span
                        className={`font-mono text-[10px] tabular-nums ${
                          isActive ? 'font-semibold text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')} · {LOOKBOOK_SHOT_SCALE_LABELS[plate.shot_scale]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Museum Wall Placard for Active Plate */}
              {activePlate && (
                <div className="space-y-2 border-t border-border pt-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-brand-strong">
                      Plate {String(safeActiveIndex + 1).padStart(2, '0')} /{' '}
                      {String(plates.length).padStart(2, '0')} ·{' '}
                      {LOOKBOOK_SHOT_SCALE_LABELS[activePlate.shot_scale]}
                    </span>
                    {activePlate.camera_spec && (
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {activePlate.camera_spec}
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-semibold tracking-tight text-foreground">
                    {activePlate.title}
                  </h2>
                  {activePlate.caption && (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {activePlate.caption}
                    </p>
                  )}
                  {activePlate.lighting_note && (
                    <p className="font-mono text-[11px] text-muted-foreground">
                      布光注解：{activePlate.lighting_note}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Sticky Monograph Colophon & Progressive Disclosures */}
        <div className="space-y-6 lg:col-span-5 lg:sticky lg:top-24">
          <div className="space-y-2.5">
            <p className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground">
              {series.category} · {series.author_name?.includes('预研') ? '预研室上架' : '官方样册'}
            </p>
            {series.subtitle && (
              <p className="font-serif-editorial text-xl text-muted-foreground sm:text-2xl">
                {series.subtitle}
              </p>
            )}
            <h1 className="font-display text-3xl text-foreground sm:text-4xl">
              {series.title}
            </h1>
          </div>

          <p className="text-sm leading-relaxed text-muted-foreground">{series.description}</p>

          <div className="grid grid-cols-2 divide-x divide-border border-y border-border py-4 text-xs">
            <div className="pr-4">
              <span className="block font-mono text-[11px] text-muted-foreground">机位规划</span>
              <span className="mt-1 block font-semibold tabular-nums text-foreground">
                {series.shot_plan.length} 机位成套
              </span>
            </div>
            <div className="pl-4">
              <span className="block font-mono text-[11px] text-muted-foreground">套系内页</span>
              <span className="mt-1 block font-semibold tabular-nums text-foreground">
                {plates.length} 张正片
              </span>
            </div>
          </div>

          {/* Film Color Palette Swatches */}
          {series.visual_specification.color_palette.length > 0 && (
            <div className="space-y-2">
              <span className="block font-mono text-[11px] text-muted-foreground">
                胶片色彩构成 · Film Color Chart
              </span>
              <div className="flex flex-wrap items-center gap-3">
                {series.visual_specification.color_palette.map((color, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <span
                      className="h-4 w-4 border border-border"
                      style={{ backgroundColor: color }}
                      title={color}
                    />
                    <span className="font-mono text-[10px] uppercase tabular-nums text-muted-foreground">
                      {color}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              size="lg"
              onClick={() => openStudioWithAssets({ seriesId: series.id })}
              className="flex-1"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>以此样册预约拍摄</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => openLightbox(safeActiveIndex)}
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span>全屏灯箱</span>
            </Button>
          </div>

          {/* Progressive disclosure: shot plan + optical specs */}
          <div className="divide-y divide-border border-y border-border">
            <details className="group py-4" open>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                <span className="inline-flex items-center gap-2">
                  <Film className="h-4 w-4 text-brand-strong" aria-hidden="true" />
                  <span>三机位分镜规划</span>
                </span>
                <span className="flex items-center gap-1.5 font-mono text-[11px] font-normal tabular-nums text-muted-foreground">
                  {series.shot_plan.length} 机位
                  <ChevronDown
                    className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 [details[open]_&]:rotate-180"
                    aria-hidden="true"
                  />
                </span>
              </summary>
              <div className="space-y-3.5 pt-4">
                {series.shot_plan.map((shot, idx) => (
                  <div
                    key={shot.id}
                    className="grid grid-cols-[24px_minmax(0,1fr)] gap-2.5 text-xs"
                  >
                    <span className="font-mono font-semibold tabular-nums text-brand-strong">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <span className="font-medium text-foreground">{shot.name}</span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {shot.lens_choice}
                        </span>
                      </div>
                      <p className="mt-0.5 leading-relaxed text-muted-foreground">
                        {shot.framing}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </details>

            <details className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                <span className="inline-flex items-center gap-2">
                  <Aperture className="h-4 w-4 text-brand-strong" aria-hidden="true" />
                  <span>光学与造型规范</span>
                </span>
                <span className="flex items-center gap-1.5 font-mono text-[11px] font-normal text-muted-foreground">
                  <span className="[details[open]_&]:hidden">展开</span>
                  <span className="hidden [details[open]_&]:inline">收起</span>
                  <ChevronDown
                    className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 [details[open]_&]:rotate-180"
                    aria-hidden="true"
                  />
                </span>
              </summary>
              <dl className="grid grid-cols-1 gap-x-5 gap-y-3 pt-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="font-mono text-[11px] text-muted-foreground">机位镜头</dt>
                  <dd className="mt-0.5 leading-relaxed text-foreground">
                    {series.visual_specification.camera_setup}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] text-muted-foreground">布光设计</dt>
                  <dd className="mt-0.5 leading-relaxed text-foreground">
                    {series.visual_specification.lighting_design}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] text-muted-foreground">场景取景</dt>
                  <dd className="mt-0.5 leading-relaxed text-foreground">
                    {series.visual_specification.location}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] text-muted-foreground">服饰造型</dt>
                  <dd className="mt-0.5 leading-relaxed text-foreground">
                    {series.visual_specification.wardrobe_direction}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] text-muted-foreground">视觉气质</dt>
                  <dd className="mt-0.5 leading-relaxed text-foreground">
                    {series.visual_specification.visual_style}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] text-muted-foreground">胶片肌理</dt>
                  <dd className="mt-0.5 leading-relaxed text-foreground">
                    {series.visual_specification.texture_and_grain}
                  </dd>
                </div>
              </dl>
            </details>
          </div>

          {series.character_compatibility.length > 0 && (
            <div className="space-y-1.5 text-xs">
              <span className="font-mono text-[11px] text-muted-foreground">适配骨相与气质</span>
              <p className="leading-relaxed text-muted-foreground">
                {series.character_compatibility.join(' · ')}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* More lookbooks */}
      {otherSeries.length > 0 && (
        <section className="space-y-10 border-t border-border pt-16">
          <div className="flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-serif-editorial text-sm italic text-muted-foreground">
                Further Reading
              </p>
              <h2 className="mt-1 font-serif-editorial text-2xl text-foreground sm:text-3xl">
                更多画册
              </h2>
            </div>
            <button
              type="button"
              onClick={() => openLookbookCatalog('all')}
              className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-foreground underline-offset-4 hover:text-brand-strong hover:underline sm:self-auto"
            >
              <span>查看全部样册</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className={LOOKBOOK_GRID_CLASS}>
            {otherSeries.map((item, idx) => (
              <LookbookCard
                key={item.id}
                series={item}
                revealDelayMs={idx * 100}
                indexLabel={`Plate ${String(idx + 1).padStart(2, '0')}`}
                onOpen={(next) => openLookbookDetail(next.id, lookbookReturnView)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Plate Lightbox */}
      {lightboxOpen && (
        <LightboxModal
          isOpen={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
          title={series.title}
          subtitle={series.subtitle}
          imageUrl={series.cover_image_url}
          plates={plates}
          initialPlateIndex={lightboxIndex}
          category={series.category}
          description={series.description}
          tags={series.character_compatibility}
          opticalDetails={{
            camera: series.visual_specification.camera_setup,
            lighting: series.visual_specification.lighting_design,
            location: series.visual_specification.location,
            colorPalette: series.visual_specification.color_palette,
          }}
          promptSnippet={series.visual_specification.visual_style}
          onUseInStudio={() => openStudioWithAssets({ seriesId: series.id })}
          metaLine={`出品: ${series.author_name} · ${series.shot_plan.length} 个镜头机位`}
        />
      )}
    </div>
  );
};
