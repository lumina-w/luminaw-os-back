import { LoadingPage } from '../components/layout/LoadingPage';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Code, Field, Figure, Input, Notice, Text } from '@lumina-w/w-ui';
import { AuthLayout } from '../components/layout/AuthLayout';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { AuthState, MfaSetupPayload } from '../types/api';

export function MfaSetupPage() {
  const { setAuthState } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [setup, setSetup] = useState<MfaSetupPayload | null>(null);
  const [setupFailed, setSetupFailed] = useState(false);
  const [token, setToken] = useState('');
  const [error, setError] = useState<'invalidCode' | 'verifyError' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const validCode = /^[0-9]{6}$/.test(token);

  useEffect(() => {
    let active = true;
    apiRequest<MfaSetupPayload>('/api/v1/auth/mfa/setup/')
      .then((data) => {
        if (active) setSetup(data);
      })
      .catch(() => {
        if (active) setSetupFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!validCode || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const next = await apiRequest<AuthState>('/api/v1/auth/mfa/setup/', {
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
    <AuthLayout title={t.auth.mfaSetupTitle} description={t.auth.mfaSetupSubtitle}>
      {setup ? (
        <>
          <div className="grid justify-items-center gap-(--w-space-3)">
            <Figure
              className="w-full bg-(--w-palette-white) sm:w-1/2"
              src={`data:image/svg+xml,${encodeURIComponent(setup.qr_svg)}`}
              alt={t.auth.mfaQrAlt}
              ratio="1/1"
              loading="eager"
            />
            <Text className="min-w-0 break-all">
              {t.auth.mfaManualKey} <Code>{setup.secret}</Code>
            </Text>
          </div>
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
        </>
      ) : setupFailed ? (
        <Notice tone="danger">{t.auth.mfaSetupError}</Notice>
      ) : (
        <LoadingPage />
      )}
    </AuthLayout>
  );
}
