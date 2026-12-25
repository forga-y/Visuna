import React from 'react';
import { PageHelpPopover, PageHelpSpec } from '../common/PageHelpPopover';

interface AdminPageHeaderProps {
  kicker: string;
  title: string;
  description: string;
  helpSpec: PageHelpSpec;
  actions?: React.ReactNode;
}

/**
 * AdminPageHeader (管理后台统一页头)
 * 策展编辑部排版 × 工坊密度：朱砂短划线 + 等宽索引 + 人文衬线大标题 + 帮助浮层 + 简洁右侧操作区。
 */
export const AdminPageHeader: React.FC<AdminPageHeaderProps> = ({
  kicker,
  title,
  description,
  helpSpec,
  actions,
}) => {
  return (
    <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 xl:flex-row xl:items-end xl:gap-8">
      <div className="min-w-0 space-y-2.5 xl:flex-1">
        <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
          <span className="h-px w-5 shrink-0 bg-brand" aria-hidden="true" />
          <span>{kicker}</span>
        </div>

        <div className="flex items-center gap-2.5">
          <h1 className="font-editorial text-[30px] leading-[1.08] tracking-[-0.015em] text-foreground sm:text-[36px]">
            {title}
          </h1>
          <PageHelpPopover spec={helpSpec} />
        </div>

        <p className="max-w-2xl text-[13.5px] leading-relaxed text-muted-foreground">{description}</p>
      </div>

      {actions && (
        <div className="flex w-full min-w-0 max-w-full flex-wrap items-center gap-2 xl:w-auto xl:max-w-none xl:flex-nowrap xl:shrink-0 xl:justify-end">
          {actions}
        </div>
      )}
    </div>
  );
};
