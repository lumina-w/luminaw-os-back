'use client';

import { signIn } from 'next-auth/react';
import { useEffect, useState } from 'react';

import { registerAction } from '@/app/auth/actions';
import { FormNotice } from '@/components/auth/FormNotice';
import { useFormAction } from '@/components/useFormAction';
import Link, { useLocalizePath, useT } from '@/i18n/client';
import { fmt } from '@/i18n/format';
import { normalizeUsername } from '@/lib/utils';

type Props = {
  callbackUrl: string;
  /** Registro desde una invitación: el correo viene fijo. */
  invite?: { token: string; email: string };
};

export function RegisterForm({ callbackUrl, invite }: Props) {
  const a = useT().auth;
  const localize = useLocalizePath();
  const [state, onSubmit, pending] = useFormAction(registerAction);
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  // Con invitación la cuenta nace verificada: se inicia sesión de una.
  useEffect(() => {
    if (state.ok && state.email && invite) {
      setSigningIn(true);
      signIn('credentials', { email: state.email, password, callbackUrl: localize(callbackUrl) });
    }
  }, [state, invite, password, callbackUrl, localize]);

  if (state.ok && state.message) {
    return (
      <div className="auth__card">
        <FormNotice message={state.message} />
        <p style={{ fontSize: '14px' }}>
          {a.register.checkEmail}
        </p>
      </div>
    );
  }

  return (
    <form className="auth__card" onSubmit={onSubmit}>
      <FormNotice error={state.error} />
      {invite && <input type="hidden" name="invite" value={invite.token} />}
      <div className="field">
        <label className="field__label" htmlFor="name">
          {a.fields.name}
        </label>
        <input id="name" name="name" className="input" autoComplete="name" required maxLength={80} />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="username">
          {a.fields.username}
        </label>
        <input
          id="username"
          name="username"
          className="input input--mono"
          autoComplete="username"
          required
          value={username}
          onChange={(e) => setUsername(normalizeUsername(e.target.value))}
          maxLength={20}
        />
        <span className="field__hint">
          {fmt(a.register.usernameHint, {
            url: `blog.luminaw.co${localize(`/profile/${username || a.register.usernamePlaceholder}`)}`,
          })}
        </span>
      </div>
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
          defaultValue={invite?.email}
          readOnly={Boolean(invite)}
        />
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
          autoComplete="new-password"
          required
          minLength={10}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <span className="field__hint">{a.passwordHint}</span>
      </div>
      <button type="submit" className="btn-primary btn-block" disabled={pending || signingIn}>
        {signingIn ? a.register.signingIn : pending ? a.register.submitting : a.register.submit}
      </button>
      <span className="field__hint">
        {a.accept.creating} <Link href="/terms">{a.accept.terms}</Link> {a.accept.and}{' '}
        <Link href="/privacy">{a.accept.privacy}</Link>.
      </span>
    </form>
  );
}
