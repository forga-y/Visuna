import React, { useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Navbar } from '../components/layout/Navbar';
import { Button } from '../components/ui';
import { useScrollReveal } from '../hooks/useScrollReveal';
import { Shield, ArrowRight } from 'lucide-react';

interface ClientLayoutProps {
  children: React.ReactNode;
}

/**
 * Aperture Atelier 客户端壳层：
 * - 通透画廊顶栏 + 大呼吸留白画布 + 静谧银盐暗房收尾落款。
 */
export const ClientLayout: React.FC<ClientLayoutProps> = ({ children }) => {
  const { currentView, setCurrentView, openLookbookCatalog, currentUser } = useApp();
  const isAdmin = currentUser.role === 'admin';
  useScrollReveal();

  const footerNavItems: Array<{
    id: string;
    label: string;
    isActive: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'explore',
      label: '展厅首页',
      isActive: currentView === 'explore',
      onClick: () => setCurrentView('explore'),
    },
    {
      id: 'series',
      label: '全部样册',
      isActive: currentView === 'series' || currentView === 'series-detail',
      onClick: () => openLookbookCatalog('all'),
    },
    {
      id: 'characters',
      label: '角色资产库',
      isActive: currentView === 'characters' || currentView === 'models',
      onClick: () => setCurrentView('characters'),
    },
    {
      id: 'studio',
      label: '预约拍摄定制',
      isActive: currentView === 'studio',
      onClick: () => setCurrentView('studio'),
    },
    {
      id: 'deliveries',
      label: '我的成片与工单',
      isActive: currentView === 'deliveries',
      onClick: () => setCurrentView('deliveries'),
    },
  ];

  // 视图切换平滑回顶
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [currentView]);

  return (
    <div className="relative isolate flex min-h-screen flex-col bg-background font-sans-ui text-foreground selection:bg-foreground selection:text-background">
      {/* Admin Preview Bar */}
      {isAdmin && (
        <div className="relative z-20 border-b border-border bg-secondary/75">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-6 py-2 sm:px-10 lg:px-14">
            <div className="flex min-w-0 items-center gap-2 text-xs text-foreground">
              <Shield className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
              <span className="truncate">
                当前正以<strong className="font-semibold">【工坊总监·陆准】</strong>管理员身份预览客户展厅
              </span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCurrentView('admin-orders')}
              className="ml-auto h-8"
            >
              <span>返回工坊总控台</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}

      <Navbar />

      <main key={currentView} className="relative z-10 w-full flex-1 anim-page-enter">
        {children}
      </main>

      {/* Editorial Chromatic Darkroom Colophon */}
      <footer
        className="relative z-10 mt-20 lg:mt-28"
        style={{ backgroundColor: 'var(--footer-bg)', color: 'var(--footer-fg)' }}
      >
        <div className="mx-auto max-w-[1400px] px-6 pb-12 pt-20 sm:px-10 lg:px-14 lg:pt-28">
          <div className="grid gap-14 lg:grid-cols-[1.15fr_0.85fr] lg:gap-20">
            <div className="space-y-6">
              <p
                className="font-serif-editorial text-sm italic tracking-[0.06em]"
                style={{ color: 'var(--footer-accent)' }}
              >
                Virtual Photography Atelier · Est. 2026
              </p>
              <p className="max-w-lg font-serif-editorial text-2xl leading-[1.45] sm:text-[1.7rem]">
                把喜欢的摄影美学与光线情绪，凝成可跨季延展的高定个人画册。
              </p>
              <p
                className="max-w-md text-xs leading-relaxed"
                style={{ color: 'var(--footer-muted)' }}
              >
                从预研室预设光影、骨相独立锚定到远、中、近三机位成套交付，每套作品附带完整光学参数归档。
              </p>
            </div>

            <div className="space-y-8 lg:justify-self-end">
              <div className="grid grid-cols-2 gap-x-12 gap-y-4 sm:grid-cols-3">
                {footerNavItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    className={`group inline-flex items-baseline gap-2.5 whitespace-nowrap text-left text-sm transition-opacity ${
                      item.isActive ? 'font-medium opacity-100' : 'opacity-65 hover:opacity-100'
                    }`}
                  >
                    <span
                      className="font-mono text-[10px] tabular-nums"
                      style={{ color: 'var(--footer-accent)' }}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>

              <div
                className="flex flex-wrap items-center gap-5 border-t pt-6"
                style={{ borderColor: 'var(--footer-border)' }}
              >
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setCurrentView('admin-orders')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium opacity-80 transition-opacity hover:opacity-100"
                  >
                    <Shield
                      className="h-3.5 w-3.5"
                      style={{ color: 'var(--footer-accent)' }}
                      aria-hidden="true"
                    />
                    <span>返回工坊总控</span>
                  </button>
                ) : (
                  <a
                    href="#login"
                    onClick={(e) => {
                      e.preventDefault();
                      setCurrentView('login');
                    }}
                    className="text-xs opacity-70 underline-offset-4 transition-opacity hover:underline hover:opacity-100"
                  >
                    切换身份
                  </a>
                )}
                <span className="font-mono text-[11px]" style={{ color: 'var(--footer-muted)' }}>
                  Shanghai · Paris · Tokyo
                </span>
              </div>
            </div>
          </div>

          <div
            className="mt-16 flex flex-col justify-between gap-4 border-t pt-8 sm:flex-row sm:items-end"
            style={{ borderColor: 'var(--footer-border)' }}
          >
            <div className="space-y-1.5">
              <span className="block font-sans-ui text-base font-medium tracking-[0.32em]">
                VISUNA
              </span>
              <span
                className="block font-serif-editorial text-xs italic"
                style={{ color: 'var(--footer-muted)' }}
              >
                Cyanotype Indigo · Cinnabar Seal · Archival Print
              </span>
            </div>
            <div
              className="flex flex-wrap gap-x-8 gap-y-1.5 font-mono text-[11px]"
              style={{ color: 'var(--footer-muted)' }}
            >
              <span>35 · 50 · 90mm 三机位成套</span>
              <span>骨相特征独立锚定</span>
              <span>光学参数证书归档</span>
            </div>
          </div>

          <div
            className="mt-6 flex flex-col gap-2 border-t pt-6 font-mono text-[11px] sm:flex-row sm:items-center sm:justify-between"
            style={{ borderColor: 'var(--footer-border)', color: 'var(--footer-muted)' }}
          >
            <span>&copy; 2026 Visuna Studio. All rights reserved.</span>
            <span>Bespoke AI Photography</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
export default ClientLayout;
