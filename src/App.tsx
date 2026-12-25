import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ClientLayout, AdminLayout, AuthLayout } from './layouts';
import {
  ExplorePage,
  LookbookCatalogPage,
  LookbookDetailPage,
  CharactersPage,
  StudioPage,
  DeliveriesPage,
  PromptLibraryPage,
  ImageAssetsPage,
  WorkspacePage,
  AdminOrdersPage,
  AdminSeriesPage,
  AdminRdLabPage,
  AdminTemplatesPage,
  AdminSandboxPage,
  AdminModelsPage,
  AdminAssetsPage,
  AdminAuditPage,
  LoginPage,
} from './pages';
import { ToastContainer } from './components/common/Toast';

/**
 * AppRouter selects the appropriate Layout and Page based on the current active view.
 * - Login renders inside AuthLayout (High-fashion split screen + Persona & Credential auth).
 * - Client pages render inside ClientLayout (Client Navbar + Page + Editorial Footer).
 * - Admin pages render inside AdminLayout (Structured Sidebar + Clean Admin Header + Workspace Main + Studio Status Bar).
 */
const AppRouter: React.FC = () => {
  const { currentView, isLoggedIn } = useApp();

  // Authentication View (Isolated Auth Layout, no admin sidebar or client navbar)
  if (currentView === 'login' || !isLoggedIn) {
    return (
      <AuthLayout>
        <LoginPage />
      </AuthLayout>
    );
  }

  const isAdminRoute = currentView.startsWith('admin') || currentView === 'admin';

  // Admin Workbench Views
  if (isAdminRoute) {
    return (
      <AdminLayout>
        {(currentView === 'admin-orders' || currentView === 'admin') && <AdminOrdersPage />}
        {currentView === 'admin-series' && <AdminSeriesPage />}
        {currentView === 'admin-rd-lab' && <AdminRdLabPage />}
        {currentView === 'admin-templates' && <AdminTemplatesPage />}
        {currentView === 'admin-sandbox' && <AdminSandboxPage />}
        {currentView === 'admin-models' && <AdminModelsPage />}
        {currentView === 'admin-assets' && <AdminAssetsPage />}
        {currentView === 'admin-audit' && <AdminAuditPage />}
      </AdminLayout>
    );
  }

  // Client Front-Facing Views
  return (
    <ClientLayout>
      {currentView === 'explore' && <ExplorePage />}
      {(currentView === 'models' || currentView === 'characters') && <CharactersPage />}
      {currentView === 'series' && <LookbookCatalogPage />}
      {currentView === 'series-detail' && <LookbookDetailPage />}
      {currentView === 'studio' && <StudioPage />}
      {currentView === 'deliveries' && <DeliveriesPage />}
      {currentView === 'prompts' && <PromptLibraryPage />}
      {currentView === 'images' && <ImageAssetsPage />}
      {currentView === 'workspace' && <WorkspacePage />}
    </ClientLayout>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
      <ToastContainer />
    </AppProvider>
  );
}
