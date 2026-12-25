import React, { useState, useRef, useEffect, useId, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';
import { STUDIO_GLOSSARY, StudioGlossaryKey } from '../../data/glossary';

export interface HelpTooltipProps {
  /** 直接绑定领域术语词典 Key，自动渲染标题、英文副标、释义与分点说明 */
  glossaryKey?: StudioGlossaryKey;
  /** 自定义标题（传入时可覆盖词典标题或单独使用） */
  title?: string;
  /** 自定义副标题 / 光学提示 */
  subtitle?: string;
  /** 自定义正文说明 */
  description?: string;
  /** 自定义要点列表 */
  bullets?: { label: string; detail: string }[];
  /** 底部关联提示 */
  footerHint?: string;
  /**
   * 若包裹了子元素，则将文本本身渲染为可悬浮触发词（带柔和虚线下划线）；
   * 若不传 children，则渲染独立紧凑的 ? 帮助图标。
   */
  children?: React.ReactNode;
  /** 包裹文本时是否同时显示小问号图标（默认 false，保持密集网格清爽；主控栏可按需开启） */
  showIconWithChildren?: boolean;
  /** 卡片宽度尺寸 */
  widthClass?: string;
  /** 优先弹出方向 */
  preferredPlacement?: 'top' | 'bottom';
  className?: string;
}

interface PopoverCoords {
  top: number;
  left: number;
  placement: 'top' | 'bottom';
}

export const HelpTooltip: React.FC<HelpTooltipProps> = ({
  glossaryKey,
  title,
  subtitle,
  description,
  bullets,
  footerHint,
  children,
  showIconWithChildren = false,
  widthClass = 'w-80',
  preferredPlacement = 'top',
  className = '',
}) => {
  const entry = glossaryKey ? STUDIO_GLOSSARY[glossaryKey] : undefined;
  const resolvedTitle = title ?? entry?.title ?? '';
  const resolvedSubtitle = subtitle ?? entry?.subtitleEn;
  const resolvedDesc = description ?? entry?.summary ?? '';
  const resolvedBullets = bullets ?? entry?.bullets;
  const resolvedFooter = footerHint ?? entry?.specHint;

  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const tooltipId = useId();

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const computePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const popoverWidth = popoverRef.current?.offsetWidth || 320;
    const popoverHeight = popoverRef.current?.offsetHeight || 200;
    const gap = 8;
    const margin = 12;

    let placement: 'top' | 'bottom' = preferredPlacement;
    if (preferredPlacement === 'top' && rect.top - popoverHeight - gap < margin) {
      placement = 'bottom';
    } else if (
      preferredPlacement === 'bottom' &&
      rect.bottom + popoverHeight + gap > window.innerHeight - margin
    ) {
      placement = 'top';
    }

    const top =
      placement === 'top'
        ? Math.max(margin, rect.top - popoverHeight - gap)
        : Math.min(window.innerHeight - popoverHeight - margin, rect.bottom + gap);

    const centeredLeft = rect.left + rect.width / 2 - popoverWidth / 2;
    const left = Math.min(
      Math.max(margin, centeredLeft),
      window.innerWidth - popoverWidth - margin
    );

    setCoords({ top, left, placement });
  }, [preferredPlacement]);

  const handleOpen = () => {
    clearCloseTimer();
    setOpen(true);
  };

  const handleDelayedClose = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 130);
  };

  useEffect(() => {
    if (!open) return;
    computePosition();
    const raf = window.requestAnimationFrame(computePosition);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    const handleViewportChange = () => {
      computePosition();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleViewportChange, true);
    window.addEventListener('resize', handleViewportChange);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleViewportChange, true);
      window.removeEventListener('resize', handleViewportChange);
    };
  }, [open, computePosition]);

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  if (!resolvedTitle && !resolvedDesc) {
    return <>{children}</>;
  }

  return (
    <>
      <span
        ref={triggerRef}
        role="button"
        tabIndex={0}
        aria-describedby={open ? tooltipId : undefined}
        aria-label={resolvedTitle || '查看术语说明'}
        onMouseEnter={handleOpen}
        onMouseLeave={handleDelayedClose}
        onFocus={handleOpen}
        onBlur={handleDelayedClose}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`inline-flex items-center gap-1 align-middle cursor-help select-none rounded-[2px] focus-visible:ring-1 focus-visible:ring-brand transition-colors ${ children ? 'underline decoration-dotted decoration-muted-foreground/60 hover:decoration-primary hover:text-foreground underline-offset-4' : 'text-muted-foreground hover:text-brand-strong p-0.5' } ${className}`}
      >
        {children ? (
          <>
            <span>{children}</span>
            {showIconWithChildren && (
              <HelpCircle className="w-3.5 h-3.5 text-muted-foreground hover:text-brand-strong shrink-0 transition-colors" />
            )}
          </>
        ) : (
          <HelpCircle className="w-3.5 h-3.5 shrink-0" />
        )}
      </span>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            id={tooltipId}
            role="tooltip"
            onMouseEnter={handleOpen}
            onMouseLeave={handleDelayedClose}
            style={{
              position: 'fixed',
              top: coords ? `${coords.top}px` : '-9999px',
              left: coords ? `${coords.left}px` : '-9999px',
              zIndex: 9999,
            }}
            className={`${widthClass} max-w-[calc(100vw-24px)] rounded-[2px] bg-popover text-popover-foreground border border-border shadow-[var(--shadow-overlay)] p-3.5 space-y-2.5 text-left font-sans-ui animate-in fade-in duration-150`}
          >
            {resolvedTitle && (
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-foreground leading-snug">
                  {resolvedTitle}
                </div>
                {resolvedSubtitle && (
                  <div className="text-xs font-mono text-muted-foreground tracking-wide">
                    {resolvedSubtitle}
                  </div>
                )}
              </div>
            )}

            {resolvedDesc && (
              <p className="text-xs text-muted-foreground leading-relaxed">
                {resolvedDesc}
              </p>
            )}

            {resolvedBullets && resolvedBullets.length > 0 && (
              <div className="pt-2 border-t border-border space-y-1.5">
                {resolvedBullets.map((item, idx) => (
                  <div key={idx} className="text-xs leading-relaxed">
                    <span className="font-semibold text-foreground">{item.label}：</span>
                    <span className="text-muted-foreground">{item.detail}</span>
                  </div>
                ))}
              </div>
            )}

            {resolvedFooter && (
              <div className="pt-2 border-t border-border text-xs text-brand-strong/90 font-medium leading-relaxed">
                {resolvedFooter}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
