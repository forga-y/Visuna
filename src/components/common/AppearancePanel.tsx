import React, { useEffect, useState } from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ThemeModePreference } from '../../styles';
import { SegmentedControl } from '../ui';

interface AppearancePanelProps {
  className?: string;
}

const MODE_TOAST_LABELS: Record<ThemeModePreference, string> = {
  light: '明室',
  dark: '暗房',
  system: '跟随系统',
};

export type PortalPaletteId = 'cyanotype' | 'celadon' | 'burgundy';

const PALETTE_OPTIONS: Array<{
  id: PortalPaletteId;
  label: string;
  primary: string;
  accent: string;
  plinth: string;
}> = [
  { id: 'cyanotype', label: '普鲁士蓝', primary: '#1a3459', accent: '#c23b22', plinth: '#e8eef2' },
  { id: 'celadon', label: '宋瓷天青', primary: '#21423b', accent: '#b86228', plinth: '#e5eee9' },
  { id: 'burgundy', label: '威尼斯酒红', primary: '#521f2e', accent: '#a8732a', plinth: '#f2e8e6' },
];

/**
 * AppearancePanel (双作用域光线与艺术色系令牌面板)
 * - 光线：明室 Gallery Light / 暗房 Darkroom / 跟随系统（双端独立持久化）。
 * - 艺术色系：普鲁士蓝、宋瓷天青、威尼斯酒红三套设计 Token，客户端与工坊管理端同步支持切换。
 */
export const AppearancePanel: React.FC<AppearancePanelProps> = ({ className = '' }) => {
  const {
    themeModePreference,
    setThemeModePreference,
    colorMode,
    surface,
    showToast,
  } = useApp();

  const [palette, setPalette] = useState<PortalPaletteId>(() => {
    if (typeof document !== 'undefined') {
      const attr = document.documentElement.getAttribute('data-palette');
      if (attr === 'cyanotype' || attr === 'celadon' || attr === 'burgundy') return attr;
    }
    return 'cyanotype';
  });

  const isAdminScope = surface === 'admin';

  const handleSelectMode = (pref: ThemeModePreference) => {
    if (pref === themeModePreference) return;
    setThemeModePreference(pref);
    showToast(`光线已切换为「${MODE_TOAST_LABELS[pref]}」`, 'info');
  };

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

  const handleSelectPalette = (next: PortalPaletteId) => {
    setPalette(next);
    document.documentElement.setAttribute('data-palette', next);
    try {
      localStorage.setItem('visuna_portal_palette_v1', next);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent('visuna:palette-change', { detail: next }));
    const found = PALETTE_OPTIONS.find((p) => p.id === next);
    if (found) showToast(`视觉色系已切换为「${found.label}」`, 'info');
  };

  return (
    <div className={`space-y-4 select-none ${className}`}>
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">光线</span>
          <span className="font-mono text-[11px] text-muted-foreground">
            {isAdminScope ? '管理端独立偏好' : '客户端偏好'}
          </span>
        </div>
        <SegmentedControl
          ariaLabel="切换光线模式"
          value={themeModePreference}
          onChange={handleSelectMode}
          options={[
            { id: 'light', label: '明室', icon: Sun },
            { id: 'dark', label: '暗房', icon: Moon },
            { id: 'system', label: '系统', icon: Monitor },
          ]}
          className="w-full"
        />
      </div>

      <div className="space-y-2.5 border-t border-border pt-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            {isAdminScope ? '工坊色系' : '展厅色系'}
          </span>
          <span className="font-mono text-[10px] tracking-[0.08em] text-muted-foreground">
            Token Palette
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {PALETTE_OPTIONS.map((opt) => {
            const active = palette === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectPalette(opt.id)}
                aria-pressed={active}
                className={`flex flex-col items-start gap-2 rounded-[2px] border p-2 text-left transition-colors ${
                  active
                    ? 'border-brand bg-secondary text-foreground'
                    : 'border-border bg-card text-muted-foreground hover:border-foreground/35 hover:text-foreground'
                }`}
              >
                <div className="flex w-full overflow-hidden border border-black/10">
                  <span className="h-3 flex-1" style={{ backgroundColor: opt.primary }} />
                  <span className="h-3 w-2.5" style={{ backgroundColor: opt.accent }} />
                  <span className="h-3 flex-1" style={{ backgroundColor: opt.plinth }} />
                </div>
                <span className="text-[11px] font-medium leading-none">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        {themeModePreference === 'system'
          ? `跟随系统外观，当前为${colorMode === 'dark' ? '暗房' : '明室'}。`
          : isAdminScope
          ? '管理端光线独立记忆；色系令牌可在普鲁士蓝、宋瓷天青与威尼斯酒红间实时切换。'
          : '支持在普鲁士蓝、宋瓷天青与威尼斯酒红三套画廊色系间即时切换。'}
      </p>
    </div>
  );
};
