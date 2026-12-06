import { useState, type FormEvent } from 'react';
import {
  Button,
  Code,
  Dialog,
  Divider,
  Field,
  Figure,
  FileUpload,
  Heading,
  Input,
  Notice,
  Tabs,
  Text,
} from '@lumina-w/w-ui';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { apiRequest } from '../../lib/api';
import type { AuthState, MfaSetupPayload, UserSummary } from '../../types/api';
import { CODE_PATTERN, CodeField, failure, fieldError, type Outcome } from './profileFields';

type ProfileEditDialogProps = {
  open: boolean;
  onClose: () => void;
};

function SectionTitle({ title, description }: { title: string; description?: string }) {
  return (
    <div className="grid gap-(--w-space-2)">
      <Heading level={3} variant="heading-xs">
        {title}
      </Heading>
      {description && (
        <Text variant="body-sm" tone="secondary">
          {description}
        </Text>
      )}
    </div>
  );
}

function PhotoSection({ user }: { user: UserSummary }) {
  const { setAuthState } = useAuth();
  const { t } = useLanguage();
  const p = t.profile;
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(files: File[]) {
    const file = files[0];
    if (!file || busy) return;
    setError(null);
    setBusy('upload');
    const body = new FormData();
    body.append('photo', file);
    try {
      setAuthState(await apiRequest<AuthState>('/api/v1/profile/photo/', { method: 'PUT', body }));
    } catch (err) {
      setError(fieldError(err, 'photo') ?? p.photoError);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (busy) return;
    setError(null);
    setBusy('remove');
    try {
      setAuthState(await apiRequest<AuthState>('/api/v1/profile/photo/', { method: 'DELETE' }));
    } catch {
      setError(p.photoError);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-(--w-space-3)">
      <FileUpload
        label={p.photo}
        name="photo"
        accept="image/jpeg,image/png,image/webp"
        hint={busy === 'upload' ? p.uploadingPhoto : p.photoHint}
        onFiles={upload}
      />
      {error && <Notice tone="danger">{error}</Notice>}
      {user.photo_url && (
        <Button
          type="button"
          variant="tertiary"
          className="justify-self-start"
          loading={busy === 'remove'}
          loadingLabel={p.removingPhoto}
          onClick={remove}
        >
          {p.removePhoto}
        </Button>
      )}
    </div>
  );
}

function PersonalDataTab({ user }: { user: UserSummary }) {
  const { setAuthState } = useAuth();
  const { t } = useLanguage();
  const p = t.profile;

  const [firstName, setFirstName] = useState(user.first_name);
  const [lastName, setLastName] = useState(user.last_name);
  const [username, setUsername] = useState(user.username);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [outcome, setOutcome] = useState<Outcome>(null);

  const [email, setEmail] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailError, setEmailError] = useState<unknown>(null);
  const [emailOutcome, setEmailOutcome] = useState<Outcome>(null);

  const changed =
    firstName.trim() !== user.first_name ||
    lastName.trim() !== user.last_name ||
    username.trim() !== user.username;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!changed || saving) return;
    setError(null);
    setOutcome(null);
    setSaving(true);
    try {
      const next = await apiRequest<AuthState>('/api/v1/profile/', {
        method: 'PATCH',
        body: JSON.stringify({
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          username: username.trim(),
        }),
      });
      setAuthState(next);
      setOutcome({ tone: 'success', message: p.saved });
    } catch (err) {
      setError(err);
      setOutcome(failure(err, p.saveError, ['first_name', 'last_name', 'username']));
    } finally {
      setSaving(false);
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
    } catch (err) {
      setEmailError(err);
      setEmailOutcome(failure(err, p.saveError, ['email']));
    } finally {
      setEmailCode('');
      setSavingEmail(false);
    }
  }

  return (
    <div className="grid gap-(--w-space-6) pt-(--w-space-4)">
      <PhotoSection user={user} />

      <Divider />

      <form className="grid gap-(--w-space-4)" onSubmit={save}>
        <SectionTitle title={p.details} />
        <div className="grid gap-(--w-space-4) sm:grid-cols-2">
          <Field label={p.firstName} error={fieldError(error, 'first_name')} required>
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
          <Field label={p.lastName} error={fieldError(error, 'last_name')}>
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
          <Field
            label={p.username}
            helper={p.usernameHint}
            error={fieldError(error, 'username')}
            required
          >
            {(control) => (
              <Input
                {...control}
                name="username"
                autoComplete="username"
                maxLength={150}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            )}
          </Field>
          <Field label={p.role} helper={p.roleHint}>
            {(control) => (
              <Input
                {...control}
                name="role"
                value={t.profile.roles[user.role ?? 'user']}
                disabled
                disabledReason={p.roleHint}
                readOnly
              />
            )}
          </Field>
        </div>
        {outcome && <Notice tone={outcome.tone}>{outcome.message}</Notice>}
        <Button
          type="submit"
          icon="check"
          className="justify-self-end"
          loading={saving}
          loadingLabel={p.saving}
          disabled={!changed || !firstName.trim() || !username.trim()}
          disabledReason={p.noChanges}
        >
          {p.save}
        </Button>
      </form>

      <Divider />

      <form className="grid gap-(--w-space-4)" onSubmit={saveEmail}>
        <SectionTitle title={p.changeEmail} description={p.changeEmailDesc} />
        <Text variant="body-sm">
          {p.currentEmail}: {user.email || '-'}
        </Text>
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
        <CodeField
          value={emailCode}
          onChange={setEmailCode}
          error={fieldError(emailError, 'token') ? p.invalidCode : undefined}
        />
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
    </div>
  );
}

function AuthenticatorSection({ enrolled }: { enrolled: boolean }) {
  const { setAuthState } = useAuth();
  const { t } = useLanguage();
  const p = t.profile;
  const [setup, setSetup] = useState<MfaSetupPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState('');
  const [newCode, setNewCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [outcome, setOutcome] = useState<Outcome>(null);

  async function start() {
    if (loading) return;
    setOutcome(null);
    setLoading(true);
    try {
      setSetup(await apiRequest<MfaSetupPayload>('/api/v1/profile/authenticator/'));
    } catch {
      setOutcome({ tone: 'danger', message: p.authenticatorLoadError });
    } finally {
      setLoading(false);
    }
  }

  async function confirm(event: FormEvent) {
    event.preventDefault();
    if (!CODE_PATTERN.test(code) || !CODE_PATTERN.test(newCode) || saving) return;
    setError(null);
    setOutcome(null);
    setSaving(true);
    try {
      const next = await apiRequest<AuthState>('/api/v1/profile/authenticator/', {
        method: 'POST',
        body: JSON.stringify({ token: code, new_token: newCode }),
      });
      setAuthState(next);
      setSetup(null);
      setOutcome({ tone: 'success', message: p.authenticatorReplaced });
    } catch (err) {
      setError(err);
      setOutcome(failure(err, p.saveError, ['new_token']));
    } finally {
      setCode('');
      setNewCode('');
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-(--w-space-4)">
      <SectionTitle title={p.twoFactor} description={p.authenticatorDesc} />
      <Text variant="body-sm">
        {p.status}: {enrolled ? p.twoFactorOn : '-'}
      </Text>
      {setup ? (
        <form className="grid gap-(--w-space-4)" onSubmit={confirm}>
          <div className="grid justify-items-center gap-(--w-space-3)">
            <Figure
              className="w-full bg-(--w-palette-white) sm:w-1/2"
              src={`data:image/svg+xml,${encodeURIComponent(setup.qr_svg)}`}
              alt={t.auth.mfaQrAlt}
              ratio="1/1"
              loading="eager"
            />
            <Text className="min-w-0 break-all">
              {t.auth.mfaManualKey} <Code>{setup.secret}</Code>
            </Text>
          </div>
          <div className="grid gap-(--w-space-4) sm:grid-cols-2">
            <CodeField
              value={code}
              onChange={setCode}
              label={p.currentAppCode}
              helper={p.currentAppCodeHint}
              error={fieldError(error, 'token') ? p.invalidCode : undefined}
            />
            <CodeField
              value={newCode}
              onChange={setNewCode}
              name="new_token"
              label={p.newAppCode}
              helper={p.newAppCodeHint}
              error={fieldError(error, 'new_token') ? p.invalidNewCode : undefined}
            />
          </div>
          {outcome && <Notice tone={outcome.tone}>{outcome.message}</Notice>}
          <div className="flex flex-wrap justify-end gap-(--w-space-3)">
            <Button type="button" variant="tertiary" onClick={() => setSetup(null)}>
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              icon="shield-check"
              loading={saving}
              loadingLabel={p.replacingAuthenticator}
              disabled={!CODE_PATTERN.test(code) || !CODE_PATTERN.test(newCode)}
              disabledReason={t.common.completeFields}
            >
              {p.confirmAuthenticator}
            </Button>
          </div>
        </form>
      ) : (
        <>
          {outcome && <Notice tone={outcome.tone}>{outcome.message}</Notice>}
          <Button
            type="button"
            variant="secondary"
            icon="shield-check"
            className="justify-self-end"
            loading={loading}
            loadingLabel={p.loadingAuthenticator}
            onClick={start}
          >
            {p.replaceAuthenticator}
          </Button>
        </>
      )}
    </div>
  );
}

function PasswordSection() {
  const { setAuthState } = useAuth();
  const { t } = useLanguage();
  const p = t.profile;
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [code, setCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const mismatch = confirmation !== '' && password !== confirmation;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!password || mismatch || !CODE_PATTERN.test(code) || saving) return;
    setError(null);
    setOutcome(null);
    setSaving(true);
    try {
      const next = await apiRequest<AuthState>('/api/v1/profile/password/', {
        method: 'POST',
        body: JSON.stringify({ new_password: password, token: code }),
      });
      setAuthState(next);
      setPassword('');
      setConfirmation('');
      setOutcome({ tone: 'success', message: p.passwordUpdated });
    } catch (err) {
      setError(err);
      setOutcome(failure(err, p.saveError, ['new_password']));
    } finally {
      setCode('');
      setSaving(false);
    }
  }

  return (
    <form className="grid gap-(--w-space-4)" onSubmit={save}>
      <SectionTitle title={p.changePassword} description={p.changePasswordDesc} />
      <Field
        label={p.newPassword}
        helper={p.passwordHint}
        error={fieldError(error, 'new_password')}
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
      <Field label={p.confirmPassword} error={mismatch ? p.passwordMismatch : undefined} required>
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
        value={code}
        onChange={setCode}
        error={fieldError(error, 'token') ? p.invalidCode : undefined}
      />
      {outcome && <Notice tone={outcome.tone}>{outcome.message}</Notice>}
      <Button
        type="submit"
        icon="shield-check"
        className="justify-self-end"
        loading={saving}
        loadingLabel={p.updatingPassword}
        disabled={!password || password !== confirmation || !CODE_PATTERN.test(code)}
        disabledReason={t.common.completeFields}
      >
        {p.updatePassword}
      </Button>
    </form>
  );
}

/** Edits the signed-in person's own account: personal data in one tab, sign-in security in the other. */
export function ProfileEditDialog({ open, onClose }: ProfileEditDialogProps) {
  const { auth } = useAuth();
  const { t } = useLanguage();
  const p = t.profile;
  const user = auth.user;
  if (!user) return null;

  return (
    <Dialog
      className="m-auto w-full max-w-(--w-breakpoint-md)"
      open={open}
      title={
        <Text as="span" variant="heading-sm">
          {p.editProfile}
        </Text>
      }
      onClose={onClose}
    >
      {/* Mounted only while open, so half-typed codes and passwords never survive a close. */}
      {open && (
        <Tabs
          label={p.editProfile}
          defaultValue="personal"
          items={[
            {
              value: 'personal',
              label: p.personalTab,
              icon: 'user-check',
              content: <PersonalDataTab user={user} />,
            },
            {
              value: 'security',
              label: p.securityTab,
              icon: 'shield-check',
              content: (
                <div className="grid gap-(--w-space-6) pt-(--w-space-4)">
                  <AuthenticatorSection enrolled={auth.mfa_enrolled} />
                  <Divider />
                  <PasswordSection />
                </div>
              ),
            },
          ]}
        />
      )}
    </Dialog>
  );
}
