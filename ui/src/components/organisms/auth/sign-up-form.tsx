'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Checkbox, Input, PasswordInput } from '@/components/atoms/form/form';
import { Field } from '@/components/molecules/field/field';
import { isEmail } from '@/components/organisms/auth/auth-utils';
import {
  SocialSignIn,
  type SocialProvider,
  type SocialSignInLabels,
} from '@/components/organisms/auth/social-sign-in';

export interface SignUpFormLabels {
  name: string;
  namePlaceholder: string;
  email: string;
  emailPlaceholder: string;
  password: string;
  passwordPlaceholder: string;
  /** Under the password: the rule it must meet ("At least 12 characters"). */
  passwordHelper: (minLength: number) => string;
  confirmPassword: string;
  confirmPasswordPlaceholder: string;
  revealPassword: string;
  submit: string;
  pending: string;
  /** Why submit waits: a required field is empty or the terms are unticked. */
  fillRequired: string;
  invalidEmail: string;
  passwordTooShort: (minLength: number) => string;
  passwordMismatch: string;
  /** Tertiary button back to sign in; shown with `onSignIn`. */
  signIn?: string;
}

export interface SignUpValues {
  name: string;
  email: string;
  password: string;
}

export interface SignUpFormProps {
  labels: SignUpFormLabels;
  /** Optional identity providers above the form, icon buttons in equal columns. */
  providers?: readonly SocialProvider[];
  /** Accessible names and divider text of the providers; required with `providers`. */
  socialLabels?: SocialSignInLabels;
  onProvider?: (provider: SocialProvider) => void;
  /** The product reports the outcome in a toast, outside the form. */
  onSubmit: (values: SignUpValues) => void;
  /** Shortest password accepted; keep it equal to the auth server's own rule. */
  minPasswordLength?: number;
  /** Text of a required consent checkbox, with its links ("I accept the terms"). */
  terms?: ReactNode;
  pending?: boolean;
  onSignIn?: () => void;
}

/**
 * Name and email, then the password typed twice, in two columns (one below the small
 * breakpoint), the consent the product asks for, and the buttons stacked at full width.
 */
export function SignUpForm({
  labels,
  onSubmit,
  minPasswordLength = 12,
  terms,
  pending = false,
  onSignIn,
  providers = [],
  socialLabels,
  onProvider,
}: SignUpFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [checked, setChecked] = useState(false);

  const filled = Boolean(
    name.trim() && email.trim() && password && confirm && (!terms || accepted),
  );
  const errors = {
    email: !isEmail(email) ? labels.invalidEmail : undefined,
    password:
      password.length < minPasswordLength ? labels.passwordTooShort(minPasswordLength) : undefined,
    confirm: confirm !== password ? labels.passwordMismatch : undefined,
  };
  const shown = (key: keyof typeof errors) => (checked ? errors[key] : undefined);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!filled || pending) return;
    setChecked(true);
    if (Object.values(errors).some(Boolean)) return;
    onSubmit({ name: name.trim(), email: email.trim(), password });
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
      <div className="w-auth-grid">
        <Field label={labels.name} placeholder={labels.namePlaceholder} required>
          {(control) => (
            <Input
              {...control}
              name="name"
              autoComplete="name"
              maxLength={150}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </Field>
        <Field
          label={labels.email}
          placeholder={labels.emailPlaceholder}
          error={shown('email')}
          required
        >
          {(control) => (
            <Input
              {...control}
              type="email"
              name="email"
              autoComplete="email"
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value.replace(/\s/g, ''))}
            />
          )}
        </Field>
        <Field
          label={labels.password}
          placeholder={labels.passwordPlaceholder}
          helper={labels.passwordHelper(minPasswordLength)}
          error={shown('password')}
          required
        >
          {(control) => (
            <PasswordInput
              {...control}
              name="new-password"
              autoComplete="new-password"
              revealLabel={labels.revealPassword}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
        </Field>
        <Field
          label={labels.confirmPassword}
          placeholder={labels.confirmPasswordPlaceholder}
          error={shown('confirm')}
          required
        >
          {(control) => (
            <PasswordInput
              {...control}
              name="confirm-password"
              autoComplete="new-password"
              revealLabel={labels.revealPassword}
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />
          )}
        </Field>
        {terms && (
          <div className="w-auth-grid__wide">
            <Checkbox
              name="terms"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
            >
              {terms}
            </Checkbox>
          </div>
        )}
      </div>
      <div className="w-auth-actions">
        <Button
          type="submit"
          icon="user-plus"
          loading={pending}
          loadingLabel={labels.pending}
          disabled={!filled}
          disabledReason={labels.fillRequired}
        >
          {labels.submit}
        </Button>
        {onSignIn && labels.signIn && (
          <Button type="button" variant="tertiary" onClick={onSignIn}>
            {labels.signIn}
          </Button>
        )}
      </div>
    </form>
  );
}
