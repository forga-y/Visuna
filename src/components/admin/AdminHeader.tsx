import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Menu, PanelLeftClose, PanelLeft, Moon, Sun } from 'lucide-react';
import type { PortalPaletteId } from '../common/AppearancePanel';

interface AdminHeaderProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenMobile: () => void;
}

const SWATCHES: Array<{ id: PortalPaletteId; label: string; color: string }> = [
  { id: 'cyanotype', label: '普鲁士蓝', color: '#1a3459' },
  { id: 'celadon', label: '宋瓷天青', color: '#21423b' },
  { id: 'burgundy', label: '威尼斯酒红', color: '#521f2e' },
];

/**
 * Atelier 管理端顶栏：极简通栏发丝线栏（backdrop-blur），左侧面包屑与索引，
 * 右侧保留克制的色系快切色点与独立明/暗光线切换。
 */
export const AdminHeader: React.FC<AdminHeaderProps> = ({
  collapsed,
  onToggleCollapse,
  onOpenMobile,
}) => {
  const { currentView, colorMode, toggleColorMode, showToast } = useApp();

  const [palette, setPalette] = useState<PortalPaletteId>(() => {
    if (typeof document !== 'undefined') {
      const attr = document.documentElement.getAttribute('data-palette');
      if (attr === 'cyanotype' || attr === 'celadon' || attr === 'burgundy') return attr;
    }
    return 'cyanotype';
  });

  useEffect(() => {
    const handleExternalPalette = (e: Event) => {
      const next = (e as CustomEvent<PortalPaletteId>).detail;
      if (next === 'cyanotype' || next === 'celadon' || next === 'burgundy') {
        setPalette(next);
      }
    };
    window.addEventListener('visuna:palette-change', handleExternalPalette);
    return () => window.removeEventListener('visuna:palette-change', handleExternalPalette);
  }, []);

  const handlePaletteSwitch = (next: PortalPaletteId, label: string) => {
    setPalette(next);
    document.documentElement.setAttribute('data-palette', next);
    try {
      localStorage.setItem('visuna_portal_palette_v1', next);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent('visuna:palette-change', { detail: next }));
    showToast(`工坊色系已切换为「${label}」`, 'info');
  };

  const viewMeta = (() => {
    switch (currentView) {
      case 'admin-series':
        return { index: '02', label: '样册管理' };
      case 'admin-rd-lab':
        return { index: '03', label: '主题预研' };
      case 'admin-templates':
        return { index: '04', label: '模板管理' };
      case 'admin-sandbox':
        return { index: '05', label: '试验场' };
      case 'admin-models':
        return { index: '06', label: '模型管理' };
      case 'admin-assets':
        return { index: '07', label: '核心资产' };
      case 'admin-audit':
        return { index: '08', label: '审计流水' };
      case 'admin-orders':
      case 'admin':
      default:
        return { index: '01', label: '工单中心' };
    }
  })();

  return (
    <header className="sticky top-0 z-30 w-full border-b border-border bg-[var(--glass-bg)] backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between gap-3 px-5 sm:px-8 lg:px-10">
        {/* Left: Mobile trigger, Sidebar collapse toggle & breadcrumb */}
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenMobile}
            className="mr-1 flex h-8 w-8 items-center justify-center rounded-[2px] text-foreground transition-colors hover:bg-secondary lg:hidden"
            aria-label="打开导航菜单"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden h-8 w-8 items-center justify-center rounded-[2px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground lg:flex"
            title={collapsed ? '展开侧边栏' : '收起侧边栏'}
            aria-label="切换侧边栏展开状态"
          >
            {collapsed ? (
              <PanelLeft className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <span className="mx-2 hidden h-4 w-px bg-border lg:block" aria-hidden="true" />

          <nav aria-label="当前位置" className="flex min-w-0 items-center gap-2">
            <span className="hidden font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground md:inline">
              Atelier Workbench
            </span>
            <span className="hidden text-muted-foreground/40 md:inline" aria-hidden="true">
              /
            </span>
            <span className="font-mono text-[11px] font-medium tabular-nums text-brand-strong">
              {viewMeta.index}
            </span>
            <span className="truncate text-[13px] font-medium tracking-[-0.01em] text-foreground">
              {viewMeta.label}
            </span>
          </nav>
        </div>

        {/* Right: inline pigment swatches + independent Admin lighting toggle */}
        <div className="flex shrink-0 items-center gap-3">
          <div
            role="group"
            aria-label="切换工坊色系"
            className="hidden items-center gap-1.5 sm:flex"
          >
            {SWATCHES.map((sw) => {
              const active = palette === sw.id;
              return (
                <button
                  key={sw.id}
                  type="button"
                  onClick={() => handlePaletteSwitch(sw.id, sw.label)}
                  title={`切换色系：${sw.label}`}
                  aria-label={`切换色系：${sw.label}`}
                  aria-pressed={active}
                  className={`flex h-6 w-6 items-center justify-center rounded-full border transition-colors ${
                    active
                      ? 'border-brand'
                      : 'border-transparent hover:border-border'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/15"
                    style={{ backgroundColor: sw.color }}
                  />
                </button>
              );
            })}
          </div>

          <span className="hidden h-4 w-px bg-border sm:block" aria-hidden="true" />

          <button
            type="button"
            onClick={toggleColorMode}
            title={colorMode === 'dark' ? '管理端：切换到明室模式' : '管理端：切换到暗房模式'}
            aria-label="切换管理端光线模式"
            aria-pressed={colorMode === 'dark'}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-[2px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground anim-press sm:w-auto sm:px-2.5"
          >
            {colorMode === 'dark' ? (
              <Moon className="h-3.5 w-3.5 shrink-0 text-brand-strong" aria-hidden="true" />
            ) : (
              <Sun className="h-3.5 w-3.5 shrink-0 text-brand-strong" aria-hidden="true" />
            )}
            <span className="hidden font-sans-ui text-xs font-medium text-foreground sm:inline">
              {colorMode === 'dark' ? '暗房' : '明室'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
