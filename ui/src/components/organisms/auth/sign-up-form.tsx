'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Checkbox, ErrorText, Input, PasswordInput } from '@/components/atoms/form/form';
import { Field } from '@/components/molecules/field/field';
import { Notice } from '@/components/molecules/notice/notice';
import { isEmail } from '@/components/organisms/auth/auth-utils';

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
  required: string;
  invalidEmail: string;
  passwordTooShort: (minLength: number) => string;
  passwordMismatch: string;
  /** Under the terms checkbox when it is left unticked. */
  termsRequired: string;
  /** Link back to sign in; shown with `onSignIn`. */
  signIn?: string;
}

export interface SignUpValues {
  name: string;
  email: string;
  password: string;
}

export interface SignUpFormProps {
  labels: SignUpFormLabels;
  onSubmit: (values: SignUpValues) => void;
  /** Shortest password accepted; keep it equal to the auth server's own rule. */
  minPasswordLength?: number;
  /** Text of a required consent checkbox, with its links ("I accept the terms"). */
  terms?: ReactNode;
  pending?: boolean;
  error?: ReactNode;
  onSignIn?: () => void;
}

/** Name, email and a password typed twice, plus the consent the product asks for. */
export function SignUpForm({
  labels,
  onSubmit,
  minPasswordLength = 12,
  terms,
  pending = false,
  error,
  onSignIn,
}: SignUpFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [checked, setChecked] = useState(false);

  const errors = {
    name: !name.trim() ? labels.required : undefined,
    email: !email.trim() ? labels.required : !isEmail(email) ? labels.invalidEmail : undefined,
    password: !password
      ? labels.required
      : password.length < minPasswordLength
        ? labels.passwordTooShort(minPasswordLength)
        : undefined,
    confirm: !confirm
      ? labels.required
      : confirm !== password
        ? labels.passwordMismatch
        : undefined,
    terms: terms && !accepted ? labels.termsRequired : undefined,
  };
  const shown = (key: keyof typeof errors) => (checked ? errors[key] : undefined);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(true);
    if (pending || Object.values(errors).some(Boolean)) return;
    onSubmit({ name: name.trim(), email: email.trim(), password });
  }

  return (
    <form className="w-auth-form" noValidate onSubmit={submit}>
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="w-auth-form__fields">
        <Field
          label={labels.name}
          placeholder={labels.namePlaceholder}
          error={shown('name')}
          required
        >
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
        <div className="w-auth-columns">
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
        </div>
        {terms && (
          <div className="w-auth-form__consent">
            <Checkbox
              name="terms"
              checked={accepted}
              invalid={Boolean(shown('terms'))}
              aria-describedby={shown('terms') ? 'w-sign-up-terms-error' : undefined}
              onChange={(event) => setAccepted(event.target.checked)}
            >
              {terms}
            </Checkbox>
            {shown('terms') && <ErrorText id="w-sign-up-terms-error">{shown('terms')}</ErrorText>}
          </div>
        )}
      </div>
      <div className="w-auth-actions">
        <Button type="submit" icon="user-plus" loading={pending} loadingLabel={labels.pending}>
          {labels.submit}
        </Button>
      </div>
      {onSignIn && labels.signIn && (
        <div className="w-auth-links">
          <Button type="button" variant="tertiary" onClick={onSignIn}>
            {labels.signIn}
          </Button>
        </div>
      )}
    </form>
  );
}
