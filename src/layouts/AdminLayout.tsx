import React, { useState, useEffect, useRef } from 'react';
import { AdminSidebar } from '../components/admin/AdminSidebar';
import { AdminHeader } from '../components/admin/AdminHeader';
import { useApp } from '../context/AppContext';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const { currentView } = useApp();
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('visuna_admin_sidebar_collapsed');
      return saved === 'true';
    } catch {
      return false;
    }
  });

  const [mobileOpen, setMobileOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem('visuna_admin_sidebar_collapsed', String(collapsed));
    } catch {
      // ignore
    }
  }, [collapsed]);

  // 切换管理视图时回到顶部，避免沿用上一页的滚动位置导致页头被裁切
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [currentView]);

  const toggleCollapse = () => {
    setCollapsed((prev) => !prev);
  };

  return (
    <div className="relative isolate flex h-screen w-full overflow-hidden bg-background font-sans-ui text-foreground selection:bg-primary selection:text-primary-foreground">
      <AdminSidebar
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div
        ref={scrollRef}
        id="admin-scroll"
        className="relative z-10 flex h-screen min-w-0 flex-1 flex-col overflow-y-auto overflow-x-clip bg-background"
      >
        <AdminHeader
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
          onOpenMobile={() => setMobileOpen(true)}
        />

        <main
          key={currentView}
          className="anim-console-enter mx-auto w-full max-w-[1440px] min-w-0 flex-1 px-5 py-6 sm:px-8 lg:px-10 lg:pb-16 lg:pt-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
};
export default AdminLayout;
