import React, { useState, useRef, useEffect } from 'react';
import { HelpCircle, X, ArrowRightLeft } from 'lucide-react';

export interface HelpWorkflowItem {
  label: string;
  detail: string;
}

export interface PageHelpSpec {
  title: string;
  /** 模块职责与边界定义 */
  boundary: string;
  /** 标准化核心工序或管理规则（2-3 项） */
  workflows: HelpWorkflowItem[];
  /** 上下游模块流转关系 */
  flowChain: string;
}

interface PageHelpPopoverProps {
  spec: PageHelpSpec;
}

/**
 * PageHelpPopover (标准化模块说明浮层)
 * 统一规范各模块「?」帮助卡片的信息结构：
 * 1. 职责边界 2. 核心工序/规则 3. 上下游流转链路
 */
export const PageHelpPopover: React.FC<PageHelpPopoverProps> = ({ spec }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div className="relative inline-flex items-center" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`rounded-[2px] p-1.5 transition-colors anim-press ${ open ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground' }`}
        title="查看模块职责与作业规范"
        aria-label="查看模块职责与作业规范"
        aria-haspopup="true"
        aria-expanded={open}
      >
        <HelpCircle className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div className="surface-overlay anim-popover-down-left absolute left-0 top-full z-40 mt-2.5 w-80 overflow-hidden text-left font-sans-ui sm:w-[360px]">
          {/* 1. 卡片头部 */}
          <div className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3">
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="truncate text-sm font-semibold text-foreground">
                {spec.title}
              </span>
              <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                作业规范
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="shrink-0 rounded-[2px] p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              aria-label="关闭说明"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-4 p-4">
            {/* 2. 职责边界 */}
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-muted-foreground">职责边界</div>
              <p className="text-sm leading-relaxed text-foreground">{spec.boundary}</p>
            </div>

            {/* 3. 核心工序 / 规则 */}
            <div className="space-y-2.5 border-t border-border pt-3">
              <div className="text-xs font-medium text-muted-foreground">核心工序</div>
              <div className="space-y-2.5">
                {spec.workflows.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-xs leading-relaxed">
                    <span className="mt-0.5 shrink-0 font-mono text-xs font-semibold text-brand-strong tabular-nums">
                      0{idx + 1}
                    </span>
                    <div className="min-w-0 text-sm">
                      <span className="font-semibold text-foreground">{item.label}：</span>
                      <span className="text-muted-foreground">{item.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 4. 上下游流转 */}
            <div className="flex items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
              <ArrowRightLeft className="h-3.5 w-3.5 shrink-0 text-brand-strong" aria-hidden="true" />
              <span className="truncate font-mono">{spec.flowChain}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
