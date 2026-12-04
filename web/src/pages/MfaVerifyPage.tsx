import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Field, Form, Input } from '@lumina-w/w-ui';
import { AuthLayout } from '../components/layout/AuthLayout';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { AuthState } from '../types/api';

export function MfaVerifyPage() {
  const { setAuthState } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [token, setToken] = useState('');
  const [error, setError] = useState<'invalidCode' | 'verifyError' | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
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
      <Form
        onSubmit={handleSubmit}
        noValidate={false}
        submitLabel={t.auth.verify}
        pending={submitting}
        pendingLabel={t.auth.verifying}
      >
        <Field label={t.auth.codeLabel} error={error ? t.auth[error] : undefined} required>
          {(control) => (
            <Input
              {...control}
              name="token"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={token}
              onChange={(event) => setToken(event.target.value)}
            />
          )}
        </Field>
      </Form>
    </AuthLayout>
  );
}
