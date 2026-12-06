import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Field, Icon, Input, Notice, Text } from '@lumina-w/w-ui';
import { PasswordRecoveryDialog } from '../components/auth/PasswordRecoveryDialog';
import { AuthLayout } from '../components/layout/AuthLayout';
import { LoadingPage } from '../components/layout/LoadingPage';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError } from '../lib/api';

export function LoginPage() {
  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<'invalidCredentials' | 'signInLocked' | 'signInError' | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const canSubmit = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && password.length > 0;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const next = await login(email.trim(), password);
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
    <AuthLayout
      title={
        <>
          {t.auth.signInTitle.replace(/ OS$/, '')} <span className="w-tone--accent">OS</span>
        </>
      }
      description={t.auth.signInSubtitle}
    >
      {submitting && <LoadingPage />}
      <form onSubmit={handleSubmit} className="login-form grid gap-(--w-space-6)">
        {error && <Notice tone="danger">{t.auth[error]}</Notice>}
        <Field label={t.auth.email} required>
          {(control) => (
            <Input
              {...control}
              name="email"
              type="email"
              maxLength={254}
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          )}
        </Field>
        <Field label={t.auth.password} required>
          {(control) => (
            <div className="password-field" data-visible={showPassword}>
              <Input
                {...control}
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                className="password-field__toggle"
                aria-label={t.auth.showPassword}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                <Icon name="eye-slash" />
              </button>
            </div>
          )}
        </Field>
        <Button
          type="submit"
          icon="arrow-right"
          loading={submitting}
          disabled={!canSubmit}
          disabledReason={t.common.completeFields}
          loadingLabel={t.auth.signingIn}
          className="w-full"
        >
          {t.auth.signIn}
        </Button>
        <div className="flex flex-wrap items-center justify-center gap-(--w-space-2)">
          <Text as="span" variant="body-sm" tone="secondary">
            {t.auth.forgotPassword}
          </Text>
          <Button type="button" variant="tertiary" onClick={() => setRecovering(true)}>
            {t.auth.recoverPassword}
          </Button>
        </div>
      </form>
      <PasswordRecoveryDialog open={recovering} onClose={() => setRecovering(false)} />
    </AuthLayout>
  );
}
