import { pageLoaderTiming } from '@lumina-w/w-ui';
import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { LoadingPage } from './components/layout/LoadingPage';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ClientsPage } from './pages/ClientsPage';
import { DashboardPage } from './pages/DashboardPage';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { LoginPage } from './pages/LoginPage';
import { MfaSetupPage } from './pages/MfaSetupPage';
import { MfaVerifyPage } from './pages/MfaVerifyPage';
import { OpportunitiesPage } from './pages/OpportunitiesPage';
import { ProcessesPage } from './pages/ProcessesPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductsPage } from './pages/ProductsPage';
import { ProfilePage } from './pages/ProfilePage';
import { PublicCatalogPage } from './pages/PublicCatalogPage';
import { ServicesPage } from './pages/ServicesPage';
import { ToolsPage } from './pages/ToolsPage';

function ProtectedShell() {
  const { auth, loading } = useAuth();
  if (loading) {
    return <LoadingPage />;
  }
  if (!auth.authenticated) {
    return <Navigate to="/login" replace />;
  }
  if (!auth.mfa_verified) {
    return <Navigate to={auth.mfa_enrolled ? '/mfa/verify' : '/mfa/setup'} replace />;
  }
  return <AppShell />;
}

export function AppRoutes() {
  const { loading } = useAuth();
  const location = useLocation();
  const [navigating, setNavigating] = useState(false);

  useEffect(() => {
    const show = window.setTimeout(() => setNavigating(true), 0);
    const hide = window.setTimeout(() => setNavigating(false), pageLoaderTiming.minimum);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [location.pathname]);

  if (loading) return <LoadingPage />;

  return (
    <>
      <LoadingPage active={navigating} />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/mfa/setup" element={<MfaSetupPage />} />
        <Route path="/mfa/verify" element={<MfaVerifyPage />} />
        <Route element={<ProtectedShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:slug" element={<ProductDetailPage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/services/:slug" element={<ServicesPage />} />
          <Route path="/public-catalog" element={<PublicCatalogPage />} />
          <Route path="/clients" element={<ClientsPage />} />
          <Route path="/opportunities" element={<OpportunitiesPage />} />
          <Route path="/integrations" element={<IntegrationsPage />} />
          <Route path="/processes" element={<ProcessesPage />} />
          <Route path="/tools" element={<ToolsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
