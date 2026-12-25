import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { LogOut, ChevronsUpDown } from 'lucide-react';
import { AppearancePanel } from './AppearancePanel';

/**
 * UserProfileMenu (前台顶栏用户与光线菜单)
 * Aperture：无边框触发、直角浮层、发丝线分隔。
 */
export const UserProfileMenu: React.FC = () => {
  const { currentUser, logout } = useApp();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const isAdmin = currentUser.role === 'admin';
  const roleLabel = currentUser.title || (isAdmin ? '工坊总监' : '品牌主理人');

  return (
    <div className="relative shrink-0" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex h-9 items-center gap-2 rounded-[2px] px-1.5 text-xs transition-colors ${
          isOpen ? 'bg-secondary text-foreground' : 'text-foreground hover:bg-secondary'
        }`}
        title="账号信息与光线设置"
        aria-haspopup="true"
        aria-expanded={isOpen}
      >
        <img
          src={currentUser.avatarUrl}
          alt={currentUser.name}
          className="h-7 w-7 shrink-0 rounded-full object-cover"
        />
        <span className="hidden max-w-[96px] truncate text-xs font-medium sm:inline">
          {currentUser.name}
        </span>
        <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>

      {isOpen && (
        <div className="surface-overlay absolute right-0 z-50 mt-2 w-72 overflow-hidden text-foreground">
          {/* 1. 用户身份信息 */}
          <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.name}
              className="h-10 w-10 shrink-0 rounded-full object-cover"
            />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex items-center gap-2">
                <h4 className="truncate text-sm font-semibold text-foreground">
                  {currentUser.name}
                </h4>
                <span className="shrink-0 border border-border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  {isAdmin ? 'Admin' : 'Client'}
                </span>
              </div>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {currentUser.organization || roleLabel}
              </p>
            </div>
          </div>

          {/* 2. 光线设置面板 */}
          <div className="border-b border-border p-4">
            <AppearancePanel />
          </div>

          {/* 3. 切换身份 / 退出登录 */}
          <div className="p-1.5">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                logout();
              }}
              className="flex w-full items-center gap-2.5 rounded-[2px] px-3 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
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
