'use client';

import { signOut } from 'next-auth/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { changePasswordAction, sendPasswordCodeAction, updateProfileAction } from '@/app/me/actions';
import { LOCALES, LOCALE_LABEL, type Locale } from '@/i18n/config';
import { useLocalizePath, useT } from '@/i18n/client';
import { useToast } from '@/components/article/Toast';
import { Avatar } from '@/components/Avatar';
import { FormNotice } from '@/components/auth/FormNotice';
import { ImageUpload } from '@/components/ImageUpload';
import { Select } from '@/components/Select';
import { useFormAction } from '@/components/useFormAction';

type Profile = {
  name: string;
  username: string;
  headline: string | null;
  bio: string | null;
  avatar: string | null;
  links: { website?: string; linkedin?: string; github?: string; x?: string };
  locale: Locale;
};

export function ProfileForm({ profile }: { profile: Profile }) {
  const t = useT().account.profile;
  const [state, onSubmit, pending] = useFormAction(updateProfileAction);
  const [avatar, setAvatar] = useState(profile.avatar ?? '');
  const [uploadError, setUploadError] = useState('');
  const [uploaded, setUploaded] = useState(false);
  const [locale, setLocale] = useState<Locale>(profile.locale);
  const formRef = useRef<HTMLFormElement>(null);
  const baseline = useRef<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const { show, toast } = useToast();

  const snapshot = useCallback(() => {
    if (!formRef.current) return '';
    return JSON.stringify([...new FormData(formRef.current).entries()].map(([k, v]) => [k, typeof v === 'string' ? v : '']));
  }, []);
  const recompute = useCallback(() => {
    if (baseline.current !== null) setDirty(snapshot() !== baseline.current);
  }, [snapshot]);

  // Valores guardados: el botón solo se activa cuando algo cambia respecto a ellos.
  useEffect(() => {
    baseline.current = snapshot();
  }, [snapshot]);
  // La foto y el idioma viajan en inputs ocultos: se revisan al re-renderizar.
  useEffect(recompute, [avatar, locale, recompute]);

  // Al guardarse con éxito, esos valores pasan a ser los guardados y se avisa.
  useEffect(() => {
    if (!state.ok) return;
    baseline.current = snapshot();
    setDirty(false);
    if (state.message) show(state.message);
  }, [state, snapshot, show]);

  return (
    <form
      ref={formRef}
      className="panel form-grid"
      onInput={recompute}
      onSubmit={(e) => {
        setUploaded(false);
        onSubmit(e);
      }}
    >
      <div className="panel__head" style={{ marginBottom: 0 }}>
        <h2>{t.title}</h2>
      </div>
      <FormNotice
        error={uploadError || state.error}
        message={uploaded ? t.uploaded : state.message}
      />

      <div className="field">
        <label className="field__label" htmlFor="name">
          {t.name}
        </label>
        <input id="name" name="name" className="input" defaultValue={profile.name} required maxLength={80} />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="username">
          {t.username}
        </label>
        <input
          id="username"
          name="username"
          className="input input--mono"
          defaultValue={profile.username}
          required
          maxLength={20}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="headline">
          {t.headline}
        </label>
        <input
          id="headline"
          name="headline"
          className="input"
          defaultValue={profile.headline ?? ''}
          maxLength={80}
          placeholder={t.headlinePlaceholder}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="bio">
          {t.bio}
        </label>
        <textarea id="bio" name="bio" className="input" rows={4} defaultValue={profile.bio ?? ''} maxLength={600} />
      </div>
      <div className="field">
        <span className="field__label">{t.photo}</span>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
          <Avatar
            name={profile.name}
            initials={profile.name.trim().slice(0, 2).toUpperCase() || '?'}
            avatar={avatar || null}
            size="xl"
          />
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <ImageUpload
              kind="avatar"
              label={avatar ? t.changePhoto : t.uploadPhoto}
              onUploaded={(url) => {
                setAvatar(url);
                setUploaded(true);
                setUploadError('');
              }}
              onError={(message) => {
                setUploaded(false);
                setUploadError(message);
              }}
            />
            {avatar && (
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => {
                  setAvatar('');
                  setUploaded(false);
                }}
              >
                {t.removePhoto}
              </button>
            )}
          </div>
        </div>
        {/* Solo lo llena la subida: el server rechaza cualquier URL que no sea suya. */}
        <input type="hidden" name="avatar" value={avatar} />
        <span className="field__hint">{t.photoHint}</span>
      </div>
      {(['website', 'linkedin', 'github', 'x'] as const).map((key) => (
        <div className="field" key={key}>
          <label className="field__label" htmlFor={key}>
            {t[key]}
          </label>
          <input
            id={key}
            name={key}
            className="input"
            defaultValue={profile.links[key] ?? ''}
            placeholder={t.linkPlaceholder}
          />
        </div>
      ))}
      <div className="field">
        <label className="field__label" htmlFor="locale">
          {t.language}
        </label>
        <Select
          id="locale"
          name="locale"
          value={locale}
          onChange={(v) => setLocale(v as Locale)}
          options={LOCALES.map((l) => ({ value: l, label: LOCALE_LABEL[l] }))}
        />
        <span className="field__hint">{t.languageHint}</span>
      </div>
      <div className="form-actions">
        <button type="submit" className="btn-primary" disabled={pending || !dirty}>
          {pending ? t.saving : t.save}
        </button>
      </div>
      {toast}
    </form>
  );
}

export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const t = useT().account.password;
  const localize = useLocalizePath();
  const [state, onSubmit, pending] = useFormAction(changePasswordAction);
  const [codeState, onSendCode, sending] = useFormAction(sendPasswordCodeAction);

  // Cambiar la contraseña revoca todas las sesiones: se limpia la cookie y se
  // vuelve a iniciar sesión.
  useEffect(() => {
    if (state.signOut) void signOut({ callbackUrl: localize('/auth/signin?changed=1') });
  }, [state.signOut, localize]);

  const codeSent = Boolean(codeState.ok);
  return (
    <>
      {!hasPassword && (
        <form className="panel form-grid" onSubmit={onSendCode}>
          <div className="panel__head" style={{ marginBottom: 0 }}>
            <h2>{t.createTitle}</h2>
          </div>
          <p style={{ fontSize: '13.5px' }}>{t.createIntro}</p>
          <FormNotice error={codeState.error} message={codeState.message} />
          <div className="form-actions">
            <button type="submit" className="btn-secondary" disabled={sending}>
              {sending ? t.sending : codeSent ? t.sendAnother : t.sendCode}
            </button>
          </div>
        </form>
      )}
      {(hasPassword || codeSent) && (
        <form className="panel form-grid" onSubmit={onSubmit}>
          <div className="panel__head" style={{ marginBottom: 0 }}>
            <h2>{hasPassword ? t.title : t.codeTitle}</h2>
          </div>
          <FormNotice error={state.error} message={state.message} />
          {hasPassword ? (
            <div className="field">
              <label className="field__label" htmlFor="current">
                {t.current}
              </label>
              <input
                id="current"
                name="current"
                type="password"
                className="input"
                autoComplete="current-password"
                required
              />
            </div>
          ) : (
            <div className="field">
              <label className="field__label" htmlFor="code">
                {t.code}
              </label>
              <input
                id="code"
                name="code"
                className="input input--mono"
                autoComplete="one-time-code"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={12}
                required
              />
              <span className="field__hint">{t.codeHint}</span>
            </div>
          )}
          <div className="field">
            <label className="field__label" htmlFor="new-password">
              {t.next}
            </label>
            <input
              id="new-password"
              name="password"
              type="password"
              className="input"
              autoComplete="new-password"
              minLength={10}
              required
            />
            <span className="field__hint">{t.nextHint}</span>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn-secondary" disabled={pending}>
              {pending ? t.saving : t.save}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
