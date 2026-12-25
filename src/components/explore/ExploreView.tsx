import React, { useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Character, LOOKBOOK_SHOT_SCALE_LABELS, resolveSeriesPlates } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { LightboxModal } from '../common/LightboxModal';
import { ViewfinderCorners } from '../common/ViewfinderCorners';
import { RegistrationDivider } from '../common/RegistrationDivider';
import { Button } from '../ui';
import { LookbookCard } from '../lookbooks/LookbookCard';
import { ArrowRight, ArrowUpRight } from 'lucide-react';

const HOME_CHARACTER_LIMIT = 6;

export const ExploreView: React.FC = () => {
  const {
    photoshootSeries,
    characters,
    openStudioWithAssets,
    openLookbookCatalog,
    openLookbookDetail,
    setCurrentView,
  } = useApp();

  const [activeCharacter, setActiveCharacter] = useState<Character | null>(null);
  const [heroSeriesIdx, setHeroSeriesIdx] = useState(0);
  const [heroPlateIdx, setHeroPlateIdx] = useState(0);
  const [activeCraftIdx, setActiveCraftIdx] = useState(0);
  const [activePalette, setActivePalette] = useState<'cyanotype' | 'celadon' | 'burgundy'>(() => {
    if (typeof document !== 'undefined') {
      const attr = document.documentElement.getAttribute('data-palette');
      if (attr === 'cyanotype' || attr === 'celadon' || attr === 'burgundy') return attr;
    }
    return 'cyanotype';
  });
  const heroStageRef = useRef<HTMLDivElement | null>(null);

  const handleSwitchPalette = (next: 'cyanotype' | 'celadon' | 'burgundy') => {
    setActivePalette(next);
    document.documentElement.setAttribute('data-palette', next);
    try {
      localStorage.setItem('visuna_portal_palette_v1', next);
    } catch {
      // ignore storage errors
    }
  };

  const publishedSeries = useMemo(
    () => photoshootSeries.filter((s) => s.publication_status === 'published'),
    [photoshootSeries]
  );

  const heroCandidates = publishedSeries.slice(0, 3);
  const activeHeroSeries = heroCandidates[heroSeriesIdx] || publishedSeries[0] || null;
  const activeHeroPlates = useMemo(
    () => (activeHeroSeries ? resolveSeriesPlates(activeHeroSeries) : []),
    [activeHeroSeries]
  );
  const safePlateIdx =
    activeHeroPlates.length > 0 ? Math.min(heroPlateIdx, activeHeroPlates.length - 1) : 0;
  const activeHeroPlate = activeHeroPlates[safePlateIdx] || null;

  const leadSeries = publishedSeries[0] || null;
  const leadPlates = useMemo(
    () => (leadSeries ? resolveSeriesPlates(leadSeries) : []),
    [leadSeries]
  );
  const salonSeries = publishedSeries.slice(1, 4);

  const publishedCharacters = useMemo(
    () => characters.filter((c) => c.visibility === 'published'),
    [characters]
  );
  const displayedCharacters = publishedCharacters.slice(0, HOME_CHARACTER_LIMIT);

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = heroStageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    el.style.setProperty('--parallax-x', x.toFixed(3));
    el.style.setProperty('--parallax-y', y.toFixed(3));
  };

  const handleHeroPointerLeave = () => {
    const el = heroStageRef.current;
    if (!el) return;
    el.style.setProperty('--parallax-x', '0');
    el.style.setProperty('--parallax-y', '0');
  };

  return (
    <div className="w-full">
      {/* =====================================================================
          ROOM 01 · OPENING EXHIBITION STAGE — Sculptural Diptych & Museum Plinth
         ===================================================================== */}
      <section className="mx-auto max-w-[1400px] px-6 sm:px-10 lg:px-14">
        <div className="grid grid-cols-1 gap-8 py-6 lg:h-[calc(100svh-4rem)] lg:min-h-[560px] lg:max-h-[760px] lg:grid-cols-12 lg:items-stretch lg:gap-12 lg:py-6">
          {/* Left: Manifesto & Full 3-Edition Switcher (Always Above the Fold) */}
          <div className="flex min-h-0 flex-col justify-between gap-6 py-1 lg:col-span-5 lg:py-3">
            <div className="space-y-5">
              <div className="anim-rise flex flex-wrap items-center justify-between gap-3">
                <p className="font-serif-editorial text-sm italic tracking-[0.04em] text-brand-strong sm:text-base">
                  Exhibition No. 01 — Autumn Monograph
                </p>
                {/* Live Gallery Pigment Token Switcher */}
                <div
                  role="group"
                  aria-label="切换展厅艺术色系"
                  className="flex items-center gap-1.5"
                >
                  {(
                    [
                      { id: 'cyanotype', label: '普鲁士蓝', color: '#1a3459' },
                      { id: 'celadon', label: '宋瓷天青', color: '#21423b' },
                      { id: 'burgundy', label: '威尼斯酒红', color: '#521f2e' },
                    ] as const
                  ).map((swatch) => {
                    const selected = activePalette === swatch.id;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        title={`切换展厅色系：${swatch.label}`}
                        aria-label={`切换展厅色系：${swatch.label}`}
                        aria-pressed={selected}
                        onClick={() => handleSwitchPalette(swatch.id)}
                        className={`h-4 w-4 rounded-full border p-[2px] transition-transform duration-200 ${
                          selected
                            ? 'scale-110 border-brand'
                            : 'border-border hover:scale-105 hover:border-foreground/50'
                        }`}
                      >
                        <span
                          className="block h-full w-full rounded-full"
                          style={{ backgroundColor: swatch.color }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <h1 className="anim-rise anim-delay-1 space-y-1 text-foreground">
                <span className="block font-display text-[2.1rem] leading-[1.08] sm:text-[2.45rem] xl:text-[2.95rem]">
                  将转瞬光影，
                </span>
                <span className="block font-serif-editorial text-[2.25rem] font-normal leading-[1.14] text-foreground/90 sm:text-[2.65rem] xl:text-[3.2rem]">
                  凝成高定艺术画册
                </span>
              </h1>

              <p className="anim-rise anim-delay-2 max-w-md text-sm leading-[1.75] text-muted-foreground">
                每册独立构建光影结构、织物肌理与镜组透视；指派官方签约模特或你的专属肖像，按远、中、近三机位成套交付。
              </p>

              <div className="anim-rise anim-delay-3 flex flex-wrap items-center gap-x-7 gap-y-3 pt-1">
                <Button
                  size="md"
                  onClick={() =>
                    openStudioWithAssets(
                      activeHeroSeries ? { seriesId: activeHeroSeries.id } : {}
                    )
                  }
                >
                  <span>以此主题预约拍摄</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>

                <button
                  type="button"
                  onClick={() => openLookbookCatalog('all')}
                  className="group inline-flex items-center gap-2 whitespace-nowrap text-sm font-medium text-foreground underline-offset-4 transition-colors hover:text-brand-strong hover:underline"
                >
                  <span>浏览全部样册目录</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            {/* Minimalist Exhibition Index — All 3 Rows Visible Without Scrolling */}
            {heroCandidates.length > 0 && (
              <div className="anim-rise anim-delay-4 shrink-0 border-t border-border pt-4">
                <div className="mb-2 flex items-center justify-between font-mono text-[11px] tracking-[0.12em] text-muted-foreground">
                  <span>当季主推展陈 · Selected Editions</span>
                  <span className="tabular-nums">
                    {String(heroSeriesIdx + 1).padStart(2, '0')} /{' '}
                    {String(heroCandidates.length).padStart(2, '0')}
                  </span>
                </div>
                <div className="divide-y divide-border-subtle">
                  {heroCandidates.map((item, idx) => {
                    const isCurrent = idx === heroSeriesIdx;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setHeroSeriesIdx(idx);
                          setHeroPlateIdx(0);
                        }}
                        aria-pressed={isCurrent}
                        className={`group flex w-full items-baseline gap-4 py-2 text-left transition-colors duration-200 ${
                          isCurrent
                            ? 'text-foreground'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <span
                          className={`w-6 shrink-0 font-mono text-[11px] tabular-nums transition-colors ${
                            isCurrent ? 'font-semibold text-brand-strong' : 'text-muted-foreground'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span
                          className={`min-w-0 flex-1 truncate text-sm transition-transform duration-300 ${
                            isCurrent
                              ? 'translate-x-1 font-medium text-foreground'
                              : 'group-hover:translate-x-0.5'
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="hidden shrink-0 font-serif-editorial text-xs italic text-muted-foreground sm:inline">
                          {item.category}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Adaptive Chromatic Gallery Plinth — Softly Echoes Active Artwork Pigment */}
          <div
            className="flex min-h-0 flex-col p-4 transition-colors duration-700 sm:p-6 lg:col-span-7 lg:p-6 xl:p-7"
            style={{
              backgroundColor: activeHeroSeries?.visual_specification?.color_palette?.[0]
                ? `color-mix(in srgb, ${activeHeroSeries.visual_specification.color_palette[1] || activeHeroSeries.visual_specification.color_palette[0]} 12%, var(--secondary))`
                : 'var(--secondary)',
            }}
          >
            {activeHeroSeries && (
              <>
                <div className="flex min-h-0 flex-1 items-center justify-center">
                  <div
                    ref={heroStageRef}
                    onPointerMove={handleHeroPointerMove}
                    onPointerLeave={handleHeroPointerLeave}
                    className="group relative aspect-[4/5] w-full max-w-[440px] overflow-hidden bg-foreground/10 lg:h-full lg:w-auto lg:max-w-full"
                  >
                    <div className="fx-parallax-media h-full w-full">
                      <SafeImage
                        key={activeHeroPlate?.image_url || activeHeroSeries.cover_image_url}
                        src={activeHeroPlate?.image_url || activeHeroSeries.cover_image_url}
                        alt={activeHeroPlate?.title || activeHeroSeries.title}
                        fallbackTitle={activeHeroSeries.title}
                        aspectRatioClass="aspect-[4/5]"
                        className="anim-hero-image h-full w-full object-cover object-[center_18%]"
                      />
                    </div>
                    <ViewfinderCorners tone="media" insetClassName="inset-3.5" />
                  </div>
                </div>

                {/* Museum Mat Placard Below Image (Pinned Inside First Viewport) */}
                <div className="mt-4 flex shrink-0 flex-col gap-3 border-t border-border pt-3.5 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
                      <span className="shrink-0 font-medium text-brand-strong">
                        {activeHeroPlate
                          ? LOOKBOOK_SHOT_SCALE_LABELS[activeHeroPlate.shot_scale]
                          : activeHeroSeries.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">
                        {activeHeroPlate?.camera_spec ||
                          activeHeroSeries.visual_specification.camera_setup}
                      </span>
                      {activeHeroSeries.visual_specification?.color_palette?.length > 0 && (
                        <span className="hidden items-center gap-1 pl-1 sm:inline-flex" aria-hidden="true">
                          {activeHeroSeries.visual_specification.color_palette.slice(0, 4).map((hex, i) => (
                            <span
                              key={i}
                              className="h-2.5 w-2.5 border border-black/15"
                              style={{ backgroundColor: hex }}
                              title={hex}
                            />
                          ))}
                        </span>
                      )}
                    </div>
                    <p className="truncate font-serif-editorial text-base text-foreground sm:text-lg">
                      {activeHeroPlate?.title || activeHeroSeries.title}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-5">
                    {activeHeroPlates.length > 1 && (
                      <div
                        role="group"
                        aria-label="切换样册机位内页"
                        className="flex items-center gap-2.5"
                      >
                        {activeHeroPlates.slice(0, 4).map((plate, idx) => {
                          const active = idx === safePlateIdx;
                          return (
                            <button
                              key={plate.id}
                              type="button"
                              onClick={() => setHeroPlateIdx(idx)}
                              aria-pressed={active}
                              aria-label={`切换到第 ${idx + 1} 张正片：${plate.title}`}
                              className={`font-mono text-[11px] tabular-nums transition-colors ${
                                active
                                  ? 'border-b border-brand-strong pb-0.5 font-semibold text-foreground'
                                  : 'pb-0.5 text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              {String(idx + 1).padStart(2, '0')}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => openLookbookDetail(activeHeroSeries.id, 'explore')}
                      className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-foreground underline-offset-4 transition-colors hover:text-brand-strong hover:underline"
                    >
                      <span>进入画册</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* =====================================================================
          ROOM 02 · QUIET OPTICAL PILLARS — Unboxed Editorial Rhythm
         ===================================================================== */}
      <section
        aria-label="工坊影像准则"
        className="mx-auto max-w-[1400px] px-6 py-16 sm:px-10 lg:px-14 lg:py-24"
      >
        <div data-reveal="line" className="mb-12 h-px w-full bg-border" aria-hidden="true" />
        <div className="grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-14">
          {[
            {
              index: '35 · 50 · 90mm',
              title: '三机位景别叙事',
              note: '远景构建空间张力、中景雕刻情绪神态、微距定格织物与肌肤质感。',
            },
            {
              index: 'Visual DNA Decoupling',
              title: '骨相特征独立锚定',
              note: '严格隔离样册布光造型与人物原生态面容，跨主题成片保持真实辨识。',
            },
            {
              index: 'Archival Color Grading',
              title: '电影胶片色温标定',
              note: '每套样册由预研室预设主副光比与胶片色卡，拒绝同质化滤镜堆砌。',
            },
          ].map((item, idx) => (
            <div
              key={item.index}
              data-reveal="rise"
              style={{ '--reveal-delay': `${idx * 110}ms` } as React.CSSProperties}
              className="space-y-2.5"
            >
              <div className="font-mono text-[11px] tracking-[0.08em] text-brand-strong">
                {item.index}
              </div>
              <h2 className="text-base font-medium tracking-tight text-foreground">
                {item.title}
              </h2>
              <p className="text-sm leading-[1.75] text-muted-foreground">{item.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* =====================================================================
          ROOM 03 · LINEN EXHIBITION HALL — 01. Curated Lookbooks
         ===================================================================== */}
      <section className="w-full bg-secondary/50 py-24 lg:py-32">
        <div className="mx-auto max-w-[1400px] space-y-16 px-6 sm:px-10 lg:space-y-24 lg:px-14">
          <div data-reveal="rise" className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-2.5">
                <p className="font-serif-editorial text-base italic tracking-[0.04em] text-muted-foreground">
                  <span className="mr-2 font-mono text-xs not-italic font-semibold tabular-nums text-brand-strong">
                    01
                  </span>
                  Curated Lookbooks
                </p>
                <h2 className="font-serif-editorial text-3xl font-normal text-foreground sm:text-[2.5rem]">
                  精选主题样册
                </h2>
                <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">
                  点击任意画册翻阅内页正片、三机位分镜脚本与胶片色卡规范
                </p>
              </div>

              <button
                type="button"
                onClick={() => openLookbookCatalog('all')}
                className="group inline-flex shrink-0 items-center gap-2 self-start whitespace-nowrap text-sm font-medium text-foreground underline-offset-4 hover:text-brand-strong hover:underline sm:self-auto"
              >
                <span>查看全部样册</span>
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                  {String(publishedSeries.length).padStart(2, '0')}
                </span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </button>
            </div>
            <div data-reveal="line" className="h-px w-full bg-border" aria-hidden="true" />
          </div>

          {publishedSeries.length === 0 ? (
            <div className="border border-dashed border-border px-6 py-20 text-center">
              <p className="text-sm text-muted-foreground">暂无已上架样册</p>
            </div>
          ) : (
            <div className="space-y-20 lg:space-y-28">
              {/* Lead Monograph Feature Spread */}
              {leadSeries && (
                <article className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-16">
                  <button
                    type="button"
                    data-reveal="curtain"
                    onClick={() => openLookbookDetail(leadSeries.id, 'explore')}
                    aria-label={`翻阅主推样册 ${leadSeries.title}`}
                    className="group relative aspect-[4/5] w-full overflow-hidden bg-muted text-left lg:col-span-7"
                  >
                    <SafeImage
                      src={leadSeries.cover_image_url}
                      alt={leadSeries.title}
                      fallbackTitle={leadSeries.title}
                      aspectRatioClass="aspect-[4/5]"
                      className="h-full w-full object-cover anim-lens-zoom"
                    />
                    <ViewfinderCorners tone="media" insetClassName="inset-4" />
                  </button>

                  <div
                    data-reveal="rise"
                    style={{ '--reveal-delay': '120ms' } as React.CSSProperties}
                    className="flex min-w-0 flex-col justify-between gap-9 lg:col-span-5"
                  >
                    <div className="space-y-5">
                      <div className="flex items-center justify-between gap-3 font-mono text-[11px] tracking-[0.12em] text-muted-foreground">
                        <span className="text-brand-strong">Plate 01 · 当季主推样册</span>
                        <span className="tabular-nums">
                          {leadSeries.shot_plan.length} 机位 · {leadPlates.length} 页正片
                        </span>
                      </div>

                      <div className="space-y-2">
                        <p className="font-serif-editorial text-xl text-muted-foreground sm:text-2xl">
                          {leadSeries.subtitle}
                        </p>
                        <h3 className="font-display text-3xl text-foreground sm:text-[2.3rem]">
                          <button
                            type="button"
                            onClick={() => openLookbookDetail(leadSeries.id, 'explore')}
                            className="text-left underline-offset-4 decoration-1 hover:underline"
                          >
                            {leadSeries.title}
                          </button>
                        </h3>
                      </div>

                      <p className="text-sm leading-[1.85] text-muted-foreground">
                        {leadSeries.description}
                      </p>
                    </div>

                    {/* Monograph Palette & Camera Specs */}
                    <div className="space-y-4 border-t border-border pt-6 text-xs">
                      <div className="flex items-start justify-between gap-4">
                        <span className="shrink-0 text-muted-foreground">摄影门类与布光</span>
                        <span className="min-w-0 text-right font-medium text-foreground">
                          {leadSeries.category} ·{' '}
                          {leadSeries.visual_specification?.visual_style || '高定视觉'}
                        </span>
                      </div>

                      {leadSeries.visual_specification?.color_palette?.length > 0 && (
                        <div className="flex items-center justify-between gap-4">
                          <span className="shrink-0 text-muted-foreground">胶片色彩基准</span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {leadSeries.visual_specification.color_palette.slice(0, 5).map((c, i) => (
                              <span
                                key={i}
                                className="h-4 w-4 border border-border"
                                style={{ backgroundColor: c }}
                                title={c}
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-4">
                        <span className="shrink-0 text-muted-foreground">包含分镜</span>
                        <span className="min-w-0 truncate text-right font-mono text-[11px] text-foreground">
                          {leadSeries.shot_plan.map((s) => s.lens_choice).join(' / ')}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-5 pt-2">
                      <Button
                        onClick={() => openLookbookDetail(leadSeries.id, 'explore')}
                        size="md"
                      >
                        <span>翻阅完整样册</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <button
                        type="button"
                        onClick={() => openStudioWithAssets({ seriesId: leadSeries.id })}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground underline-offset-4 transition-colors hover:text-brand-strong hover:underline"
                      >
                        <span>直接以此主题预约</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              )}

              {/* Staggered Asymmetric Gallery Salon Row */}
              {salonSeries.length > 0 && (
                <div className="grid grid-cols-1 gap-x-10 gap-y-14 border-t border-border pt-16 md:grid-cols-3 lg:gap-x-12">
                  {salonSeries.map((series, idx) => (
                    <div key={series.id} className={idx === 1 ? 'md:pt-14' : ''}>
                      <LookbookCard
                        series={series}
                        revealDelayMs={idx * 120}
                        indexLabel={`Plate ${String(idx + 2).padStart(2, '0')}`}
                        onOpen={(item) => openLookbookDetail(item.id, 'explore')}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          ROOM 04 · ATELIER PHILOSOPHY — Interactive Craft Monograph
         ===================================================================== */}
      <div className="mx-auto max-w-[1400px] px-6 sm:px-10 lg:px-14">
        <RegistrationDivider label="Atelier Monograph · 三步高定工艺" />
      </div>
      <section className="mx-auto max-w-[1400px] px-6 py-20 sm:px-10 lg:px-14 lg:py-28">
        {(() => {
          const craftSteps = [
            {
              step: '01',
              en: 'Selection',
              title: '选定主题样册',
              desc: '挑选经预研室光影标定的成套样册，确定景别节奏、服装材质与胶片色调。',
              specLabel: '光影与色卡标定',
              specValue: 'Pre-Calibrated Visual DNA · 主副光比锁定',
              deliverable: '包含完整远景 / 中景 / 特写三机位分镜脚本',
            },
            {
              step: '02',
              en: 'Casting',
              title: '指定或定妆人像',
              desc: '选用官方商用模特免修出镜，或上传生活肖像完成中性灰底与骨相锚定。',
              specLabel: '主体一致性门禁',
              specValue: 'Neutral Gray Studio Baseline · 五官零漂移',
              deliverable: '支持上传原图与定妆照滑块对照查验',
            },
            {
              step: '03',
              en: 'Delivery',
              title: '三机位成套交付',
              desc: '按 35mm 远景、50mm 中景与 90mm 特写交付画册，附带光学参数证书。',
              specLabel: '交付成片标准',
              specValue: '35 · 50 · 90mm 成套高定正片',
              deliverable: '支持单张下载、ZIP 全套归档与光学校验',
            },
          ];
          const activeCraft = craftSteps[activeCraftIdx] || craftSteps[0];
          return (
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start lg:gap-16">
              <div data-reveal="rise" className="space-y-7 lg:col-span-5 lg:pr-6">
                <p className="font-serif-editorial text-sm italic tracking-[0.04em] text-muted-foreground">
                  Atelier Philosophy · 摄影哲学
                </p>
                <blockquote className="font-serif-editorial text-2xl leading-[1.48] text-foreground sm:text-[2rem]">
                  “光线塑造空间情绪，焦段定义观看距离，而骨相留存真实的人格张力。”
                </blockquote>
                <div className="space-y-2 border-t border-border pt-5 text-xs">
                  <div className="font-mono text-[11px] font-medium text-brand-strong">
                    STEP {activeCraft.step} · {activeCraft.specLabel}
                  </div>
                  <p className="font-mono text-xs text-foreground">{activeCraft.specValue}</p>
                  <p className="leading-relaxed text-muted-foreground">{activeCraft.deliverable}</p>
                </div>
              </div>

              <div
                data-reveal="rise"
                style={{ '--reveal-delay': '130ms' } as React.CSSProperties}
                className="divide-y divide-border border-y border-border lg:col-span-7"
              >
                {craftSteps.map((item, idx) => {
                  const isCurrent = idx === activeCraftIdx;
                  return (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => setActiveCraftIdx(idx)}
                      aria-pressed={isCurrent}
                      className={`group flex w-full flex-col gap-2 py-6 text-left transition-colors sm:flex-row sm:items-baseline sm:gap-8 ${
                        isCurrent ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <div className="flex shrink-0 items-baseline gap-3 sm:w-44">
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${
                            isCurrent ? 'text-brand-strong' : 'text-muted-foreground'
                          }`}
                        >
                          {item.step}
                        </span>
                        <span className="font-serif-editorial text-base italic text-muted-foreground">
                          {item.en}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <h3 className="text-base font-medium tracking-tight text-foreground">
                          {item.title}
                        </h3>
                        <p className="text-xs leading-[1.7] text-muted-foreground">{item.desc}</p>
                      </div>
                      <span
                        className={`hidden shrink-0 font-mono text-[11px] sm:inline ${
                          isCurrent
                            ? 'text-brand-strong'
                            : 'text-transparent transition-colors group-hover:text-muted-foreground'
                        }`}
                      >
                        {isCurrent ? '当前工序' : '查看规格'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}
      </section>

      {/* =====================================================================
          ROOM 05 · THE CAST PORTRAIT SALON — 02. Portrait Gallery Wall
         ===================================================================== */}
      <section className="w-full bg-secondary/45 py-24 lg:py-32">
        <div className="mx-auto max-w-[1400px] space-y-14 px-6 sm:px-10 lg:px-14">
          <div data-reveal="rise" className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-2.5">
                <p className="font-serif-editorial text-base italic tracking-[0.04em] text-muted-foreground">
                  <span className="mr-2 font-mono text-xs not-italic font-semibold tabular-nums text-brand-strong">
                    02
                  </span>
                  The Cast
                </p>
                <h2 className="font-serif-editorial text-3xl font-normal text-foreground sm:text-[2.5rem]">
                  出镜人像与签约模特
                </h2>
                <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">
                  稳定骨相与神韵锚点，可直接指派跨样册出镜或品牌商用授权
                </p>
              </div>

              <button
                type="button"
                onClick={() => setCurrentView('characters')}
                className="group inline-flex shrink-0 items-center gap-2 self-start whitespace-nowrap text-sm font-medium text-foreground underline-offset-4 hover:text-brand-strong hover:underline sm:self-auto"
              >
                <span>进入角色资产库</span>
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                  {String(publishedCharacters.length).padStart(2, '0')}
                </span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </button>
            </div>
            <div data-reveal="line" className="h-px w-full bg-border" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-1 gap-x-9 gap-y-16 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-12 lg:gap-y-20">
            {displayedCharacters.map((char, idx) => (
              <article
                key={char.id}
                data-reveal="curtain"
                style={{ '--reveal-delay': `${(idx % 3) * 110}ms` } as React.CSSProperties}
                className={`group flex flex-col ${idx % 3 === 1 ? 'lg:pt-10' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => setActiveCharacter(char)}
                  className="relative aspect-[4/5] w-full overflow-hidden bg-muted text-left"
                  aria-label={`查看角色 ${char.name} 档案`}
                >
                  <SafeImage
                    src={char.cover_image_url}
                    alt={char.name}
                    fallbackTitle={char.name}
                    aspectRatioClass="aspect-[4/5]"
                    loading="lazy"
                    className="h-full w-full object-cover object-top anim-lens-zoom"
                  />
                </button>

                <div className="mt-4 space-y-2 border-t border-border-subtle pt-3.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="truncate font-mono text-[11px]">
                      Fig. {String(idx + 1).padStart(2, '0')} ·{' '}
                      {char.is_platform ? '官方模特' : '创作者档案'}
                      {char.is_commercial_licensed ? ' · 可商用' : ''}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                      {char.commercial_scenarios?.[0] || '高定画册'}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="min-w-0 truncate">
                      <button
                        type="button"
                        onClick={() => setActiveCharacter(char)}
                        className="max-w-full truncate text-left text-base font-medium tracking-tight text-foreground underline-offset-4 hover:underline"
                      >
                        {char.name}
                      </button>
                    </h3>
                    <button
                      type="button"
                      onClick={() => openStudioWithAssets({ characterId: char.id })}
                      className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-xs font-medium text-foreground transition-colors hover:text-brand-strong"
                    >
                      <span>用 TA 拍摄</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <p className="line-clamp-1 font-serif-editorial text-sm text-muted-foreground">
                    {char.character_profile.archetype}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Character Profile Lightbox */}
      {activeCharacter && (
        <LightboxModal
          isOpen={Boolean(activeCharacter)}
          onClose={() => setActiveCharacter(null)}
          title={activeCharacter.name}
          subtitle={activeCharacter.character_profile.archetype}
          imageUrl={activeCharacter.cover_image_url}
          beforeImageUrl={activeCharacter.raw_upload_url}
          category="虚拟角色资产"
          description={activeCharacter.description}
          tags={activeCharacter.tags}
          promptSnippet={activeCharacter.character_profile.signatureGaze}
          onUseInStudio={() => openStudioWithAssets({ characterId: activeCharacter.id })}
          metaLine={
            activeCharacter.is_commercial_licensed ? '官方商用授权模特' : '个人定制人像档案'
          }
        />
      )}
    </div>
  );
};
