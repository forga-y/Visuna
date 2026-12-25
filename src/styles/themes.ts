/**
 * Visuna Studio — Aperture 光线系统
 * ---------------------------------------------------------------------------
 * 单一品牌、双作用域、双光线：
 * - Portal（客户端 / 登录 / 认证页）：Gallery Light / Darkroom，独立偏好，默认明室。
 * - Admin（管理后台 / R&D）：Gallery Workbench Light / Darkroom，独立偏好，默认明室。
 * 两个作用域各自维护 CSS token（src/styles/themes/portal.css 与 admin.css），
 * 模式偏好也各自存储；用户可选择明室 / 暗房 / 跟随系统。
 */

export type StudioThemeId = 'editorial-atelier';
export type ColorMode = 'dark' | 'light';
export type ThemeModePreference = ColorMode | 'system';
export type SurfaceScope = 'portal' | 'admin';

export interface LightingModeMeta {
  id: ThemeModePreference;
  name: string;
  nameEn: string;
  description: string;
}

export const LIGHTING_MODES: LightingModeMeta[] = [
  {
    id: 'light',
    name: '明室',
    nameEn: 'Gallery Light',
    description: '画廊纸 · 墨黑 · 朱砂橙',
  },
  {
    id: 'dark',
    name: '暗房',
    nameEn: 'Darkroom',
    description: '石墨黑 · 暖白 · 信号橙',
  },
  {
    id: 'system',
    name: '跟随系统',
    nameEn: 'System',
    description: '随设备明暗偏好自动切换',
  },
];

export const DEFAULT_THEME: StudioThemeId = 'editorial-atelier';
export const DEFAULT_MODE: ColorMode = 'light';
export const DEFAULT_MODE_PREFERENCE: ThemeModePreference = 'light';

/** 作用域独立的持久化 key（与旧 key 做一次迁移）。 */
export const PORTAL_MODE_STORAGE_KEY = 'visuna_portal_mode_v1';
export const ADMIN_MODE_STORAGE_KEY = 'visuna_admin_mode_v1';
export const LIGHTING_STORAGE_KEY = 'visuna_lighting_mode_v1';

export const SURFACE_MODE_STORAGE_KEYS: Record<SurfaceScope, string> = {
  portal: PORTAL_MODE_STORAGE_KEY,
  admin: ADMIN_MODE_STORAGE_KEY,
};

export function isThemeModePreference(value: unknown): value is ThemeModePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function resolveColorMode(
  preference: ThemeModePreference,
  prefersDark: boolean
): ColorMode {
  if (preference === 'system') return prefersDark ? 'dark' : 'light';
  return preference;
}
