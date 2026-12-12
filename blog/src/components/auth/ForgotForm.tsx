'use client';

import { forgotPasswordAction } from '@/app/auth/actions';
import { FormNotice } from '@/components/auth/FormNotice';
import { useFormAction } from '@/components/useFormAction';
import { useT } from '@/i18n/client';

export function ForgotForm() {
  const a = useT().auth;
  const [state, onSubmit, pending] = useFormAction(forgotPasswordAction);

  if (state.ok) {
    return (
      <div className="auth__card">
        <FormNotice message={state.message} />
      </div>
    );
  }

  return (
    <form className="auth__card" onSubmit={onSubmit}>
      <FormNotice error={state.error} />
      <div className="field">
        <label className="field__label" htmlFor="email">
          {a.fields.email}
        </label>
        <input id="email" name="email" type="email" className="input" autoComplete="email" required />
      </div>
      <button type="submit" className="btn-primary btn-block" disabled={pending}>
        {pending ? a.forgot.submitting : a.forgot.submit}
      </button>
    </form>
  );
}
