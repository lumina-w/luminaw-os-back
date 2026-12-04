import { useState, type FormEvent, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  Field,
  FileUpload,
  Heading,
  Input,
  Notice,
  Text,
} from '@lumina-w/w-ui';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { AuthState } from '../types/api';

const CODE_PATTERN = /^[0-9]{6}$/;

type Outcome = { tone: 'success' | 'danger'; message: string } | null;

/** The first message the API gave for `field`, if any. */
function fieldError(error: unknown, field: string): string | undefined {
  if (!(error instanceof ApiError) || !error.payload || typeof error.payload !== 'object') {
    return undefined;
  }
  const value = (error.payload as Record<string, unknown>)[field];
  return Array.isArray(value) ? value.join(' ') : undefined;
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>
        <Text as="span" variant="caption" tone="secondary">
          {label}
        </Text>
      </dt>
      <dd>
        <Text as="span" variant="body-sm">
          {children}
        </Text>
      </dd>
    </div>
  );
}

function CodeField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (next: string) => void;
  error?: string;
}) {
  const { t } = useLanguage();
  return (
    <Field label={t.profile.code} helper={t.profile.codeHint} error={error} required>
      {(control) => (
        <Input
          {...control}
          name="token"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/[^0-9]/g, ''))}
        />
      )}
    </Field>
  );
}

export function ProfilePage() {
  const { auth, logout, setAuthState } = useAuth();
  const { locale, t } = useLanguage();
  const p = t.profile;
  const navigate = useNavigate();
  const location = useLocation();
  const user = auth.user;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });

  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(
    Boolean((location.state as { signOutFailed?: boolean } | null)?.signOutFailed),
  );

  const [photoBusy, setPhotoBusy] = useState<'upload' | 'remove' | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [firstName, setFirstName] = useState(user?.first_name ?? '');
  const [lastName, setLastName] = useState(user?.last_name ?? '');
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<unknown>(null);
  const [nameOutcome, setNameOutcome] = useState<Outcome>(null);

  const [email, setEmail] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailError, setEmailError] = useState<unknown>(null);
  const [emailOutcome, setEmailOutcome] = useState<Outcome>(null);

  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [passwordCode, setPasswordCode] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<unknown>(null);
  const [passwordOutcome, setPasswordOutcome] = useState<Outcome>(null);

  if (!user) return null;

  const name = user.full_name || user.username;
  const role = t.profile.roles[user.role ?? 'user'];
  const nameChanged = firstName.trim() !== user.first_name || lastName.trim() !== user.last_name;
  const mismatch = confirmation !== '' && password !== confirmation;

  function failure(error: unknown, fallback: string, fields: string[]): Outcome {
    if (fieldError(error, 'token')) return null;
    if (fields.some((field) => fieldError(error, field))) return null;
    return { tone: 'danger', message: error instanceof ApiError ? error.message : fallback };
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSignOutFailed(false);
    setSigningOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      setSignOutFailed(true);
    } finally {
      setSigningOut(false);
    }
  }

  async function uploadPhoto(files: File[]) {
    const file = files[0];
    if (!file || photoBusy) return;
    setPhotoError(null);
    setPhotoBusy('upload');
    const body = new FormData();
    body.append('photo', file);
    try {
      setAuthState(await apiRequest<AuthState>('/api/v1/profile/photo/', { method: 'PUT', body }));
    } catch (error) {
      setPhotoError(fieldError(error, 'photo') ?? p.photoError);
    } finally {
      setPhotoBusy(null);
    }
  }

  async function removePhoto() {
    if (photoBusy) return;
    setPhotoError(null);
    setPhotoBusy('remove');
    try {
      setAuthState(await apiRequest<AuthState>('/api/v1/profile/photo/', { method: 'DELETE' }));
    } catch {
      setPhotoError(p.photoError);
    } finally {
      setPhotoBusy(null);
    }
  }

  async function saveName(event: FormEvent) {
    event.preventDefault();
    if (!nameChanged || savingName) return;
    setNameError(null);
    setNameOutcome(null);
    setSavingName(true);
    try {
      const next = await apiRequest<AuthState>('/api/v1/profile/', {
        method: 'PATCH',
        body: JSON.stringify({ first_name: firstName.trim(), last_name: lastName.trim() }),
      });
      setAuthState(next);
      setNameOutcome({ tone: 'success', message: p.saved });
    } catch (error) {
      setNameError(error);
      setNameOutcome(failure(error, p.saveError, ['first_name', 'last_name']));
    } finally {
      setSavingName(false);
    }
  }

  async function saveEmail(event: FormEvent) {
    event.preventDefault();
    if (!email.trim() || !CODE_PATTERN.test(emailCode) || savingEmail) return;
    setEmailError(null);
    setEmailOutcome(null);
    setSavingEmail(true);
    try {
      const next = await apiRequest<AuthState>('/api/v1/profile/', {
        method: 'PATCH',
        body: JSON.stringify({ email: email.trim(), token: emailCode }),
      });
      setAuthState(next);
      setEmail('');
      setEmailOutcome({ tone: 'success', message: p.emailUpdated });
    } catch (error) {
      setEmailError(error);
      setEmailOutcome(failure(error, p.saveError, ['email']));
    } finally {
      setEmailCode('');
      setSavingEmail(false);
    }
  }

  async function savePassword(event: FormEvent) {
    event.preventDefault();
    if (!password || mismatch || !CODE_PATTERN.test(passwordCode) || savingPassword) return;
    setPasswordError(null);
    setPasswordOutcome(null);
    setSavingPassword(true);
    try {
      const next = await apiRequest<AuthState>('/api/v1/profile/password/', {
        method: 'POST',
        body: JSON.stringify({ new_password: password, token: passwordCode }),
      });
      setAuthState(next);
      setPassword('');
      setConfirmation('');
      setPasswordOutcome({ tone: 'success', message: p.passwordUpdated });
    } catch (error) {
      setPasswordError(error);
      setPasswordOutcome(failure(error, p.saveError, ['new_password']));
    } finally {
      setPasswordCode('');
      setSavingPassword(false);
    }
  }

  const codeError = (error: unknown) => (fieldError(error, 'token') ? p.invalidCode : undefined);

  return (
    <div className="mx-auto grid w-full max-w-(--w-breakpoint-md) gap-(--w-space-6)">
      <Card className="grid gap-(--w-space-6) wrap-anywhere">
        <div className="flex flex-wrap items-center gap-(--w-space-4)">
          {user.photo_url ? (
            <Avatar src={user.photo_url} alt={name} name={name} size="xl" />
          ) : (
            <Avatar name={name} size="xl" />
          )}
          <div className="grid min-w-0 justify-items-start gap-(--w-space-2)">
            <Heading level={2} variant="heading-sm">
              {name}
            </Heading>
            <Text variant="body-sm" tone="secondary">
              {user.email || user.username}
            </Text>
            <Badge>{role}</Badge>
          </div>
        </div>

        <div className="grid gap-(--w-space-3)">
          <FileUpload
            label={p.photo}
            name="photo"
            accept="image/jpeg,image/png,image/webp"
            hint={photoBusy === 'upload' ? p.uploadingPhoto : p.photoHint}
            onFiles={uploadPhoto}
          />
          {photoError && <Notice tone="danger">{photoError}</Notice>}
          {user.photo_url && (
            <Button
              type="button"
              variant="tertiary"
              className="justify-self-start"
              loading={photoBusy === 'remove'}
              loadingLabel={p.removingPhoto}
              onClick={removePhoto}
            >
              {p.removePhoto}
            </Button>
          )}
        </div>

        <Divider />

        <dl className="grid gap-(--w-space-4) sm:grid-cols-2">
          <Detail label={p.username}>{user.username}</Detail>
          <Detail label={p.role}>
            {role}
            <Text as="span" variant="caption" tone="secondary" className="block">
              {p.roleHint}
            </Text>
          </Detail>
          <Detail label={p.sections}>
            {user.sections.map((section) => t.people.sectionNames[section]).join(', ') || '-'}
          </Detail>
          <Detail label={p.twoFactor}>{auth.mfa_enrolled ? p.twoFactorOn : '-'}</Detail>
          {user.date_joined && (
            <Detail label={p.memberSince}>{dates.format(new Date(user.date_joined))}</Detail>
          )}
          {user.last_login !== undefined && (
            <Detail label={p.lastLogin}>
              {user.last_login ? dates.format(new Date(user.last_login)) : p.never}
            </Detail>
          )}
        </dl>
      </Card>

      <Card className="grid gap-(--w-space-4)">
        <Heading level={2} variant="heading-sm">
          {p.details}
        </Heading>
        <form className="grid gap-(--w-space-4)" onSubmit={saveName}>
          <div className="grid gap-(--w-space-4) sm:grid-cols-2">
            <Field label={p.firstName} error={fieldError(nameError, 'first_name')} required>
              {(control) => (
                <Input
                  {...control}
                  name="first_name"
                  autoComplete="given-name"
                  maxLength={150}
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                />
              )}
            </Field>
            <Field label={p.lastName} error={fieldError(nameError, 'last_name')}>
              {(control) => (
                <Input
                  {...control}
                  name="last_name"
                  autoComplete="family-name"
                  maxLength={150}
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                />
              )}
            </Field>
          </div>
          {nameOutcome && <Notice tone={nameOutcome.tone}>{nameOutcome.message}</Notice>}
          <Button
            type="submit"
            icon="check"
            className="justify-self-end"
            loading={savingName}
            loadingLabel={p.saving}
            disabled={!nameChanged || !firstName.trim()}
            disabledReason={p.noChanges}
          >
            {p.save}
          </Button>
        </form>
      </Card>

      <Card className="grid gap-(--w-space-4)">
        <div className="grid gap-(--w-space-2)">
          <Heading level={2} variant="heading-sm">
            {p.changeEmail}
          </Heading>
          <Text variant="body-sm" tone="secondary">
            {p.changeEmailDesc}
          </Text>
        </div>
        <form className="grid gap-(--w-space-4)" onSubmit={saveEmail}>
          <Field label={p.newEmail} error={fieldError(emailError, 'email')} required>
            {(control) => (
              <Input
                {...control}
                type="email"
                name="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            )}
          </Field>
          <CodeField value={emailCode} onChange={setEmailCode} error={codeError(emailError)} />
          {emailOutcome && <Notice tone={emailOutcome.tone}>{emailOutcome.message}</Notice>}
          <Button
            type="submit"
            icon="envelope"
            className="justify-self-end"
            loading={savingEmail}
            loadingLabel={p.updatingEmail}
            disabled={!email.trim() || !CODE_PATTERN.test(emailCode)}
            disabledReason={t.common.completeFields}
          >
            {p.updateEmail}
          </Button>
        </form>
      </Card>

      <Card className="grid gap-(--w-space-4)">
        <div className="grid gap-(--w-space-2)">
          <Heading level={2} variant="heading-sm">
            {p.changePassword}
          </Heading>
          <Text variant="body-sm" tone="secondary">
            {p.changePasswordDesc}
          </Text>
        </div>
        <form className="grid gap-(--w-space-4)" onSubmit={savePassword}>
          <Field
            label={p.newPassword}
            helper={p.passwordHint}
            error={fieldError(passwordError, 'new_password')}
            required
          >
            {(control) => (
              <Input
                {...control}
                type="password"
                name="new_password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            )}
          </Field>
          <Field
            label={p.confirmPassword}
            error={mismatch ? p.passwordMismatch : undefined}
            required
          >
            {(control) => (
              <Input
                {...control}
                type="password"
                name="confirm_password"
                autoComplete="new-password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
            )}
          </Field>
          <CodeField
            value={passwordCode}
            onChange={setPasswordCode}
            error={codeError(passwordError)}
          />
          {passwordOutcome && (
            <Notice tone={passwordOutcome.tone}>{passwordOutcome.message}</Notice>
          )}
          <Button
            type="submit"
            icon="shield-check"
            className="justify-self-end"
            loading={savingPassword}
            loadingLabel={p.updatingPassword}
            disabled={!password || password !== confirmation || !CODE_PATTERN.test(passwordCode)}
            disabledReason={t.common.completeFields}
          >
            {p.updatePassword}
          </Button>
        </form>
      </Card>

      <Card className="grid gap-(--w-space-4)">
        {signOutFailed && <Notice tone="danger">{t.profile.signOutError}</Notice>}
        <div className="flex flex-wrap items-center justify-end gap-(--w-space-4)">
          <Text variant="body-sm" tone="secondary">
            {t.profile.signOutDesc}
          </Text>
          <Button
            type="button"
            variant="secondary"
            icon="sign-out"
            onClick={handleSignOut}
            loading={signingOut}
            loadingLabel={t.profile.signingOut}
          >
            {t.nav.signOut}
          </Button>
        </div>
      </Card>
    </div>
  );
}
