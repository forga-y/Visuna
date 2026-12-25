import React from 'react';
import { PhotoshootSeries, resolveSeriesPlates } from '../../types';
import { SafeImage } from '../common/SafeImage';

/**
 * 样册目录画廊网格：充裕留白与呼吸间距。
 */
export const LOOKBOOK_GRID_CLASS =
  'grid grid-cols-2 gap-x-5 gap-y-14 sm:gap-x-8 md:grid-cols-3 md:gap-y-16 xl:grid-cols-4 xl:gap-x-9';

interface LookbookCardProps {
  series: PhotoshootSeries;
  onOpen: (series: PhotoshootSeries) => void;
  indexLabel?: string;
  className?: string;
  revealDelayMs?: number;
}

export const LookbookCard: React.FC<LookbookCardProps> = ({
  series,
  onOpen,
  indexLabel,
  className = '',
  revealDelayMs,
}) => {
  const plates = resolveSeriesPlates(series);
  const plateCount = plates.length;
  const secondaryPlate = plates.find(
    (p) => p.image_url && p.image_url !== series.cover_image_url
  );
  const palette = series.visual_specification?.color_palette?.slice(0, 4) || [];

  return (
    <article
      className={`group ${className}`}
      {...(revealDelayMs !== undefined
        ? {
            'data-reveal': 'curtain',
            style: { '--reveal-delay': `${revealDelayMs}ms` } as React.CSSProperties,
          }
        : {})}
    >
      <button
        type="button"
        onClick={() => onOpen(series)}
        aria-label={`查看样册 ${series.title}`}
        className="block w-full text-left"
      >
        <div className="relative aspect-[3/4] w-full overflow-hidden bg-muted">
          <SafeImage
            src={series.cover_image_url}
            alt={series.title}
            fallbackTitle={series.title}
            aspectRatioClass="aspect-[3/4]"
            loading="lazy"
            className="h-full w-full object-cover anim-lens-zoom"
          />
          {secondaryPlate && (
            <SafeImage
              src={secondaryPlate.image_url}
              alt=""
              aria-hidden="true"
              fallbackTitle={series.title}
              aspectRatioClass="aspect-[3/4]"
              loading="lazy"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-700 ease-out group-hover:opacity-100 group-focus-within:opacity-100 motion-reduce:hidden"
            />
          )}
        </div>

        <div className="mt-4 space-y-2 border-t border-border-subtle pt-3.5">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="truncate font-mono text-[11px] tracking-[0.04em]">
              {indexLabel ? `${indexLabel} · ` : ''}
              {series.category}
            </span>
            <div className="flex shrink-0 items-center gap-2">
              {palette.length > 0 && (
                <span className="hidden items-center gap-1 sm:inline-flex" aria-hidden="true">
                  {palette.map((color, idx) => (
                    <span
                      key={idx}
                      className="h-2 w-2 border border-border"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </span>
              )}
              <span className="font-mono text-[11px] tabular-nums">
                {plateCount} 页
              </span>
            </div>
          </div>

          {series.subtitle && (
            <p className="truncate font-serif-editorial text-sm text-muted-foreground">
              {series.subtitle}
            </p>
          )}

          <h3 className="line-clamp-2 font-sans-ui text-[15px] font-medium leading-snug tracking-tight text-foreground underline-offset-4 decoration-1 group-hover:underline">
            {series.title}
          </h3>
        </div>
      </button>
    </article>
  );
};
