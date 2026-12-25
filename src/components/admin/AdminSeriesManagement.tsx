import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  PhotoshootSeries,
  resolveSeriesPlates,
} from '../../types';
import { resolveImageAssetUrl } from '../../data';
import { SafeImage } from '../common/SafeImage';
import { ViewfinderCorners } from '../common/ViewfinderCorners';
import { AdminPageHeader } from './AdminPageHeader';
import { AdminSeriesDetailWorkbench } from './series/AdminSeriesDetailWorkbench';
import { SegmentedControl } from '../ui';
import {
  Compass,
  CheckCircle2,
  Search,
  Camera,
  Archive,
  ChevronRight,
} from 'lucide-react';

export const AdminSeriesManagement: React.FC = () => {
  const {
    photoshootSeries,
    publishSeries,
    unpublishSeries,
    photoshootDeliveries,
    imageAssets,
    setCurrentView,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<
    'all' | 'published' | 'draft'
  >('all');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');
  const [selectedSeriesId, setSelectedSeriesId] = useState<string | null>(null);

  // Resolve active series dynamically from state so live edits reflect immediately
  const activeDetailSeries = selectedSeriesId
    ? photoshootSeries.find((s) => s.id === selectedSeriesId) || null
    : null;

  // If an admin clicked a series card, render the In-Admin Lookbook Detail & Contact Sheet Workbench
  if (activeDetailSeries) {
    return (
      <AdminSeriesDetailWorkbench
        series={activeDetailSeries}
        onBack={() => setSelectedSeriesId(null)}
      />
    );
  }

  // Stats computation
  const totalCount = photoshootSeries.length;
  const publishedCount = photoshootSeries.filter(
    (s) => s.publication_status === 'published'
  ).length;
  const draftCount = totalCount - publishedCount;
  const totalPlatesCount = photoshootSeries.reduce(
    (sum, s) => sum + resolveSeriesPlates(s).length,
    0
  );
  const totalOrdersCount = photoshootDeliveries.length;

  const categories = [
    'all',
    ...Array.from(new Set(photoshootSeries.map((s) => s.category))),
  ];

  // Filtering logic
  const filteredSeries = photoshootSeries.filter((series) => {
    const isPublished = series.publication_status === 'published';
    if (selectedStatusFilter === 'published' && !isPublished) return false;
    if (selectedStatusFilter === 'draft' && isPublished) return false;

    if (
      selectedCategoryFilter !== 'all' &&
      series.category !== selectedCategoryFilter
    ) {
      return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = series.title.toLowerCase().includes(q);
      const matchSubtitle = (series.subtitle || '').toLowerCase().includes(q);
      const matchCat = series.category.toLowerCase().includes(q);
      const matchLighting = (
        series.visual_specification?.lighting_design || ''
      )
        .toLowerCase()
        .includes(q);
      return matchTitle || matchSubtitle || matchCat || matchLighting;
    }

    return true;
  });

  const handleTogglePublish = (e: React.MouseEvent, series: PhotoshootSeries) => {
    e.stopPropagation();
    if (series.publication_status === 'published') {
      unpublishSeries(series.id);
    } else {
      publishSeries(series.id);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200 min-w-0">
      <AdminPageHeader
        kicker="02 · 样册档案"
        title="样册管理"
        description="维护样册封面、套系正片与上下架状态；点击样册进入编排台。"
        helpSpec={{
          title: '样册管理 · 专业写真套系结构规范',
          boundary:
            '每套商业样册（Lookbook）并非单张封面图，而是由「1 张封面主视觉 + 多张分镜内页正片 + 拍摄机位脚本」构成的完整摄影产品。',
          workflows: [
            {
              label: '正片编排 (Contact Sheet)',
              detail:
                '点击任意样册进入后台编排台，按全景造像、中景半身、情绪特写与氛围抓拍维护内页正片、调整页序或一键更换封面。',
            },
            {
              label: '上下架管控',
              detail:
                '标记为「在售中」的样册连同其全部内页正片实时同步至客户展厅；下架后转为内部草稿，不影响历史工单。',
            },
            {
              label: '主题预研联动',
              detail:
                '在「主题预研」完成试拍验证的样片可直接封装为新样册，或在正片编排台内随时导入资产池。',
            },
          ],
          flowChain: '主题预研试拍 → 样册正片内页编排 → 展厅上架售卖',
        }}
        actions={
          <button
            type="button"
            onClick={() => setCurrentView('admin-rd-lab')}
            className="px-3.5 py-2 bg-primary text-primary-foreground hover:bg-primary-hover rounded-[2px] text-xs font-medium anim-press flex items-center gap-1.5 whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>前往主题预研</span>
          </button>
        }
      />

      {/* 2. Compact Metric Strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[2px] border border-border bg-border sm:grid-cols-4">
        {[
          {
            label: '主题样册总数',
            value: totalCount,
            note: `在售 ${publishedCount} · 草稿 ${draftCount}`,
            accent: false,
          },
          {
            label: '展厅在售 / 草稿',
            value: `${publishedCount} / ${draftCount}`,
            note: '在售实时同步客户展厅',
            accent: true,
          },
          {
            label: '入册正片内页',
            value: totalPlatesCount,
            note: '封面 + 套系内页',
            accent: false,
          },
          {
            label: '关联客片工单',
            value: totalOrdersCount,
            note: '历史履约订单',
            accent: false,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className={`min-w-0 space-y-1.5 bg-card p-4 ${
              stat.accent ? 'border-t-2 border-t-brand' : 'border-t-2 border-t-transparent'
            }`}
          >
            <span className="block truncate font-mono text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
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

      {/* 3. Toolbar & Filters */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="min-w-0 max-w-full">
          <SegmentedControl
            ariaLabel="按上架状态筛选样册"
            value={selectedStatusFilter}
            onChange={setSelectedStatusFilter}
            options={[
              { id: 'all', label: `全部样册 (${totalCount})` },
              { id: 'published', label: `展厅在售 (${publishedCount})` },
              { id: 'draft', label: `内部草稿 (${draftCount})` },
            ]}
          />
        </div>

        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center lg:w-auto">
          <select
            value={selectedCategoryFilter}
            onChange={(e) => setSelectedCategoryFilter(e.target.value)}
            aria-label="按分类筛选样册"
            className="h-9 w-full rounded-[2px] border border-border bg-card px-3 text-xs text-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 sm:w-36"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'all' ? '全部分类' : c}
              </option>
            ))}
          </select>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="text"
              placeholder="搜索样册标题、焦段、布光..."
              aria-label="搜索样册"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 w-full rounded-[2px] border border-border bg-card pl-9 pr-4 text-xs text-foreground transition-colors placeholder:text-muted-foreground hover:border-foreground/35 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
            />
          </div>
        </div>
      </div>

      {/* 4. Compact Admin Catalog Grid */}
      {filteredSeries.length === 0 ? (
        <div className="space-y-3 rounded-[2px] border border-dashed border-border bg-card px-6 py-16 text-center">
          <Camera className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
          <h3 className="font-display text-xl text-foreground">未找到符合条件的写真样册</h3>
          <p className="text-xs text-muted-foreground">
            可调整筛选条件，或前往「主题预研」试拍并封装新样册。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4 xl:gap-5">
          {filteredSeries.map((series) => {
            const isPublished = series.publication_status === 'published';
            const coverUrl = resolveImageAssetUrl(
              imageAssets,
              series.cover_asset_id,
              series.cover_image_url
            );
            const plates = resolveSeriesPlates(series);
            const relatedOrders = photoshootDeliveries.filter(
              (d) => d.series_id === series.id
            );

            return (
              <article
                key={series.id}
                onClick={() => setSelectedSeriesId(series.id)}
                className="fx-card-interactive group flex cursor-pointer flex-col overflow-hidden rounded-[2px] border border-border bg-card"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                  <div className="opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <ViewfinderCorners tone="media" insetClassName="inset-2.5" />
                  </div>
                  <SafeImage
                    src={coverUrl}
                    alt={series.title}
                    fallbackTitle={series.title}
                    aspectRatioClass="aspect-[4/3]"
                    loading="lazy"
                    className="h-full w-full object-cover anim-lens-zoom"
                  />
                </div>

                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
                    <span className="truncate uppercase tracking-[0.06em] text-muted-foreground">
                      {series.category}
                    </span>
                    <span
                      className={`shrink-0 font-medium ${
                        isPublished ? 'text-success' : 'text-muted-foreground'
                      }`}
                    >
                      {isPublished ? '在售中' : '草稿'}
                    </span>
                  </div>

                  <h3 className="line-clamp-2 font-editorial text-[19px] leading-[1.24] text-foreground">
                    {series.title}
                  </h3>
                  <p className="line-clamp-1 font-mono text-[11px] text-muted-foreground">
                    {series.subtitle}
                  </p>

                  {series.visual_specification?.color_palette?.length > 0 && (
                    <div className="flex items-center gap-1 pt-0.5" aria-label="样册标准色盘">
                      {series.visual_specification.color_palette.slice(0, 4).map((hex, i) => (
                        <span
                          key={`${series.id}_sw_${i}`}
                          className="h-2 w-5 border border-black/10"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                  )}

                  <div className="mt-auto pt-1.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                    {plates.length} 张正片 · {series.shot_plan.length} 机位 · {relatedOrders.length} 工单
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border px-3.5 py-3">
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground group-hover:underline">
                    <span>编排正片</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>

                  <button
                    type="button"
                    onClick={(e) => handleTogglePublish(e, series)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-[2px] px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                      isPublished
                        ? 'border border-border bg-secondary text-muted-foreground hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive'
                        : 'bg-success text-success-foreground hover:bg-success/90'
                    }`}
                  >
                    {isPublished ? (
                      <>
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>下架</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>上架展厅</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminSeriesManagement;
