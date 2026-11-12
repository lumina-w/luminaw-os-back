'use client';

import { signIn } from 'next-auth/react';
import { useEffect, useState } from 'react';

import { verifyEmailAction } from '@/app/auth/actions';
import { FormNotice } from '@/components/auth/FormNotice';
import { useFormAction } from '@/components/useFormAction';
import { useLocalizePath, useT } from '@/i18n/client';

export function VerifyForm({ token, email }: { token: string; email: string }) {
  const a = useT().auth;
  const localize = useLocalizePath();
  const [state, onSubmit, pending] = useFormAction(verifyEmailAction);
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (state.ok && state.email) signIn('credentials', { email: state.email, password, callbackUrl: localize('/') });
  }, [state, password, localize]);

  return (
    <form className="auth__card" onSubmit={onSubmit}>
      <FormNotice error={state.error} message={state.ok ? a.verify.done : undefined} />
      <input type="hidden" name="token" value={token} />
      <div className="field">
        <label className="field__label" htmlFor="email">
          {a.fields.email}
        </label>
        <input id="email" className="input" value={email} readOnly />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="password">
          {a.fields.password}
        </label>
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
        <span className="field__hint">{a.verify.passwordHint}</span>
      </div>
      <button type="submit" className="btn-primary btn-block" disabled={pending || state.ok}>
        {pending ? a.verify.submitting : a.verify.submit}
      </button>
    </form>
  );
}
