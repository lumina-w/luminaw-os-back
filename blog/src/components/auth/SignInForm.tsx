'use client';

import { signIn } from 'next-auth/react';
import { startTransition, useActionState, useState } from 'react';

import { resendVerificationAction, type FormState } from '@/app/auth/actions';
import { FormNotice } from '@/components/auth/FormNotice';
import Link, { useLocalizePath, useT } from '@/i18n/client';

type Props = { callbackUrl: string; initialEmail?: string; initialError?: string; initialMessage?: string };

export function SignInForm({ callbackUrl, initialEmail = '', initialError, initialMessage }: Props) {
  const a = useT().auth;
  const localize = useLocalizePath();
  const errors: Record<string, string> = a.errors;
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>(
    initialError ? (errors[initialError] ?? errors.Default) : undefined,
  );
  const [code, setCode] = useState<string | undefined>(initialError);
  const [pending, setPending] = useState(false);
  const [resendState, resend, resending] = useActionState<FormState, FormData>(resendVerificationAction, {});

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(undefined);
    const res = await signIn('credentials', { email, password, redirect: false, callbackUrl: localize(callbackUrl) });
    if (res?.ok && !res.error) {
      window.location.assign(res.url ?? localize(callbackUrl));
      return;
    }
    setPending(false);
    setCode(res?.error ?? 'Default');
    setError(errors[res?.error ?? 'Default'] ?? errors.Default);
  }

  return (
    <>
      <form className="auth__card" onSubmit={onSubmit} noValidate>
        <FormNotice error={error} message={!error ? initialMessage : undefined} />
        {code === 'EMAIL_NOT_VERIFIED' && !resendState.ok && (
          <button
            type="button"
            className="link-btn"
            disabled={resending}
            onClick={() => {
              const fd = new FormData();
              fd.set('email', email);
              startTransition(() => resend(fd));
            }}
            style={{ alignSelf: 'flex-start', fontSize: '13.5px' }}
          >
            {a.signin.resend}
          </button>
        )}
        {resendState.message && <FormNotice message={resendState.message} />}

        <div className="field">
          <label className="field__label" htmlFor="email">
            {a.fields.email}
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className="input"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <div className="auth__row">
            <label className="field__label" htmlFor="password">
              {a.fields.password}
            </label>
            <Link href="/auth/forgot" style={{ fontSize: '12.5px' }}>
              {a.signin.forgotLink}
            </Link>
          </div>
          <input
            id="password"
            name="password"
            type="password"
            className="input"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button type="submit" className="btn-primary btn-block" disabled={pending || !email || !password}>
          {pending ? a.signin.submitting : a.signin.submit}
        </button>
      </form>
    </>
  );
}
