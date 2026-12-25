import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PHOTOGRAPHY_CATEGORIES, findPhotographyCategoryMeta } from '../../data';
import { Button, Input, PageHeader, SegmentedControl } from '../ui';
import { LookbookCard, LOOKBOOK_GRID_CLASS } from './LookbookCard';
import { ArrowLeft, ArrowRight, Search, X } from 'lucide-react';

const PAGE_SIZE = 12;

export const LookbookCatalogView: React.FC = () => {
  const {
    photoshootSeries,
    setCurrentView,
    openLookbookDetail,
    seriesCatalogCategory,
    setSeriesCatalogCategory,
  } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const publishedSeries = useMemo(
    () => photoshootSeries.filter((s) => s.publication_status === 'published'),
    [photoshootSeries]
  );

  const categories = useMemo(() => {
    const activeCanonicalSet = new Set<string>();
    const customExtras: string[] = [];

    publishedSeries.forEach((s) => {
      const meta = findPhotographyCategoryMeta(s.category);
      if (meta) {
        activeCanonicalSet.add(meta.value);
      } else if (s.category.trim() && !customExtras.includes(s.category.trim())) {
        customExtras.push(s.category.trim());
      }
    });

    const orderedActive = PHOTOGRAPHY_CATEGORIES.filter((c) =>
      activeCanonicalSet.has(c.value)
    ).map((c) => ({ id: c.value, label: c.value }));

    const extraTabs = customExtras.map((val) => ({ id: val, label: val }));

    return [{ id: 'all', label: '全部样册' }, ...orderedActive, ...extraTabs];
  }, [publishedSeries]);

  const activeCategory = categories.some((c) => c.id === seriesCatalogCategory)
    ? seriesCatalogCategory
    : 'all';

  const filteredSeries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedSeries.filter((series) => {
      const normalizedCategory =
        findPhotographyCategoryMeta(series.category)?.value || series.category.trim();
      const matchesCategory =
        activeCategory === 'all' ||
        normalizedCategory === activeCategory ||
        series.category.includes(activeCategory);
      const matchesQuery =
        !q ||
        series.title.toLowerCase().includes(q) ||
        series.subtitle.toLowerCase().includes(q) ||
        series.description.toLowerCase().includes(q) ||
        series.category.toLowerCase().includes(q) ||
        series.author_name.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [publishedSeries, activeCategory, searchQuery]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [activeCategory, searchQuery]);

  const visibleSeries = filteredSeries.slice(0, visibleCount);
  const remainingCount = filteredSeries.length - visibleSeries.length;

  return (
    <div className="mx-auto max-w-[1400px] space-y-12 px-6 py-10 sm:px-10 lg:space-y-16 lg:px-14 lg:py-16">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <button
          type="button"
          onClick={() => setCurrentView('explore')}
          className="inline-flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>返回展厅首页</span>
        </button>
        <span className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground">
          Lookbook Archive · {String(publishedSeries.length).padStart(2, '0')} Editions
        </span>
      </div>

      {/* Catalog Header */}
      <PageHeader
        kicker="Lookbook Monograph Archive"
        title="全部样册"
        description={
          <>
            <span className="mr-2 font-serif-editorial text-base italic text-foreground/80">
              Curated Visual Editions —
            </span>
            按摄影门类筛选或检索关键词，打开画册查看内页正片、分镜规划与胶片色卡规范。
          </>
        }
        actions={
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            共 {filteredSeries.length} / {publishedSeries.length} 套在售
          </span>
        }
      />

      {/* Filter & Search Bar */}
      <section className="flex flex-col gap-5 pb-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 max-w-full">
          <SegmentedControl
            ariaLabel="按摄影门类筛选样册"
            value={activeCategory}
            onChange={setSeriesCatalogCategory}
            options={categories.map((cat) => ({ id: cat.id, label: cat.label }))}
          />
        </div>

        <div className="relative w-full sm:w-72 sm:shrink-0">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索样册名称、主题或风格..."
            aria-label="搜索主题样册"
            className="h-9 border-border bg-card pl-9 pr-8 text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="清空搜索"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {filteredSeries.length === 0 ? (
        <div className="border border-dashed border-border px-6 py-20 text-center">
          <p className="text-sm font-medium text-foreground">未找到符合条件的样册</p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            请尝试切换分类或清空搜索关键词后重新检索
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-5"
            onClick={() => {
              setSeriesCatalogCategory('all');
              setSearchQuery('');
            }}
          >
            重置筛选条件
          </Button>
        </div>
      ) : (
        <>
          <div className={LOOKBOOK_GRID_CLASS}>
            {visibleSeries.map((series, idx) => (
              <LookbookCard
                key={series.id}
                series={series}
                revealDelayMs={(idx % 4) * 90}
                indexLabel={`Plate ${String(idx + 1).padStart(2, '0')}`}
                onOpen={(item) => openLookbookDetail(item.id, 'series')}
              />
            ))}
          </div>

          {remainingCount > 0 && (
            <div className="flex flex-col items-center gap-2 pt-6">
              <Button
                variant="secondary"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
              >
                <span>加载更多样册</span>
                <ArrowRight className="h-4 w-4 rotate-90" aria-hidden="true" />
              </Button>
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                还有 {remainingCount} 套未显示
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
};
