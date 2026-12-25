import React, { useState, useRef, useEffect } from 'react';
import { Sun, Moon } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AppearancePanel } from './AppearancePanel';

/**
 * ThemeSelector (独立顶栏光线触发浮层)
 * 用于未登录认证页 (AuthLayout) 等不含侧栏用户菜单的场景，内部直接复用 AppearancePanel。
 */
export const ThemeSelector: React.FC = () => {
  const { colorMode } = useApp();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const ModeIcon = colorMode === 'dark' ? Moon : Sun;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-2 rounded-[2px] border border-border/70 bg-card px-3.5 py-2 text-xs font-medium text-foreground shadow-[var(--shadow-soft)] transition-all hover:border-foreground/40 hover:bg-card anim-press"
        title="切换光线模式"
        aria-label="切换光线模式"
        aria-haspopup="true"
        aria-expanded={isOpen}
      >
        <ModeIcon className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
        <span className="font-sans-ui">{colorMode === 'dark' ? '暗房' : '明室'}</span>
      </button>

      {isOpen && (
        <div className="surface-overlay anim-popover-down absolute right-0 top-full z-50 mt-3 w-72 p-4">
          <AppearancePanel />
        </div>
      )}
    </div>
  );
};
