'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Input, PasswordInput } from '@/components/atoms/form/form';
import { Field } from '@/components/molecules/field/field';
import { Notice } from '@/components/molecules/notice/notice';
import { isEmail } from '@/components/organisms/auth/auth-utils';

export interface SignInFormLabels {
  email: string;
  emailPlaceholder: string;
  password: string;
  passwordPlaceholder: string;
  /** Accessible name of the show password toggle. */
  revealPassword: string;
  submit: string;
  /** Names the state while signing in ("Signing in"). */
  pending: string;
  /** Under an empty field. */
  required: string;
  invalidEmail: string;
  /** Link to the password recovery flow; shown with `onForgotPassword`. */
  forgotPassword?: string;
  /** Link to the sign-up flow; shown with `onCreateAccount`. */
  createAccount?: string;
}

export interface SignInValues {
  email: string;
  password: string;
}

export interface SignInFormProps {
  labels: SignInFormLabels;
  onSubmit: (values: SignInValues) => void;
  pending?: boolean;
  /** Outcome of the last attempt. Leave it empty when the product reports it in a toast. */
  error?: ReactNode;
  defaultEmail?: string;
  onForgotPassword?: () => void;
  onCreateAccount?: () => void;
}

/** Email and password in one column; a wrong pair never says which of the two failed. */
export function SignInForm({
  labels,
  onSubmit,
  pending = false,
  error,
  defaultEmail = '',
  onForgotPassword,
  onCreateAccount,
}: SignInFormProps) {
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState('');
  const [checked, setChecked] = useState(false);

  const emailError = !checked
    ? undefined
    : !email.trim()
      ? labels.required
      : !isEmail(email)
        ? labels.invalidEmail
        : undefined;
  const passwordError = checked && !password ? labels.required : undefined;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(true);
    if (pending || !isEmail(email) || !password) return;
    onSubmit({ email: email.trim(), password });
  }

  return (
    <form className="w-auth-form" noValidate onSubmit={submit}>
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="w-auth-form__fields">
        <Field
          label={labels.email}
          placeholder={labels.emailPlaceholder}
          error={emailError}
          required
        >
          {(control) => (
            <Input
              {...control}
              type="email"
              name="email"
              autoComplete="username"
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value.replace(/\s/g, ''))}
            />
          )}
        </Field>
        <Field
          label={labels.password}
          placeholder={labels.passwordPlaceholder}
          error={passwordError}
          required
        >
          {(control) => (
            <PasswordInput
              {...control}
              name="password"
              autoComplete="current-password"
              revealLabel={labels.revealPassword}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
        </Field>
      </div>
      <div className="w-auth-actions">
        <Button type="submit" icon="arrow-right" loading={pending} loadingLabel={labels.pending}>
          {labels.submit}
        </Button>
      </div>
      {((onForgotPassword && labels.forgotPassword) ||
        (onCreateAccount && labels.createAccount)) && (
        <div className="w-auth-links">
          {onForgotPassword && labels.forgotPassword && (
            <Button type="button" variant="tertiary" onClick={onForgotPassword}>
              {labels.forgotPassword}
            </Button>
          )}
          {onCreateAccount && labels.createAccount && (
            <Button type="button" variant="tertiary" onClick={onCreateAccount}>
              {labels.createAccount}
            </Button>
          )}
        </div>
      )}
    </form>
  );
}
