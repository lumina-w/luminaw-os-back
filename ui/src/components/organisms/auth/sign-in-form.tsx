'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Input, PasswordInput } from '@/components/atoms/form/form';
import { Field } from '@/components/molecules/field/field';
import { isEmail } from '@/components/organisms/auth/auth-utils';
import {
  SocialSignIn,
  type SocialProvider,
  type SocialSignInLabels,
} from '@/components/organisms/auth/social-sign-in';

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
  /** Why submit waits: a required field is still empty ("Fill in every required field"). */
  fillRequired: string;
  invalidEmail: string;
  /** Secondary button to the sign-up flow; shown with `onCreateAccount`. */
  createAccount?: string;
  /** Tertiary button to the password recovery flow; shown with `onForgotPassword`. */
  forgotPassword?: string;
}

export interface SignInValues {
  email: string;
  password: string;
}

export interface SignInFormProps {
  labels: SignInFormLabels;
  /** Optional identity providers above the form, icon buttons in equal columns. */
  providers?: readonly SocialProvider[];
  /** Accessible names and divider text of the providers; required with `providers`. */
  socialLabels?: SocialSignInLabels;
  onProvider?: (provider: SocialProvider) => void;
  /** The product reports the outcome in a toast, outside the form. */
  onSubmit: (values: SignInValues) => void;
  pending?: boolean;
  defaultEmail?: string;
  onCreateAccount?: () => void;
  onForgotPassword?: () => void;
}

/**
 * Email and password in one column, then the buttons stacked at full width: sign in (primary),
 * create an account (secondary) and forgot password (tertiary).
 */
export function SignInForm({
  labels,
  onSubmit,
  pending = false,
  providers = [],
  socialLabels,
  onProvider,
  defaultEmail = '',
  onCreateAccount,
  onForgotPassword,
}: SignInFormProps) {
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState('');
  const [checked, setChecked] = useState(false);

  const filled = Boolean(email.trim() && password);
  const emailError = checked && !isEmail(email) ? labels.invalidEmail : undefined;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!filled || pending) return;
    setChecked(true);
    if (!isEmail(email)) return;
    onSubmit({ email: email.trim(), password });
  }

  return (
    <form className="w-auth-form" noValidate onSubmit={submit}>
      {onProvider && socialLabels && (
        <SocialSignIn
          providers={providers}
          labels={socialLabels}
          onProvider={onProvider}
          busy={pending ? labels.pending : undefined}
        />
      )}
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
        <Field label={labels.password} placeholder={labels.passwordPlaceholder} required>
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
        <Button
          type="submit"
          icon="arrow-right"
          loading={pending}
          loadingLabel={labels.pending}
          disabled={!filled}
          disabledReason={labels.fillRequired}
        >
          {labels.submit}
        </Button>
        {onCreateAccount && labels.createAccount && (
          <Button type="button" variant="secondary" icon="user-plus" onClick={onCreateAccount}>
            {labels.createAccount}
          </Button>
        )}
        {onForgotPassword && labels.forgotPassword && (
          <Button type="button" variant="tertiary" onClick={onForgotPassword}>
            {labels.forgotPassword}
          </Button>
        )}
      </div>
    </form>
  );
}
