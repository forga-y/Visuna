import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { UserProfileMenu } from '../common/UserProfileMenu';

/**
 * Aperture Atelier 客户端顶栏：
 * - 严格三区结构：[品牌字标] — [4 个单行文字导航] — [主操作按钮 + 账号菜单]
 * - 通透画廊吸顶（静止时无压迫感边框，滚动后显露发丝线分割）。
 */
export const Navbar: React.FC = () => {
  const { currentView, setCurrentView, openLookbookCatalog, openStudioWithAssets } = useApp();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [currentView]);

  const navLinks: Array<{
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
      id: 'deliveries',
      label: '我的成片',
      isActive: currentView === 'deliveries',
      onClick: () => setCurrentView('deliveries'),
    },
  ];

  const handleBookStudio = () => {
    setMobileMenuOpen(false);
    openStudioWithAssets({});
  };

  const isStudioActive = currentView === 'studio';

  return (
    <header
      className={`sticky top-0 z-40 w-full bg-background/90 backdrop-blur-md transition-[border-color,background-color] duration-300 ${
        isScrolled ? 'border-b border-border' : 'border-b border-border-subtle'
      }`}
    >
      <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-8 px-6 sm:px-10 lg:h-16 lg:px-14">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => setCurrentView('explore')}
          className="shrink-0 whitespace-nowrap font-sans-ui text-[15px] font-medium leading-none tracking-[0.34em] text-foreground transition-colors duration-200 hover:text-brand-strong"
          aria-label="返回展厅首页"
        >
          VISUNA
        </button>

        {/* Zone 2: Clean Single-line Gallery Navigation */}
        <nav aria-label="主导航" className="hidden h-full items-center gap-10 lg:flex">
          {navLinks.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.isActive ? 'page' : undefined}
              className={`relative flex h-full shrink-0 items-center whitespace-nowrap text-[13px] tracking-[0.02em] transition-colors duration-200 ${
                item.isActive
                  ? 'font-medium text-foreground'
                  : 'font-normal text-muted-foreground hover:text-foreground'
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`absolute inset-x-0 bottom-0 h-[1.5px] origin-left bg-brand transition-transform duration-300 ease-out ${
                  item.isActive ? 'scale-x-100' : 'scale-x-0'
                }`}
                aria-hidden="true"
              />
            </button>
          ))}
        </nav>

        {/* Zone 3: Primary CTA + User Trigger */}
        <div className="flex shrink-0 items-center gap-3.5">
          <button
            type="button"
            onClick={handleBookStudio}
            className={`hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[2px] px-4.5 text-xs font-medium tracking-[0.02em] transition-colors duration-200 anim-press sm:inline-flex ${
              isStudioActive
                ? 'border border-foreground bg-secondary text-foreground'
                : 'bg-primary text-primary-foreground hover:bg-primary-hover'
            }`}
          >
            <span>预约拍摄</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <UserProfileMenu />

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? '关闭导航菜单' : '打开导航菜单'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] border border-border bg-card text-foreground transition-colors hover:bg-secondary lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="移动端导航"
          className="border-t border-border bg-background px-6 py-5 lg:hidden anim-page-enter"
        >
          <div className="flex flex-col divide-y divide-border">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  item.onClick();
                }}
                aria-current={item.isActive ? 'page' : undefined}
                className={`flex items-center justify-between py-4 text-left text-sm transition-colors ${
                  item.isActive
                    ? 'font-medium text-foreground'
                    : 'font-normal text-muted-foreground hover:text-foreground'
                }`}
              >
                <span>{item.label}</span>
                {item.isActive && (
                  <span className="font-mono text-[11px] text-brand-strong">当前</span>
                )}
              </button>
            ))}
          </div>
          <div className="mt-4 border-t border-border pt-4">
            <button
              type="button"
              onClick={handleBookStudio}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-[2px] bg-primary text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
            >
              <span>预约拍摄定制</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}
    </header>
  );
};
