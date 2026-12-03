import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@lumina-w/w-ui';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { AuthState } from '../types/api';

export function MfaVerifyPage() {
  const { setAuthState } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const next = await apiRequest<AuthState>('/api/v1/auth/mfa/verify/', {
        method: 'POST',
        body: JSON.stringify({ token }),
      });
      setAuthState(next);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Invalid verification code.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <h1 className="font-display text-lg font-bold text-fg">{t.auth.mfaVerifyTitle}</h1>
        <p className="mt-1 text-xs text-fg-muted">{t.auth.mfaVerifySubtitle}</p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="totp-verify" className="mb-1 block text-xs font-medium text-fg">
              {t.auth.codeLabel}
            </label>
            <input
              id="totp-verify"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="os-input font-mono tracking-widest"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            icon="shield-check"
            loading={submitting}
            loadingLabel={t.auth.verifying}
            className="w-full justify-center"
          >
            {t.auth.verify}
          </Button>
        </form>
      </div>
    </div>
  );
}
