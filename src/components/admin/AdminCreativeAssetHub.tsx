import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { SafeImage } from '../common/SafeImage';
import { LightboxModal } from '../common/LightboxModal';
import { ViewfinderCorners } from '../common/ViewfinderCorners';
import { AdminPageHeader } from './AdminPageHeader';
import { SegmentedControl } from '../ui';
import {
  Camera,
  User,
  Image as ImageIcon,
  ArrowRight,
  Search,
} from 'lucide-react';

export const AdminCreativeAssetHub: React.FC = () => {
  const {
    characters,
    photoshootSeries,
    imageAssets,
    photoshootDeliveries,
    setCurrentView,
  } = useApp();

  const [activeAssetType, setActiveAssetType] = useState<'characters' | 'series' | 'images'>('characters');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const officialModels = characters.filter((c) => c.is_platform);
  const clientCustomPersonas = characters.filter((c) => !c.is_platform);
  const deliveredCount = photoshootDeliveries.filter((o) => o.status === 'delivered').length;

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredCharacters = useMemo(() => {
    if (!normalizedQuery) return characters;
    return characters.filter(
      (c) =>
        c.name.toLowerCase().includes(normalizedQuery) ||
        c.character_profile.archetype.toLowerCase().includes(normalizedQuery) ||
        (c.owner_name || '').toLowerCase().includes(normalizedQuery)
    );
  }, [characters, normalizedQuery]);

  const filteredSeries = useMemo(() => {
    if (!normalizedQuery) return photoshootSeries;
    return photoshootSeries.filter(
      (s) =>
        s.title.toLowerCase().includes(normalizedQuery) ||
        s.subtitle.toLowerCase().includes(normalizedQuery) ||
        s.category.toLowerCase().includes(normalizedQuery)
    );
  }, [photoshootSeries, normalizedQuery]);

  const filteredImages = useMemo(() => {
    if (!normalizedQuery) return imageAssets;
    return imageAssets.filter(
      (img) =>
        img.title.toLowerCase().includes(normalizedQuery) ||
        (img.reverse_analysis?.lightingType || '').toLowerCase().includes(normalizedQuery)
    );
  }, [imageAssets, normalizedQuery]);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        kicker="07 · 核心资产"
        title="核心资产"
        description="沉淀可复用的官方模特、客户定妆人像与参考底片，供跨项目只读查阅。"
        helpSpec={{
          title: '核心资产 · 作业规范',
          boundary: '按资产维度集中归档工坊底层素材；样册上下架等商业操作请前往「样册管理」执行。',
          workflows: [
            {
              label: '角色资产',
              detail: '汇总官方签约虚拟模特与经工单定妆校准后的客户专属骨相档案。',
            },
            {
              label: '样册快照',
              detail: '从资产复用视角查阅各样册的光学基因与关联血缘，仅作档案检视。',
            },
            {
              label: '灵感底片',
              detail: '保存预研阶段采集的原始参考大片，随时供「主题预研」调取反推。',
            },
          ],
          flowChain: '工单定妆 / 预研沉淀 → 核心资产归档 → 跨项目复用',
        }}
        actions={
          <SegmentedControl
            ariaLabel="切换资产维度"
            value={activeAssetType}
            onChange={setActiveAssetType}
            options={[
              { id: 'characters', label: `角色 (${characters.length})`, icon: User },
              { id: 'series', label: `样册快照 (${photoshootSeries.length})`, icon: Camera },
              { id: 'images', label: `灵感底片 (${imageAssets.length})`, icon: ImageIcon },
            ]}
          />
        }
      />

      {/* Compact Metric Strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[2px] border border-border bg-border md:grid-cols-4">
        {[
          {
            label: '出镜角色总数',
            value: characters.length,
            note: `${officialModels.length} 官方模特 · ${clientCustomPersonas.length} 客户定制`,
          },
          {
            label: '样册快照',
            value: photoshootSeries.length,
            note: '已归档摄影集模板',
          },
          {
            label: '灵感与参考底片',
            value: imageAssets.length,
            note: '支持预研视觉反推',
          },
          {
            label: '交付成片订单',
            value: photoshootDeliveries.length,
            note: `${deliveredCount} 笔已签发证书`,
          },
        ].map((stat, idx) => (
          <div
            key={stat.label}
            className={`min-w-0 space-y-1.5 bg-card p-4 ${
              idx === 0 ? 'border-t-2 border-t-brand' : ''
            }`}
          >
            <span className="block truncate font-mono text-[11px] tracking-[0.04em] text-muted-foreground">
              {stat.label}
            </span>
            <span className="block font-mono text-2xl font-semibold leading-none tabular-nums text-foreground">
              {stat.value}
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">
              {stat.note}
            </span>
          </div>
        ))}
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 border-b border-border pb-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          {activeAssetType === 'characters' &&
            '官方虚拟模特免修直拍 · 客户定制角色随单精修入库（只读归档）'}
          {activeAssetType === 'series' &&
            '样册快照仅作规格归档查阅；上下架与正片编排请前往样册管理。'}
          {activeAssetType === 'images' &&
            '预研室灵感与摄影参考底片 · 点击画面可放大检视细节'}
        </p>

        <div className="flex items-center gap-3">
          {activeAssetType === 'series' && (
            <button
              type="button"
              onClick={() => setCurrentView('admin-series')}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-foreground underline-offset-4 hover:underline"
            >
              <span>前往样册管理</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          <div className="relative w-full sm:w-56">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="筛选名称、分类或布光..."
              aria-label="筛选核心资产"
              className="h-9 w-full rounded-[2px] border border-border bg-card pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground hover:border-foreground/35 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
            />
          </div>
        </div>
      </div>

      {/* Asset Type 1: Characters */}
      {activeAssetType === 'characters' && (
        <div className="anim-console-enter">
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 md:grid-cols-3 xl:grid-cols-4 xl:gap-x-5">
            {filteredCharacters.map((char) => (
              <article key={char.id} className="group flex flex-col">
                <div className="relative aspect-[3/4] overflow-hidden rounded-[2px] border border-border bg-muted">
                  <SafeImage
                    src={char.cover_image_url}
                    alt={char.name}
                    fallbackTitle={char.name}
                    aspectRatioClass="aspect-[3/4]"
                    loading="lazy"
                    className="h-full w-full object-cover anim-lens-zoom"
                  />
                  <div className="opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <ViewfinderCorners tone="media" insetClassName="inset-2.5" />
                  </div>
                </div>
                <div className="pt-3">
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
                    <span className="truncate">{char.character_profile.archetype}</span>
                    <span
                      className={`shrink-0 font-medium ${
                        char.refinement_stage === 'approved_ready'
                          ? 'text-success'
                          : 'text-warning'
                      }`}
                    >
                      {char.refinement_stage === 'approved_ready' ? '定妆完成' : '待精修'}
                    </span>
                  </div>
                  <h3 className="mt-1 truncate font-editorial text-[18px] leading-snug text-foreground">
                    {char.name}
                  </h3>
                  <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
                    <span className="truncate">
                      {char.is_platform ? '官方商用' : '客户定制'} · {char.owner_name || '官方资产'}
                    </span>
                    <span className="shrink-0">可复用</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Asset Type 2: Series snapshots */}
      {activeAssetType === 'series' && (
        <div className="anim-console-enter">
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 md:grid-cols-3 xl:grid-cols-4 xl:gap-x-5">
            {filteredSeries.map((series, idx) => (
              <article
                key={`${series.id}_${idx}`}
                className="group flex flex-col overflow-hidden rounded-[2px] border border-border bg-card"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                  <SafeImage
                    src={series.cover_image_url}
                    alt={series.title}
                    fallbackTitle={series.title}
                    aspectRatioClass="aspect-[4/3]"
                    loading="lazy"
                    className="h-full w-full object-cover anim-lens-zoom"
                  />
                  <div className="opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <ViewfinderCorners tone="media" insetClassName="inset-2.5" />
                  </div>
                </div>
                <div className="space-y-1 p-3.5">
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
                    <span className="truncate">{series.category}</span>
                    <span
                      className={`shrink-0 ${
                        series.publication_status === 'published'
                          ? 'text-success'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {series.publication_status === 'published' ? '已上架' : '草稿'}
                    </span>
                  </div>
                  <h3 className="truncate font-editorial text-[18px] leading-snug text-foreground">
                    {series.title}
                  </h3>
                  <p className="line-clamp-1 font-mono text-[11px] text-muted-foreground">
                    {series.subtitle}
                  </p>
                  <div className="pt-1 font-mono text-[11px] tabular-nums text-muted-foreground">
                    {series.shot_plan.length} 机位配置
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Asset Type 3: Reference images */}
      {activeAssetType === 'images' && (
        <div className="anim-console-enter">
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 md:grid-cols-4 xl:gap-x-5">
            {filteredImages.map((img) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setSelectedImage(img.storage_url)}
                aria-label={`放大检视 ${img.title}`}
                className="group flex flex-col text-left"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[2px] border border-border bg-muted">
                  <SafeImage
                    src={img.storage_url}
                    alt={img.title}
                    fallbackTitle={img.title}
                    aspectRatioClass="aspect-[3/4]"
                    loading="lazy"
                    className="h-full w-full object-cover anim-lens-zoom"
                  />
                  <div className="opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <ViewfinderCorners tone="media" insetClassName="inset-2.5" />
                  </div>
                </div>
                <div className="pt-2.5 space-y-0.5">
                  <span className="block truncate font-editorial text-[17px] leading-snug text-foreground group-hover:underline">
                    {img.title}
                  </span>
                  {img.reverse_analysis?.lightingType && (
                    <span className="block truncate font-mono text-[11px] text-muted-foreground">
                      {img.reverse_analysis.lightingType}
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {selectedImage && (
        <LightboxModal
          isOpen={!!selectedImage}
          onClose={() => setSelectedImage(null)}
          imageUrl={selectedImage}
          title="灵感参考底片"
        />
      )}
    </div>
  );
};
