import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest, clearCsrfToken } from '../lib/api';
import type { AuthState } from '../types/api';

interface AuthContextValue {
  auth: AuthState;
  loading: boolean;
  refreshAuth: () => Promise<AuthState>;
  login: (username: string, password: string) => Promise<AuthState>;
  logout: () => Promise<void>;
  setAuthState: (next: AuthState) => void;
}

const DEFAULT_AUTH: AuthState = {
  authenticated: false,
  mfa_verified: false,
  mfa_enrolled: false,
  user: null,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>(DEFAULT_AUTH);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiRequest<AuthState>('/api/v1/auth/me/');
      setAuth(data);
      return data;
    } catch {
      setAuth(DEFAULT_AUTH);
      return DEFAULT_AUTH;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const login = useCallback(async (username: string, password: string) => {
    const data = await apiRequest<AuthState>('/api/v1/auth/login/', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    // Django rotates the CSRF cookie on login. Fetch a matching token before MFA.
    clearCsrfToken();
    setAuth(data);
    return data;
  }, []);

  const logout = useCallback(async () => {
    await apiRequest('/api/v1/auth/logout/', { method: 'POST' });
    clearCsrfToken();
    setAuth(DEFAULT_AUTH);
  }, []);

  return (
    <AuthContext.Provider
      value={{ auth, loading, refreshAuth, login, logout, setAuthState: setAuth }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
