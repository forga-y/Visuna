import React, { useMemo, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { PhotoshootSeries, resolveSeriesPlates } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { Search, X, Check, Eye } from 'lucide-react';

interface LookbookPickerModalProps {
  isOpen: boolean;
  isSubModalOpen?: boolean;
  onClose: () => void;
  seriesList: PhotoshootSeries[];
  selectedSeriesId: string;
  onSelectSeries: (seriesId: string) => void;
  onPreviewSeriesPlates: (series: PhotoshootSeries, plateIndex?: number) => void;
}

export const LookbookPickerModal: React.FC<LookbookPickerModalProps> = ({
  isOpen,
  isSubModalOpen = false,
  onClose,
  seriesList,
  selectedSeriesId,
  onSelectSeries,
  onPreviewSeriesPlates,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Lock body scroll safely (restores previous overflow if nested Lightbox opens on top)
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Escape key closes picker only if top-level Lightbox is not currently open
  useEffect(() => {
    if (!isOpen || isSubModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubModalOpen, onClose]);

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(seriesList.map((s) => s.category.trim()).filter(Boolean))
    );
    return [{ id: 'all', label: '全部样册' }, ...unique.map((c) => ({ id: c, label: c }))];
  }, [seriesList]);

  const filteredSeries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return seriesList.filter((s) => {
      const matchesCat = selectedCategory === 'all' || s.category === selectedCategory;
      const matchesQuery =
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.subtitle.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.visual_specification?.location?.toLowerCase().includes(q) ||
        s.visual_specification?.lighting_design?.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [seriesList, selectedCategory, searchQuery]);

  const currentSelectedSeries = useMemo(
    () => seriesList.find((s) => s.id === selectedSeriesId) || null,
    [seriesList, selectedSeriesId]
  );

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="glass-backdrop anim-backdrop-in fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lookbook-picker-title"
    >
      <div
        className="surface-modal anim-modal-in flex max-h-[min(86vh,800px)] w-full max-w-5xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-6 py-4 sm:py-5">
          <div className="space-y-1">
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
              Lookbook Catalog
            </div>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2
                id="lookbook-picker-title"
                className="font-display text-xl text-foreground sm:text-2xl"
              >
                更换拍摄主题样册
              </h2>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                当前显示 {filteredSeries.length} / {seriesList.length} 套在售方案
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            aria-label="关闭样册选择器"
            title="关闭 (Esc)"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="flex shrink-0 flex-col justify-between gap-3 border-b border-border bg-secondary/40 px-6 py-3.5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-1 overflow-x-auto rounded-[2px] border border-border bg-background p-1 scrollbar-none">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`whitespace-nowrap rounded-[2px] px-3.5 py-1.5 text-xs font-medium transition-colors anim-press ${
                  selectedCategory === cat.id
                    ? 'bg-primary font-semibold text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="relative w-full shrink-0 sm:w-64">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索主题、场景、布光风格..."
              className="w-full rounded-[2px] border border-border bg-input py-2 pl-9 pr-8 text-xs text-foreground transition-colors placeholder:text-muted-foreground hover:border-foreground/35 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="清空搜索"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Catalog Grid */}
        <div className="flex-1 overflow-y-auto overscroll-contain bg-background p-5 sm:p-6">
          {filteredSeries.length === 0 ? (
            <div className="space-y-3 py-16 text-center">
              <p className="text-sm font-medium text-foreground">未匹配到符合条件的主题样册</p>
              <p className="text-xs text-muted-foreground">
                请尝试切换分类或清空搜索关键词后重新检索
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSearchQuery('');
                }}
                className="whitespace-nowrap rounded-[2px] border border-border bg-secondary px-4 py-2 text-xs font-medium text-foreground transition-colors hover:bg-secondary-hover anim-press"
              >
                重置筛选条件
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5">
              {filteredSeries.map((series) => {
                const isSelected = series.id === selectedSeriesId;
                const plates = resolveSeriesPlates(series);
                const shotCount = series.shot_plan?.length || 3;

                return (
                  <article key={series.id} className="group flex flex-col">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSeries(series.id);
                        onClose();
                      }}
                      aria-pressed={isSelected}
                      className="block w-full text-left"
                    >
                      <div
                        className={`relative aspect-[3/4] overflow-hidden bg-muted transition-all ${
                          isSelected ? 'ring-2 ring-foreground ring-offset-2 ring-offset-background' : ''
                        }`}
                      >
                        <SafeImage
                          src={series.cover_image_url}
                          alt={series.title}
                          fallbackTitle={series.title}
                          aspectRatioClass="aspect-[3/4]"
                          loading="lazy"
                          className="h-full w-full object-cover object-top anim-lens-zoom"
                        />
                      </div>

                      <div className="mt-3 border-t border-border pt-2.5">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                          <span className="truncate">{series.category}</span>
                          {isSelected ? (
                            <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand-strong">
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>已选</span>
                            </span>
                          ) : (
                            <span className="shrink-0 tabular-nums">{shotCount} 机位</span>
                          )}
                        </div>
                        <h3 className="mt-1 line-clamp-1 text-sm font-semibold tracking-tight text-foreground underline-offset-4 decoration-1 group-hover:underline">
                          {series.title}
                        </h3>
                      </div>
                    </button>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                        {plates.length} 页正片
                      </span>
                      <button
                        type="button"
                        onClick={() => onPreviewSeriesPlates(series, 0)}
                        title="放大翻阅整本样册内页"
                        aria-label={`预览样册 ${series.title} 内页`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <Eye className="h-3 w-3" aria-hidden="true" />
                        <span>预览内页</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Compact Modal Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border px-6 py-3.5 text-xs">
          <div className="truncate text-muted-foreground">
            当前已选样册：
            <span className="ml-1 font-medium text-foreground">
              {currentSelectedSeries?.title || '未选定'}
            </span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-xs text-muted-foreground sm:inline">
              点击任意样册封面即可立即切换
            </span>
            <button
              type="button"
              onClick={onClose}
              className="whitespace-nowrap rounded-[2px] border border-border bg-secondary px-4 py-1.5 font-medium text-foreground transition-colors hover:bg-secondary-hover anim-press"
            >
              保持当前并返回
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
