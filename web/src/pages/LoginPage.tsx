import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Field, Form, Input, Notice } from '@lumina-w/w-ui';
import { AuthLayout } from '../components/layout/AuthLayout';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError } from '../lib/api';

export function LoginPage() {
  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<'invalidCredentials' | 'signInLocked' | 'signInError' | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const next = await login(username, password);
      if (next.mfa_verified) {
        navigate('/', { replace: true });
      } else if (next.mfa_enrolled) {
        navigate('/mfa/verify', { replace: true });
      } else {
        navigate('/mfa/setup', { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setError('signInLocked');
      } else if (err instanceof ApiError && err.status === 400) {
        setError('invalidCredentials');
      } else {
        setError('signInError');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title={t.auth.signInTitle} description={t.auth.signInSubtitle}>
      <Form
        onSubmit={handleSubmit}
        noValidate={false}
        submitLabel={t.auth.signIn}
        pending={submitting}
        pendingLabel={t.auth.signingIn}
      >
        {error && <Notice tone="danger">{t.auth[error]}</Notice>}
        <Field label={t.auth.username} required>
          {(control) => (
            <Input
              {...control}
              name="username"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
          )}
        </Field>
        <Field label={t.auth.password} required>
          {(control) => (
            <Input
              {...control}
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
        </Field>
      </Form>
    </AuthLayout>
  );
}
