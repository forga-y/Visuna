import React from 'react';

export interface PageHeaderProps {
  kicker?: string;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Aperture Atelier 美术馆章节页头：
 * - 西文衬线体斜体眉批 + 舒展编辑部衬线大标题 + 大留白呼吸节奏 + 平滑绘入发丝线。
 */
export const PageHeader: React.FC<PageHeaderProps> = ({
  kicker,
  title,
  description,
  actions,
  className = '',
}) => {
  return (
    <header className={`space-y-8 ${className}`}>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
        <div className="min-w-0 space-y-3">
          {kicker && (
            <p className="font-serif-editorial text-base italic tracking-[0.04em] text-muted-foreground">
              {kicker}
            </p>
          )}
          <h1 className="font-serif-editorial text-[2.1rem] font-normal leading-[1.12] tracking-[-0.02em] text-foreground sm:text-[2.65rem] xl:text-[3.1rem]">
            {title}
          </h1>
          {description && (
            <p className="max-w-xl text-sm leading-[1.7] text-muted-foreground">{description}</p>
          )}
        </div>

        {actions && (
          <div className="flex w-full min-w-0 flex-wrap items-center gap-3 lg:w-auto lg:shrink-0 lg:justify-end">
            {actions}
          </div>
        )}
      </div>

      <div data-reveal="line" className="h-px w-full bg-border" aria-hidden="true" />
    </header>
  );
};
