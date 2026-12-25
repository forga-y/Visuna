import React from 'react';
import { useApp, ActiveNavView } from '../../context/AppContext';
import {
  ClipboardList,
  Compass,
  Layers,
  History,
  Camera,
  SlidersHorizontal,
  FlaskConical,
  Cpu,
} from 'lucide-react';
import { SidebarNavUser } from './SidebarNavUser';

interface AdminSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface SidebarNavItem {
  id: ActiveNavView;
  index: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
}

interface SidebarNavGroup {
  groupLabel: string;
  items: SidebarNavItem[];
}

/**
 * AdminSidebar — Atelier Ink Rail
 * 明暗模式均以深色主题墨色侧栏（普鲁士墨蓝 / 宋瓷松烟 / 威尼斯酒墨）作为视觉锚点，
 * 搭配单行导航、索引编号与 2px 主题信号选中条。
 */
export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  collapsed,
  mobileOpen,
  onCloseMobile,
}) => {
  const { currentView, setCurrentView, photoshootDeliveries } = useApp();

  const pendingOrdersCount = photoshootDeliveries.filter(
    (o) => o.status !== 'delivered'
  ).length;

  const navGroups: SidebarNavGroup[] = [
    {
      groupLabel: '业务运营',
      items: [
        {
          id: 'admin-orders',
          index: '01',
          label: '工单中心',
          subtitle: '接单定妆与成片交付',
          icon: ClipboardList,
          badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
        },
        {
          id: 'admin-series',
          index: '02',
          label: '样册管理',
          subtitle: '核心样册上下架运维',
          icon: Camera,
        },
      ],
    },
    {
      groupLabel: '创作空间',
      items: [
        {
          id: 'admin-rd-lab',
          index: '03',
          label: '主题预研',
          subtitle: '视觉解构与试拍调优',
          icon: Compass,
          badge: 'Lab',
        },
        {
          id: 'admin-templates',
          index: '04',
          label: '模板管理',
          subtitle: '预设提示词与工序指令',
          icon: SlidersHorizontal,
        },
        {
          id: 'admin-sandbox',
          index: '05',
          label: '试验场',
          subtitle: '多模态指令与模型调试',
          icon: FlaskConical,
        },
        {
          id: 'admin-models',
          index: '06',
          label: '模型管理',
          subtitle: '提供商与多模态底座',
          icon: Cpu,
        },
      ],
    },
    {
      groupLabel: '资产与审计',
      items: [
        {
          id: 'admin-assets',
          index: '07',
          label: '核心资产',
          subtitle: '角色、样册与底片归档',
          icon: Layers,
        },
        {
          id: 'admin-audit',
          index: '08',
          label: '审计流水',
          subtitle: '工序与模型调用留痕',
          icon: History,
        },
      ],
    },
  ];

  const handleNavClick = (viewId: ActiveNavView) => {
    setCurrentView(viewId);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full min-h-0 flex-col justify-between select-none">
      {/* 1. Brand wordmark */}
      <div
        className={`flex h-14 shrink-0 items-center border-b border-[var(--sidebar-line)] ${
          collapsed ? 'justify-center px-2' : 'px-5'
        }`}
      >
        {!collapsed ? (
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="h-3.5 w-[2px] shrink-0 bg-[var(--sidebar-accent)]" aria-hidden="true" />
            <span className="font-sans-ui text-[15px] font-semibold leading-none tracking-[0.18em] text-[var(--sidebar-fg)]">
              VISUNA
            </span>
            <span className="h-3 w-px shrink-0 bg-[var(--sidebar-line)]" aria-hidden="true" />
            <span className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--sidebar-muted)]">
              Atelier
            </span>
          </div>
        ) : (
          <span className="flex flex-col items-center gap-1">
            <span className="font-sans-ui text-[15px] font-semibold leading-none tracking-[0.06em] text-[var(--sidebar-fg)]">
              V
            </span>
            <span className="h-[2px] w-3 bg-[var(--sidebar-accent)]" aria-hidden="true" />
          </span>
        )}
      </div>

      {/* 2. Grouped navigation — single-line labels, crisp indices */}
      <nav aria-label="管理端导航" className="min-h-0 flex-1 overflow-y-auto px-3 py-5">
        {navGroups.map((group, groupIdx) => (
          <div key={group.groupLabel}>
            {groupIdx > 0 && (
              <div
                className={`border-t border-[var(--sidebar-line)] ${
                  collapsed ? 'mx-1.5 my-4' : 'mx-2.5 my-5'
                }`}
              />
            )}

            {!collapsed && (
              <div className="mb-2.5 px-3 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--sidebar-muted)]/85">
                {group.groupLabel}
              </div>
            )}

            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  currentView === item.id ||
                  (item.id === 'admin-orders' && currentView === 'admin');

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    title={collapsed ? `${item.index} ${item.label} · ${item.subtitle}` : item.subtitle}
                    aria-current={isActive ? 'page' : undefined}
                    className={`group relative flex w-full items-center rounded-[2px] text-left transition-colors duration-150 anim-press ${
                      collapsed ? 'h-10 justify-center px-0' : 'h-10 gap-2.5 px-3'
                    } ${
                      isActive
                        ? 'bg-[var(--sidebar-active)]'
                        : 'hover:bg-[var(--sidebar-hover)]'
                    }`}
                  >
                    {isActive && (
                      <span
                        className="absolute left-0 top-1.5 bottom-1.5 w-[2px] bg-[var(--sidebar-accent)]"
                        aria-hidden="true"
                      />
                    )}

                    <Icon
                      className={`h-4 w-4 shrink-0 transition-colors ${
                        isActive
                          ? 'text-[var(--sidebar-accent)]'
                          : 'text-[var(--sidebar-muted)] group-hover:text-[var(--sidebar-fg)]'
                      }`}
                      aria-hidden="true"
                    />

                    {!collapsed && (
                      <>
                        <span
                          className={`min-w-0 flex-1 truncate text-[13px] leading-none ${
                            isActive
                              ? 'font-semibold text-[var(--sidebar-fg)]'
                              : 'font-normal text-[var(--sidebar-muted)] group-hover:text-[var(--sidebar-fg)]'
                          }`}
                        >
                          {item.label}
                        </span>

                        {item.badge !== undefined ? (
                          typeof item.badge === 'number' ? (
                            <span
                              className={`shrink-0 font-mono text-[11px] tabular-nums ${
                                isActive
                                  ? 'font-semibold text-[var(--sidebar-accent)]'
                                  : 'text-[var(--sidebar-fg)]/80'
                              }`}
                            >
                              {String(item.badge).padStart(2, '0')}
                            </span>
                          ) : (
                            <span
                              className={`shrink-0 font-mono text-[10px] uppercase tracking-[0.1em] ${
                                isActive
                                  ? 'text-[var(--sidebar-accent)]'
                                  : 'text-[var(--sidebar-muted)]'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )
                        ) : (
                          <span
                            className={`shrink-0 font-mono text-[10px] tabular-nums transition-opacity ${
                              isActive
                                ? 'text-[var(--sidebar-fg)]/55 opacity-100'
                                : 'text-[var(--sidebar-muted)]/50 opacity-0 group-hover:opacity-100'
                            }`}
                            aria-hidden="true"
                          >
                            {item.index}
                          </span>
                        )}
                      </>
                    )}

                    {collapsed && typeof item.badge === 'number' && (
                      <span
                        className="absolute right-1.5 top-1.5 font-mono text-[9px] font-semibold leading-none tabular-nums text-[var(--sidebar-accent)]"
                        aria-hidden="true"
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* 3. User + preferences */}
      <SidebarNavUser collapsed={collapsed} onActionComplete={onCloseMobile} />
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Atelier Ink Rail */}
      <aside
        className={`sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-r border-[var(--sidebar-line)] bg-[var(--sidebar-bg)] transition-[width] duration-300 ease-out select-none lg:flex ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <button
          type="button"
          className="glass-backdrop anim-backdrop-in fixed inset-0 z-50 lg:hidden"
          onClick={onCloseMobile}
          aria-label="关闭导航菜单"
        />
      )}

      {/* Mobile Drawer Content */}
      <div
        className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-[var(--sidebar-line)] bg-[var(--sidebar-bg)] transition-transform duration-300 ease-out lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </div>
    </>
  );
};
