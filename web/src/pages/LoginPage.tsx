import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Field, Input, PasswordInput, Text } from '@lumina-w/w-ui';
import { Actions, PasswordResetForm } from '../components/auth/PasswordRecovery';
import { AuthLayout } from '../components/layout/AuthLayout';
import { LoadingPage } from '../components/layout/LoadingPage';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useToast } from '../contexts/ToastContext';
import { ApiError } from '../lib/api';

export function LoginPage() {
  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [view, setView] = useState<'signIn' | 'reset'>('signIn');
  const canSubmit = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && password.length > 0;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit || submitting) return;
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
        notify('warning', t.auth.signInFailedTitle, t.auth.signInLocked);
      } else if (err instanceof ApiError && err.status === 400) {
        notify('danger', t.auth.signInFailedTitle, t.auth.invalidCredentials);
      } else {
        notify('danger', t.auth.signInFailedTitle, t.auth.signInError);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (view === 'reset') {
    return (
      <AuthLayout
        title={t.auth.recovery.title}
        description={t.auth.recovery.description}
        width="compact"
      >
        <PasswordResetForm onBack={() => setView('signIn')} />
      </AuthLayout>
    );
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
      <form onSubmit={handleSubmit} className="grid gap-(--w-space-6)">
        <div className="grid gap-(--w-space-4) sm:grid-cols-2">
          <Field label={t.auth.email} placeholder={t.auth.recovery.placeholders.email} required>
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
          <Field label={t.auth.password} placeholder={t.auth.passwordPlaceholder} required>
            {(control) => (
              <PasswordInput
                {...control}
                name="password"
                autoComplete="current-password"
                revealLabel={t.auth.showPassword}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            )}
          </Field>
        </div>
        <Actions>
          <Button
            type="submit"
            icon="arrow-right"
            loading={submitting}
            disabled={!canSubmit}
            disabledReason={t.common.completeFields}
            loadingLabel={t.auth.signingIn}
          >
            {t.auth.signIn}
          </Button>
        </Actions>
        <div className="flex flex-wrap items-center justify-center gap-(--w-space-2)">
          <Text as="span" variant="body-sm" tone="secondary">
            {t.auth.forgotPassword}
          </Text>
          <Button type="button" variant="tertiary" onClick={() => setView('reset')}>
            {t.auth.recoverPassword}
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
