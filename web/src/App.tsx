import { pageLoaderTiming } from '@lumina-w/w-ui';
import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { LoadingPage } from '@/components/layout/LoadingPage';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { LanguageProvider, useLanguage } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { ModulePage } from '@/components/layout/ModulePage';
import { legacyRedirects, modules } from '@/navigation';
import { AccountStatusPage } from '@/pages/AccountStatusPage';
import { InvitePage } from '@/pages/InvitePage';
import { LoginPage } from '@/pages/LoginPage';
import { MfaSetupPage } from '@/pages/MfaSetupPage';
import { MfaVerifyPage } from '@/pages/MfaVerifyPage';
import { ProductDetailPage } from '@/pages/ProductDetailPage';
import { HandbookPage } from '@/pages/HandbookPage';
import { ProfilePage } from '@/pages/ProfilePage';

function ProtectedShell() {
  const { auth, loading } = useAuth();
  const { setLocale } = useLanguage();
  const savedLanguage = auth.user?.language;

  // The language saved in the profile follows the person to every browser.
  useEffect(() => {
    if (savedLanguage) setLocale(savedLanguage);
  }, [savedLanguage, setLocale]);
  if (loading) {
    return <LoadingPage />;
  }
  if (!auth.authenticated) {
    return <Navigate to="/login" replace />;
  }
  if (!auth.mfa_verified) {
    return <Navigate to={auth.mfa_enrolled ? '/mfa/verify' : '/mfa/setup'} replace />;
  }
  const status = auth.user?.account_status;
  if (status === 'pending' || status === 'rejected' || status === 'suspended') {
    return <AccountStatusPage status={status} />;
  }
  return <AppShell />;
}

/**
 * The two-factor pages only make sense for a signed-in session that still owes a code. A tab left
 * on one after the session ended (or after the account changed) would post the code without a
 * session and get a 403, so each page sends the person where their session actually stands.
 */
function MfaGate({ step }: { step: 'setup' | 'verify' }) {
  const { auth } = useAuth();
  if (!auth.authenticated) return <Navigate to="/login" replace />;
  if (auth.mfa_verified) return <Navigate to="/" replace />;
  const due = auth.mfa_enrolled ? 'verify' : 'setup';
  if (step !== due) return <Navigate to={`/mfa/${due}`} replace />;
  return step === 'setup' ? <MfaSetupPage /> : <MfaVerifyPage />;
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
        <Route path="/mfa/setup" element={<MfaGate step="setup" />} />
        <Route path="/mfa/verify" element={<MfaGate step="verify" />} />
        <Route path="/invite/:token" element={<InvitePage />} />
        <Route element={<ProtectedShell />}>
          {modules.flatMap((module) =>
            [module.path, ...(module.tabs ?? []).map((tab) => tab.path)]
              .filter((path, index, paths) => paths.indexOf(path) === index)
              .map((path) => (
                <Route
                  key={path}
                  path={path}
                  element={<ModulePage key={module.key} moduleKey={module.key} />}
                />
              )),
          )}
          <Route path="/services/:slug" element={<ModulePage moduleKey="products" />} />
          <Route path="/products/:slug" element={<ProductDetailPage />} />
          {Object.entries(legacyRedirects).map(([from, to]) => (
            <Route key={from} path={from} element={<Navigate to={to} replace />} />
          ))}
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/handbook" element={<HandbookPage />} />
          <Route path="/handbook/:slug" element={<HandbookPage />} />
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
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
