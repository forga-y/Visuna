import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PhotoshootSeries, resolveSeriesPlates } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { LightboxModal } from '../common/LightboxModal';
import {
  Camera,
  Film,
  Layers,
  ArrowUpRight,
  Eye,
  SlidersHorizontal,
} from 'lucide-react';

export const SeriesView: React.FC = () => {
  const { photoshootSeries, openStudioWithAssets } = useApp();
  const [selectedSeries, setSelectedSeries] = useState<PhotoshootSeries | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const publishedSeries = photoshootSeries.filter((s) => s.publication_status === 'published');

  const filtered = publishedSeries.filter((s) => {
    if (categoryFilter === 'all') return true;
    return s.category.includes(categoryFilter);
  });

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-10 space-y-12">
      
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-border pb-8">
        <div className="space-y-2">
          <div className="text-xs font-mono uppercase tracking-widest text-brand-strong">
            CURATED PHOTOSHOOT EDITORIALS
          </div>
          <h1 className="text-3xl md:text-4xl font-editorial font-bold text-foreground tracking-tight">
            影集摄影专栏
          </h1>
          <p className="text-sm text-muted-foreground font-sans-ui max-w-2xl leading-relaxed">
            由 Visuna 策展室与摄影总监深度打磨的专业系列。每一套专栏均包含完整的多机位分镜脚本、光学布光规范、色彩调色构成与可替换环境变量。
          </p>
        </div>

        {/* Filter categories */}
        <div className="flex items-center gap-1 p-1 bg-card rounded-[2px] border border-border shadow-[var(--shadow-soft)]">
          {['all', '概念时尚', '高定时装', '纪实街拍'].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-[2px] transition-colors whitespace-nowrap ${ categoryFilter === cat ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground hover:text-foreground' }`}
            >
              {cat === 'all' ? '全部专栏' : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Series List (Rich Editorial Multi-column Cards) */}
      <div className="space-y-16">
        {filtered.map((series) => (
          <article
            key={series.id}
            className="border border-border bg-card rounded-[2px] overflow-hidden hover:border-foreground/40 transition-colors shadow-[var(--shadow-card)]"
          >
            {/* Split Top: Visual Feature + Technical Specifications */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
              
              {/* Media Column (5 cols) */}
              <div
                onClick={() => setSelectedSeries(series)}
                className="lg:col-span-5 relative aspect-[3/4] lg:aspect-auto overflow-hidden bg-background cursor-pointer group"
              >
                <SafeImage
                  src={series.cover_image_url}
                  alt={series.title}
                  fallbackTitle={series.title}
                  aspectRatioClass="aspect-[3/4]"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                />
                <div className="absolute inset-0 fx-scrim-editorial" aria-hidden="true" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs text-on-media-muted">
                  <span className="font-mono font-semibold text-on-media">{series.category}</span>
                  <span className="flex items-center gap-1 text-on-media-muted group-hover:text-on-media">
                    <Eye className="w-3.5 h-3.5" />
                    查看大图与布光
                  </span>
                </div>
              </div>

              {/* Specification Details (7 cols) */}
              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  
                  {/* Category & Title */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono">
                      <span>策展出品: {series.author_name}</span>
                      <span aria-hidden="true">·</span>
                      <span>更新于 {series.updated_at.slice(0, 10)}</span>
                    </div>
                    <h2
                      onClick={() => setSelectedSeries(series)}
                      className="text-2xl sm:text-3xl font-editorial font-bold text-foreground hover:text-brand-strong transition-colors cursor-pointer"
                    >
                      {series.title}
                    </h2>
                    <p className="text-xs font-mono text-muted-foreground">{series.subtitle}</p>
                  </div>

                  {/* Description */}
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed font-sans-ui">
                    {series.description}
                  </p>

                  {/* Optical & Atmosphere Specs Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-border text-xs text-muted-foreground">
                    <div className="space-y-1">
                      <span className="text-muted-foreground block font-mono text-xs">光学机位</span>
                      <p className="text-foreground leading-snug">{series.visual_specification.camera_setup}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-muted-foreground block font-mono text-xs">布光方案</span>
                      <p className="text-foreground leading-snug">{series.visual_specification.lighting_design}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-muted-foreground block font-mono text-xs">服饰造型</span>
                      <p className="text-foreground leading-snug">{series.visual_specification.wardrobe_direction}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-muted-foreground block font-mono text-xs">色彩构成</span>
                      <div className="flex items-center gap-1.5 pt-0.5">
                        {series.visual_specification.color_palette.map((c, i) => (
                          <div
                            key={i}
                            className="w-4 h-4 rounded-[2px] border border-border"
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Replaceable Variables Preview */}
                  {series.replaceable_variables.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-border">
                      <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                        <SlidersHorizontal className="w-3 h-3 text-brand-strong" />
                        <span>可替换自由变量 (Replaceable Variables)</span>
                      </span>
                      <div className="flex flex-wrap gap-2 text-xs">
                        {series.replaceable_variables.map((v) => (
                          <div
                            key={v.key}
                            className="bg-muted border border-border rounded-[2px] px-2.5 py-1 text-muted-foreground flex items-center gap-1.5"
                          >
                            <span className="text-muted-foreground">{v.label}:</span>
                            <span className="text-foreground font-medium">{v.default_value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                </div>

                {/* Bottom CTA & Shot Plan Quick Glance */}
                <div className="pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono">
                    <Film className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>分镜库包含 {series.shot_plan.length} 个镜头机位</span>
                  </div>

                  <button
                    onClick={() => openStudioWithAssets({ seriesId: series.id })}
                    className="px-5 py-2.5 text-xs font-medium text-primary-foreground bg-primary hover:bg-primary-hover rounded-[2px] transition-colors flex items-center justify-center gap-2 font-sans-ui"
                  >
                    <Camera className="w-4 h-4" />
                    <span>以此专栏定制拍摄</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

            </div>

            {/* Shot Plan Drawer Row (Multi-Shot Plan Breakdown) */}
            <div className="border-t border-border bg-muted p-6">
              <h4 className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5 font-semibold">
                <Layers className="w-3.5 h-3.5 text-brand-strong" />
                <span>分镜规划方案 (SERIES SHOT PLAN)</span>
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {series.shot_plan.map((shot) => (
                  <div
                    key={shot.id}
                    className="bg-card border border-border rounded-[2px] p-3.5 space-y-1.5 text-xs shadow-[var(--shadow-card)]"
                  >
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span className="font-mono text-brand-strong font-medium">Shot #{shot.shot_number}</span>
                      <span className="text-muted-foreground">{shot.lens_choice}</span>
                    </div>
                    <div className="font-editorial font-bold text-foreground text-sm">{shot.name}</div>
                    <p className="text-muted-foreground line-clamp-2 leading-relaxed">{shot.framing}</p>
                    <p className="text-xs text-muted-foreground pt-1">
                      焦点核心: {shot.focus_keypoint}
                    </p>
                  </div>
                ))}
              </div>
            </div>

          </article>
        ))}
      </div>

      {/* Lightbox Inspector */}
      {selectedSeries && (
        <LightboxModal
          isOpen={Boolean(selectedSeries)}
          onClose={() => setSelectedSeries(null)}
          title={selectedSeries.title}
          subtitle={selectedSeries.subtitle}
          imageUrl={selectedSeries.cover_image_url}
          plates={resolveSeriesPlates(selectedSeries)}
          category={selectedSeries.category}
          description={selectedSeries.description}
          tags={selectedSeries.character_compatibility}
          opticalDetails={{
            camera: selectedSeries.visual_specification.camera_setup,
            lighting: selectedSeries.visual_specification.lighting_design,
            location: selectedSeries.visual_specification.location,
            colorPalette: selectedSeries.visual_specification.color_palette,
          }}
          promptSnippet={selectedSeries.visual_specification.visual_style}
          onUseInStudio={() => openStudioWithAssets({ seriesId: selectedSeries.id })}
          metaLine={`出品: ${selectedSeries.author_name} · ${selectedSeries.shot_plan.length} 个镜头机位`}
        />
      )}

    </div>
  );
};
