import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Field, Input, Notice } from '@lumina-w/w-ui';
import { AuthLayout } from '../components/layout/AuthLayout';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { AuthState } from '../types/api';

export function MfaVerifyPage() {
  const { logout, setAuthState } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [token, setToken] = useState('');
  const [error, setError] = useState<'invalidCode' | 'verifyError' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const validCode = /^[0-9]{6}$/.test(token);

  async function handleSignOut() {
    setSigningOut(true);
    setSignOutFailed(false);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      setSignOutFailed(true);
    } finally {
      setSigningOut(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!validCode || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const next = await apiRequest<AuthState>('/api/v1/auth/mfa/verify/', {
        method: 'POST',
        body: JSON.stringify({ token }),
      });
      setAuthState(next);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400 ? 'invalidCode' : 'verifyError');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title={t.auth.mfaVerifyTitle} description={t.auth.mfaVerifySubtitle}>
      <form className="mfa-code-form" onSubmit={handleSubmit}>
        <Field
          label={t.auth.codeLabel}
          placeholder={t.auth.recovery.placeholders.code}
          error={error ? t.auth[error] : undefined}
          required
        >
          {(control) => (
            <div className="mfa-code-form__row">
              <Input
                {...control}
                name="token"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                value={token}
                onChange={(event) => setToken(event.target.value.replace(/[^0-9]/g, ''))}
              />
              <Button
                type="submit"
                icon="arrow-right"
                loading={submitting}
                disabled={!validCode}
                disabledReason={t.common.completeCode}
                loadingLabel={t.auth.verifying}
              >
                {t.auth.verify}
              </Button>
            </div>
          )}
        </Field>
      </form>
      {signOutFailed && <Notice tone="danger">{t.profile.signOutError}</Notice>}
      <Button
        type="button"
        variant="tertiary"
        className="justify-self-start"
        loading={signingOut}
        loadingLabel={t.profile.signingOut}
        onClick={handleSignOut}
      >
        {t.nav.signOut}
      </Button>
    </AuthLayout>
  );
}
