'use client';

import { useEffect } from 'react';

import { resetPasswordAction } from '@/app/auth/actions';
import { FormNotice } from '@/components/auth/FormNotice';
import { useFormAction } from '@/components/useFormAction';
import { useLocalizedRouter, useT } from '@/i18n/client';

export function ResetForm({ token }: { token: string }) {
  const a = useT().auth;
  const router = useLocalizedRouter();
  const [state, onSubmit, pending] = useFormAction(resetPasswordAction);

  useEffect(() => {
    if (state.ok && state.email) {
      router.push(`/auth/signin?reset=1&email=${encodeURIComponent(state.email)}`);
    }
  }, [state, router]);

  return (
    <form className="auth__card" onSubmit={onSubmit}>
      <FormNotice error={state.error} />
      <input type="hidden" name="token" value={token} />
      <div className="field">
        <label className="field__label" htmlFor="password">
          {a.fields.newPassword}
        </label>
        <input
          id="password"
          name="password"
          type="password"
          className="input"
          autoComplete="new-password"
          required
          minLength={10}
        />
        <span className="field__hint">{a.passwordHint}</span>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="confirm">
          {a.fields.confirmPassword}
        </label>
        <input id="confirm" name="confirm" type="password" className="input" autoComplete="new-password" required />
      </div>
      <button type="submit" className="btn-primary btn-block" disabled={pending || state.ok}>
        {pending ? a.reset.submitting : a.reset.submit}
      </button>
    </form>
  );
}
