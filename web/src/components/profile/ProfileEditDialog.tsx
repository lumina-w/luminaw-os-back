import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  AvatarUpload,
  Button,
  Code,
  Dialog,
  Divider,
  Field,
  Figure,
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
import {
  CODE_PATTERN,
  COMPANY_EMAIL_DOMAIN,
  CodeField,
  failure,
  fieldError,
  type Outcome,
} from './profileFields';

type ProfileEditDialogProps = {
  open: boolean;
  onClose: () => void;
};

/** Inputs sit in two columns, one on small screens. */
const COLUMNS = 'grid gap-(--w-space-4) sm:grid-cols-2';
const DIALOG = 'm-auto w-full max-w-(--w-breakpoint-md)';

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

function SaveButton({
  loading,
  disabled,
  disabledReason,
}: {
  loading: boolean;
  disabled: boolean;
  disabledReason: string;
}) {
  const { t } = useLanguage();
  return (
    <Button
      type="submit"
      icon="check"
      loading={loading}
      loadingLabel={t.profile.saving}
      disabled={disabled}
      disabledReason={disabledReason}
    >
      {t.profile.save}
    </Button>
  );
}

/** Buttons of a dialog always sit on the right. */
function Actions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap justify-end gap-(--w-space-3)">{children}</div>;
}

/** The person as the navbar shows them, with the upload button on the avatar. */
function PhotoSection({ user }: { user: UserSummary }) {
  const { setAuthState } = useAuth();
  const { t } = useLanguage();
  const p = t.profile;
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const name = user.full_name || user.username;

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

  const uploadProps = {
    size: 'xl' as const,
    uploadLabel: busy === 'upload' ? p.uploadingPhoto : p.changePhoto,
    accept: 'image/jpeg,image/png,image/webp',
    inputName: 'photo',
    busy: busy === 'upload',
    onFiles: upload,
  };

  return (
    <div className="grid gap-(--w-space-4)">
      <div className="flex min-w-0 flex-wrap items-center gap-(--w-space-4)">
        {user.photo_url ? (
          <AvatarUpload src={user.photo_url} alt={name} name={name} {...uploadProps} />
        ) : (
          <AvatarUpload name={name} {...uploadProps} />
        )}
        <div className="grid min-w-0 flex-1">
          <Text as="span" variant="label-md">
            {name}
          </Text>
          <Text as="span" variant="caption" tone="secondary">
            {p.roles[user.role ?? 'user']}
          </Text>
        </div>
        {user.photo_url && (
          <Button
            type="button"
            variant="tertiary"
            loading={busy === 'remove'}
            loadingLabel={p.removingPhoto}
            onClick={remove}
          >
            {p.removePhoto}
          </Button>
        )}
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
    </div>
  );
}

function PersonalDataTab({ user }: { user: UserSummary }) {
  const { setAuthState } = useAuth();
  const { t } = useLanguage();
  const p = t.profile;
  // Names, username and email are company data: only the owner changes them.
  const editable = user.role === 'owner';

  const [firstName, setFirstName] = useState(user.first_name);
  const [lastName, setLastName] = useState(user.last_name);
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [code, setCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [outcome, setOutcome] = useState<Outcome>(null);

  const emailChanged = email.trim().toLowerCase() !== user.email.toLowerCase();
  const emailInvalid =
    emailChanged && !email.trim().toLowerCase().endsWith(`@${COMPANY_EMAIL_DOMAIN}`);
  const usernameInvalid = username.trim().toLowerCase() === email.trim().toLowerCase();
  const changed =
    emailChanged ||
    firstName.trim() !== user.first_name ||
    lastName.trim() !== user.last_name ||
    username.trim() !== user.username;
  const complete =
    Boolean(firstName.trim() && username.trim() && email.trim()) &&
    !emailInvalid &&
    !usernameInvalid &&
    (!emailChanged || CODE_PATTERN.test(code));

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editable || !changed || !complete || saving) return;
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
          ...(emailChanged && { email: email.trim(), token: code }),
        }),
      });
      setAuthState(next);
      setOutcome({ tone: 'success', message: p.saved });
    } catch (err) {
      setError(err);
      setOutcome(failure(err, p.saveError, ['first_name', 'last_name', 'username', 'email']));
    } finally {
      setCode('');
      setSaving(false);
    }
  }

  const locked = editable ? {} : { disabled: true, disabledReason: p.ownerOnly, readOnly: true };

  return (
    <div className="grid gap-(--w-space-6) pt-(--w-space-4)">
      <PhotoSection user={user} />

      <Divider />

      <form className="grid gap-(--w-space-6)" onSubmit={save}>
        <div className="grid gap-(--w-space-4)">
          <SectionTitle title={p.nameGroup} />
          <div className={COLUMNS}>
            <Field label={p.firstName} error={fieldError(error, 'first_name')} required>
              {(control) => (
                <Input
                  {...control}
                  {...locked}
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
                  {...locked}
                  name="last_name"
                  autoComplete="family-name"
                  maxLength={150}
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                />
              )}
            </Field>
          </div>
        </div>

        <div className="grid gap-(--w-space-4)">
          <SectionTitle title={p.accountGroup} />
          <div className={COLUMNS}>
            <Field
              label={p.email}
              error={emailInvalid ? p.emailDomain : fieldError(error, 'email')}
              required
            >
              {(control) => (
                <Input
                  {...control}
                  {...locked}
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              )}
            </Field>
            <Field
              label={p.username}
              error={usernameInvalid ? p.usernameNotEmail : fieldError(error, 'username')}
              required
            >
              {(control) => (
                <Input
                  {...control}
                  {...locked}
                  name="username"
                  autoComplete="username"
                  maxLength={150}
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                />
              )}
            </Field>
            <Field label={p.role}>
              {(control) => (
                <Input
                  {...control}
                  name="role"
                  value={p.roles[user.role ?? 'user']}
                  disabled
                  disabledReason={p.roleHint}
                  readOnly
                />
              )}
            </Field>
            {editable && emailChanged && (
              <CodeField
                value={code}
                onChange={setCode}
                error={fieldError(error, 'token') ? p.invalidCode : undefined}
              />
            )}
          </div>
        </div>

        {outcome && <Notice tone={outcome.tone}>{outcome.message}</Notice>}
        {editable && (
          <Actions>
            <SaveButton
              loading={saving}
              disabled={!changed || !complete}
              disabledReason={changed ? t.common.completeFields : p.noChanges}
            />
          </Actions>
        )}
      </form>
    </div>
  );
}

function PasswordSection() {
  const { setAuthState } = useAuth();
  const { t } = useLanguage();
  const p = t.profile;
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [code, setCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const mismatch = confirmation !== '' && password !== confirmation;
  const complete =
    Boolean(current && password) && password === confirmation && CODE_PATTERN.test(code);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!complete || saving) return;
    setError(null);
    setOutcome(null);
    setSaving(true);
    try {
      const next = await apiRequest<AuthState>('/api/v1/profile/password/', {
        method: 'POST',
        body: JSON.stringify({ current_password: current, new_password: password, token: code }),
      });
      setAuthState(next);
      setCurrent('');
      setPassword('');
      setConfirmation('');
      setOutcome({ tone: 'success', message: p.passwordUpdated });
    } catch (err) {
      setError(err);
      setOutcome(failure(err, p.saveError, ['current_password', 'new_password']));
    } finally {
      setCode('');
      setSaving(false);
    }
  }

  return (
    <form className="grid gap-(--w-space-4)" onSubmit={save}>
      <SectionTitle title={p.changePassword} description={p.changePasswordDesc} />
      <div className={COLUMNS}>
        <Field label={p.currentPassword} error={fieldError(error, 'current_password')} required>
          {(control) => (
            <Input
              {...control}
              type="password"
              name="current_password"
              autoComplete="current-password"
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
            />
          )}
        </Field>
        <Field label={p.newPassword} error={fieldError(error, 'new_password')} required>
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
      </div>
      {outcome && <Notice tone={outcome.tone}>{outcome.message}</Notice>}
      <Actions>
        <SaveButton
          loading={saving}
          disabled={!complete}
          disabledReason={t.common.completeFields}
        />
      </Actions>
    </form>
  );
}

function AuthenticatorSummary({
  enrolled,
  notice,
  onChangeApp,
}: {
  enrolled: boolean;
  notice: Outcome;
  onChangeApp: () => void;
}) {
  const { t } = useLanguage();
  const p = t.profile;
  return (
    <div className="grid gap-(--w-space-4)">
      <SectionTitle title={p.twoFactor} description={p.authenticatorDesc} />
      <Text variant="body-sm">
        {p.status}: {enrolled ? p.twoFactorOn : '-'}
      </Text>
      {notice && <Notice tone={notice.tone}>{notice.message}</Notice>}
      <Actions>
        <Button type="button" variant="secondary" icon="shield-check" onClick={onChangeApp}>
          {p.replaceAuthenticator}
        </Button>
      </Actions>
    </div>
  );
}

function AuthenticatorForm({ onBack, onReplaced }: { onBack: () => void; onReplaced: () => void }) {
  const { setAuthState } = useAuth();
  const { t } = useLanguage();
  const p = t.profile;
  const [setup, setSetup] = useState<MfaSetupPayload | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [code, setCode] = useState('');
  const [newCode, setNewCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [outcome, setOutcome] = useState<Outcome>(null);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<MfaSetupPayload>('/api/v1/profile/authenticator/', { signal: request.signal })
      .then((data) => {
        if (!request.signal.aborted) setSetup(data);
      })
      .catch(() => {
        if (!request.signal.aborted) setLoadFailed(true);
      });
    return () => request.abort();
  }, []);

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
      onReplaced();
    } catch (err) {
      setError(err);
      setOutcome(failure(err, p.saveError, ['new_token']));
      setCode('');
      setNewCode('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="grid gap-(--w-space-4) pt-(--w-space-4)" onSubmit={confirm}>
      <Text variant="body-sm" tone="secondary">
        {p.authenticatorDesc}
      </Text>
      {loadFailed && <Notice tone="danger">{p.authenticatorLoadError}</Notice>}
      {setup && (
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
      )}
      <div className={COLUMNS}>
        <CodeField
          value={code}
          onChange={setCode}
          label={p.currentAppCode}
          error={fieldError(error, 'token') ? p.invalidCode : undefined}
        />
        <CodeField
          value={newCode}
          onChange={setNewCode}
          name="new_token"
          label={p.newAppCode}
          error={fieldError(error, 'new_token') ? p.invalidNewCode : undefined}
        />
      </div>
      {outcome && <Notice tone={outcome.tone}>{outcome.message}</Notice>}
      <Actions>
        <Button type="button" variant="secondary" icon="x" onClick={onBack}>
          {t.common.cancel}
        </Button>
        <SaveButton
          loading={saving}
          disabled={!setup || !CODE_PATTERN.test(code) || !CODE_PATTERN.test(newCode)}
          disabledReason={t.common.completeFields}
        />
      </Actions>
    </form>
  );
}

/**
 * Edits the signed-in person's own account: personal data in one tab, sign-in security in the
 * other. Changing the authenticator app opens a dialog stacked in its place; closing that one
 * goes back to the editor.
 */
export function ProfileEditDialog({ open, onClose }: ProfileEditDialogProps) {
  const { auth } = useAuth();
  const { t } = useLanguage();
  const p = t.profile;
  const [tab, setTab] = useState('personal');
  const [view, setView] = useState<'editor' | 'authenticator'>('editor');
  const [authNotice, setAuthNotice] = useState<Outcome>(null);

  useEffect(() => {
    if (!open) {
      setTab('personal');
      setView('editor');
      setAuthNotice(null);
    }
  }, [open]);

  const user = auth.user;
  if (!user) return null;

  return (
    <>
      <Dialog
        className={DIALOG}
        open={open && view === 'editor'}
        title={
          <Text as="span" variant="heading-sm">
            {p.editProfile}
          </Text>
        }
        onClose={onClose}
      >
        {/* Mounted while the editor is open, also behind the authenticator dialog, so typed
            values survive that detour but never a close. */}
        {open && (
          <Tabs
            label={p.editProfile}
            value={tab}
            onValueChange={setTab}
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
                    <PasswordSection />
                    <Divider />
                    <AuthenticatorSummary
                      enrolled={auth.mfa_enrolled}
                      notice={authNotice}
                      onChangeApp={() => {
                        setAuthNotice(null);
                        setView('authenticator');
                      }}
                    />
                  </div>
                ),
              },
            ]}
          />
        )}
      </Dialog>
      <Dialog
        className={DIALOG}
        open={open && view === 'authenticator'}
        title={
          <Text as="span" variant="heading-sm">
            {p.twoFactor}
          </Text>
        }
        onClose={() => setView('editor')}
      >
        {open && view === 'authenticator' && (
          <AuthenticatorForm
            onBack={() => setView('editor')}
            onReplaced={() => {
              setAuthNotice({ tone: 'success', message: p.authenticatorReplaced });
              setView('editor');
            }}
          />
        )}
      </Dialog>
    </>
  );
}
