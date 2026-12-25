import React, { useState, useRef, useEffect } from 'react';
import { ChevronsUpDown, LogOut, Eye } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AppearancePanel } from '../common/AppearancePanel';

interface SidebarNavUserProps {
  collapsed: boolean;
  onActionComplete?: () => void;
}

/**
 * SidebarNavUser (侧边栏底部用户与光线偏好菜单)
 * 将当前登录用户信息、管理端独立光线偏好以及预览/退出动作聚合在同一弹出层中。
 */
export const SidebarNavUser: React.FC<SidebarNavUserProps> = ({
  collapsed,
  onActionComplete,
}) => {
  const { currentUser, logout, setCurrentView } = useApp();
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

  const roleLabel = currentUser.title || (currentUser.role === 'admin' ? '工坊总监' : '高定客户');

  return (
    <div
      className="relative shrink-0 border-t border-[var(--sidebar-line)] p-3"
      ref={containerRef}
    >
      {/* 用户头像触发条 */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title={collapsed ? `${currentUser.name} · 账号与光线偏好` : undefined}
        aria-haspopup="true"
        aria-expanded={open}
        className={`flex w-full items-center rounded-[2px] text-left transition-colors anim-press ${
          open
            ? 'bg-[var(--sidebar-active)]'
            : 'hover:bg-[var(--sidebar-hover)]'
        } ${collapsed ? 'justify-center p-1.5' : 'gap-2.5 px-2 py-2'}`}
      >
        <img
          src={currentUser.avatarUrl}
          alt={currentUser.name}
          className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-white/15"
        />

        {!collapsed && (
          <>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-xs font-medium text-[var(--sidebar-fg)]">
                {currentUser.name}
              </div>
              <div className="mt-1 truncate text-[11px] text-[var(--sidebar-muted)]">
                {roleLabel}
              </div>
            </div>
            <ChevronsUpDown
              className="h-3.5 w-3.5 shrink-0 text-[var(--sidebar-muted)]"
              aria-hidden="true"
            />
          </>
        )}
      </button>

      {/* 聚合弹出层：身份摘要 + 光线说明 + 快捷操作 */}
      {open && (
        <div
          className={`surface-overlay anim-popover-up absolute z-50 w-72 overflow-hidden ${ collapsed ? 'bottom-2 left-full ml-2.5' : 'bottom-full left-2.5 right-2.5 mb-2 w-auto min-w-[260px]' }`}
        >
          {/* 1. 顶部账号信息 */}
          <div className="flex items-center gap-3 border-b border-border px-3.5 py-3">
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.name}
              className="h-9 w-9 shrink-0 rounded-full object-cover"
            />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold text-foreground">
                  {currentUser.name}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-brand-strong">
                  {currentUser.role === 'admin' ? '工坊主理人' : '高定客户'}
                </span>
              </div>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {currentUser.organization || roleLabel}
              </p>
            </div>
          </div>

          {/* 2. 光线偏好（管理端独立，与客户端互不影响） */}
          <div className="border-b border-border p-3.5">
            <AppearancePanel />
          </div>

          {/* 3. 底部会话与视角动作 */}
          <div className="space-y-0.5 p-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setCurrentView('explore');
                onActionComplete?.();
              }}
              className="flex w-full items-center gap-2.5 rounded-[2px] px-3 py-2.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
            >
              <Eye className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>预览客户前台展厅</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                logout();
                onActionComplete?.();
              }}
              className="flex w-full items-center gap-2.5 rounded-[2px] px-3 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>切换身份 / 退出登录</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
