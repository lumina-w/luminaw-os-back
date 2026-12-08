import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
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
  Select,
  Tabs,
  Text,
} from '@lumina-w/w-ui';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/contexts/ToastContext';
import { apiRequest } from '@/lib/api';
import type {
  AuthState,
  DocumentType,
  MfaSetupPayload,
  ProfileDetails,
  ProfileSession,
  UserSummary,
} from '@/types/api';
import {
  CODE_PATTERN,
  COMPANY_EMAIL_DOMAIN,
  CodeField,
  DOCUMENT_TYPES,
  EMAIL_PATTERN,
  PHONE_PATTERN,
  PHOTO_ACCEPT,
  errorMessage,
  onlyDocumentCharacters,
  onlyNameCharacters,
  onlyPhoneCharacters,
  usernameOf,
} from '@/components/profile/profileFields';
import { ageOn, dateFormatter, useProfileData } from '@/components/profile/useProfileData';

type ProfileEditDialogProps = {
  open: boolean;
  /** Read-only facts already loaded by the page; the job title and document start from here. */
  details: ProfileDetails | null;
  onClose: () => void;
};

type Language = '' | 'en' | 'es';

/** Every value the editor saves, across all of its tabs. */
type ProfileForm = {
  fullName: string;
  jobTitle: string;
  documentType: DocumentType | '';
  documentNumber: string;
  phone: string;
  birthDate: string;
  email: string;
  emailCode: string;
  language: Language;
  timezone: string;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  passwordCode: string;
};

const TIME_ZONES: string[] =
  typeof Intl.supportedValuesOf === 'function'
    ? Intl.supportedValuesOf('timeZone')
    : ['America/Bogota', 'UTC'];

/** Inputs sit in two columns, one on small screens. */
const COLUMNS = 'grid gap-(--w-space-4) sm:grid-cols-2';
const DIALOG = 'm-auto w-full max-w-(--w-breakpoint-md)';
const PANEL = 'grid gap-(--w-space-6) pt-(--w-space-4)';

function initialForm(user: UserSummary, details: ProfileDetails | null): ProfileForm {
  return {
    fullName: [user.first_name, user.last_name].filter(Boolean).join(' '),
    jobTitle: details?.job_title ?? '',
    documentType: details?.id_document_type ?? '',
    documentNumber: details?.id_document ?? '',
    phone: details?.phone ?? '',
    birthDate: details?.birth_date ?? '',
    email: user.email,
    emailCode: '',
    language: user.language ?? '',
    timezone: user.timezone ?? 'America/Bogota',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
    passwordCode: '',
  };
}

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

/** Buttons of a dialog always sit on the right. */
function Actions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap justify-end gap-(--w-space-3)">{children}</div>;
}

/** The person as the navbar shows them, centred, with the upload button on the avatar. */
function PhotoSection({ user, jobTitle }: { user: UserSummary; jobTitle: string }) {
  const { setAuthState } = useAuth();
  const { t } = useLanguage();
  const { notify } = useToast();
  const p = t.profile;
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null);
  const name = user.full_name || user.username;

  async function upload(files: File[]) {
    const file = files[0];
    if (!file || busy) return;
    setBusy('upload');
    const body = new FormData();
    body.append('photo', file);
    try {
      setAuthState(await apiRequest<AuthState>('/api/v1/profile/photo/', { method: 'PUT', body }));
      notify('success', p.savedTitle, p.photoSaved);
    } catch (err) {
      notify('danger', p.errorTitle, errorMessage(err, p.photoError));
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (busy) return;
    setBusy('remove');
    try {
      setAuthState(await apiRequest<AuthState>('/api/v1/profile/photo/', { method: 'DELETE' }));
      notify('success', p.savedTitle, p.photoRemoved);
    } catch {
      notify('danger', p.errorTitle, p.photoError);
    } finally {
      setBusy(null);
    }
  }

  const uploadProps = {
    size: 'xl' as const,
    uploadLabel: busy === 'upload' ? p.uploadingPhoto : p.changePhoto,
    accept: PHOTO_ACCEPT,
    inputName: 'photo',
    busy: busy === 'upload',
    onFiles: upload,
    onReject: () => notify('danger', p.fileTypeTitle, p.fileTypeError),
  };

  return (
    <div className="grid justify-items-center gap-(--w-space-2) text-center">
      {user.photo_url ? (
        <AvatarUpload src={user.photo_url} alt={name} name={name} {...uploadProps} />
      ) : (
        <AvatarUpload name={name} {...uploadProps} />
      )}
      <Text as="span" variant="label-md">
        {name}
      </Text>
      {jobTitle && (
        <Text as="span" variant="caption" tone="secondary">
          {jobTitle}
        </Text>
      )}
      <Text as="span" variant="caption-sm" tone="secondary">
        {p.allowedFormats}
      </Text>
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
  );
}

type Locked = Record<string, never> | { disabled: true; disabledReason: string; readOnly: true };

type TabProps = {
  form: ProfileForm;
  set: (patch: Partial<ProfileForm>) => void;
  /** Company and personal data: only the owner changes them. */
  locked: Locked;
};

function PersonalDataTab({ user, form, set, locked }: TabProps & { user: UserSummary }) {
  const { t } = useLanguage();
  const p = t.profile;
  const passport = form.documentType === 'pa';
  return (
    <div className={PANEL}>
      <PhotoSection user={user} jobTitle={form.jobTitle} />
      <Divider />
      <SectionTitle title={p.personalGroup} />
      <div className={COLUMNS}>
        <Field label={p.fullName} required>
          {(control) => (
            <Input
              {...control}
              {...locked}
              name="full_name"
              autoComplete="name"
              maxLength={301}
              value={form.fullName}
              onChange={(event) => set({ fullName: onlyNameCharacters(event.target.value) })}
            />
          )}
        </Field>
        <Field label={p.documentType} required>
          {(control) => (
            <Select
              {...control}
              {...locked}
              name="id_document_type"
              options={DOCUMENT_TYPES.map((value) => ({ value, label: p.documentTypes[value] }))}
              emptyText={t.common.noOptions}
              value={form.documentType}
              onValueChange={(next) =>
                set({
                  documentType: next as DocumentType,
                  documentNumber: onlyDocumentCharacters(form.documentNumber, next === 'pa'),
                })
              }
            />
          )}
        </Field>
        <Field label={p.idDocument} required>
          {(control) => (
            <Input
              {...control}
              {...locked}
              name="id_document"
              inputMode={passport ? 'text' : 'numeric'}
              maxLength={passport ? 20 : 15}
              value={form.documentNumber}
              onChange={(event) =>
                set({ documentNumber: onlyDocumentCharacters(event.target.value, passport) })
              }
            />
          )}
        </Field>
        <Field label={p.birthDate} required>
          {(control) => (
            <Input
              {...control}
              {...locked}
              type="date"
              name="birth_date"
              autoComplete="bday"
              max={new Date().toISOString().slice(0, 10)}
              value={form.birthDate}
              onChange={(event) => set({ birthDate: event.target.value })}
            />
          )}
        </Field>
        <Field label={p.age} required>
          {(control) => (
            <Input
              {...control}
              name="age"
              value={
                form.birthDate ? p.ageYears.replace('{years}', String(ageOn(form.birthDate))) : ''
              }
              disabled
              disabledReason={p.ageFromBirthDate}
              readOnly
            />
          )}
        </Field>
      </div>
    </div>
  );
}

function AccountTab({
  user,
  form,
  set,
  locked,
  emailChanged,
}: TabProps & { user: UserSummary; emailChanged: boolean }) {
  const { t } = useLanguage();
  const p = t.profile;
  return (
    <div className={PANEL}>
      <SectionTitle title={p.accountGroup} />
      <div className={COLUMNS}>
        <Field label={p.email} required>
          {(control) => (
            <Input
              {...control}
              {...locked}
              type="email"
              name="email"
              autoComplete="email"
              maxLength={254}
              value={form.email}
              onChange={(event) => set({ email: event.target.value.replace(/\s/g, '') })}
            />
          )}
        </Field>
        <Field label={p.username} required>
          {(control) => (
            <Input
              {...control}
              name="username"
              value={usernameOf(form.email)}
              disabled
              disabledReason={p.usernameFromEmail}
              readOnly
            />
          )}
        </Field>
        <Field label={p.jobTitle} required>
          {(control) => (
            <Input
              {...control}
              {...locked}
              name="job_title"
              autoComplete="organization-title"
              maxLength={120}
              value={form.jobTitle}
              onChange={(event) => set({ jobTitle: event.target.value })}
            />
          )}
        </Field>
        <Field label={p.phone} required>
          {(control) => (
            <Input
              {...control}
              {...locked}
              type="tel"
              name="phone"
              autoComplete="tel"
              inputMode="tel"
              maxLength={20}
              value={form.phone}
              onChange={(event) => set({ phone: onlyPhoneCharacters(event.target.value) })}
            />
          )}
        </Field>
        <Field label={p.role} required>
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
        {emailChanged && (
          <CodeField value={form.emailCode} onChange={(emailCode) => set({ emailCode })} />
        )}
      </div>
    </div>
  );
}

function PreferencesTab({ form, set }: Omit<TabProps, 'locked'>) {
  const { t } = useLanguage();
  const p = t.profile;
  return (
    <div className={PANEL}>
      <SectionTitle title={p.preferencesGroup} />
      <div className={COLUMNS}>
        <Field label={p.language} required>
          {(control) => (
            <Select
              {...control}
              name="language"
              options={[
                { value: '', label: p.languageBrowser },
                { value: 'es', label: p.languages.es },
                { value: 'en', label: p.languages.en },
              ]}
              emptyText={t.common.noOptions}
              value={form.language}
              onValueChange={(next) => set({ language: next as Language })}
            />
          )}
        </Field>
        <Field label={p.timezone} required>
          {(control) => (
            <Select
              {...control}
              name="timezone"
              options={TIME_ZONES.map((zone) => ({ value: zone, label: zone }))}
              emptyText={t.common.noOptions}
              value={form.timezone}
              onValueChange={(timezone) => set({ timezone })}
            />
          )}
        </Field>
      </div>
    </div>
  );
}

function PasswordSection({ form, set }: Omit<TabProps, 'locked'>) {
  const { t } = useLanguage();
  const p = t.profile;
  const field = (
    key: 'currentPassword' | 'newPassword' | 'confirmPassword',
    label: string,
    name: string,
    autoComplete: string,
  ) => (
    <Field label={label}>
      {(control) => (
        <Input
          {...control}
          type="password"
          name={name}
          autoComplete={autoComplete}
          value={form[key]}
          onChange={(event) => set({ [key]: event.target.value })}
        />
      )}
    </Field>
  );
  return (
    <div className="grid gap-(--w-space-4)">
      <SectionTitle title={p.changePassword} description={p.changePasswordDesc} />
      <div className={COLUMNS}>
        {field('currentPassword', p.currentPassword, 'current_password', 'current-password')}
        {field('newPassword', p.newPassword, 'new_password', 'new-password')}
        {field('confirmPassword', p.confirmPassword, 'confirm_password', 'new-password')}
        <CodeField
          value={form.passwordCode}
          onChange={(passwordCode) => set({ passwordCode })}
          name="password_token"
        />
      </div>
    </div>
  );
}

function AuthenticatorSummary({
  enrolled,
  onChangeApp,
}: {
  enrolled: boolean;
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
  const { notify } = useToast();
  const p = t.profile;
  const [setup, setSetup] = useState<MfaSetupPayload | null>(null);
  const [code, setCode] = useState('');
  const [newCode, setNewCode] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<MfaSetupPayload>('/api/v1/profile/authenticator/', { signal: request.signal })
      .then((data) => {
        if (!request.signal.aborted) setSetup(data);
      })
      .catch(() => {
        if (!request.signal.aborted) notify('danger', p.errorTitle, p.authenticatorLoadError);
      });
    return () => request.abort();
  }, [notify, p.errorTitle, p.authenticatorLoadError]);

  async function confirm(event: FormEvent) {
    event.preventDefault();
    if (!CODE_PATTERN.test(code) || !CODE_PATTERN.test(newCode) || saving) return;
    setSaving(true);
    try {
      const next = await apiRequest<AuthState>('/api/v1/profile/authenticator/', {
        method: 'POST',
        body: JSON.stringify({ token: code, new_token: newCode }),
      });
      setAuthState(next);
      notify('success', p.savedTitle, p.authenticatorReplaced);
      onReplaced();
    } catch (err) {
      notify('danger', p.errorTitle, errorMessage(err, p.saveError));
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
        <CodeField value={code} onChange={setCode} label={p.currentAppCode} />
        <CodeField value={newCode} onChange={setNewCode} name="new_token" label={p.newAppCode} />
      </div>
      <Actions>
        <Button type="button" variant="secondary" icon="x" onClick={onBack}>
          {t.common.cancel}
        </Button>
        <Button
          type="submit"
          icon="check"
          loading={saving}
          loadingLabel={p.saving}
          disabled={!setup || !CODE_PATTERN.test(code) || !CODE_PATTERN.test(newCode)}
          disabledReason={t.common.completeFields}
        >
          {p.save}
        </Button>
      </Actions>
    </form>
  );
}

function SessionsTab() {
  const { auth } = useAuth();
  const { locale, t } = useLanguage();
  const { notify } = useToast();
  const p = t.profile;
  const [revision, setRevision] = useState(0);
  const [ending, setEnding] = useState<number | null>(null);
  const sessions = useProfileData<ProfileSession[]>('/api/v1/profile/sessions/', revision);
  const dates = dateFormatter(locale, auth.user?.timezone);
  const rows = Array.isArray(sessions.data) ? sessions.data : [];

  useEffect(() => {
    if (sessions.failed) notify('danger', p.errorTitle, p.sessionsLoadError);
  }, [sessions.failed, notify, p.errorTitle, p.sessionsLoadError]);

  async function end(session: ProfileSession) {
    if (ending !== null) return;
    setEnding(session.id);
    try {
      await apiRequest(`/api/v1/profile/sessions/${session.id}/`, { method: 'DELETE' });
      notify('success', p.savedTitle, p.sessionEnded);
      setRevision((value) => value + 1);
    } catch (err) {
      notify('danger', p.errorTitle, errorMessage(err, p.endSessionError));
    } finally {
      setEnding(null);
    }
  }

  return (
    <div className={PANEL}>
      <SectionTitle title={p.sessions} description={p.sessionsDesc} />
      <ul className="grid gap-(--w-space-3)">
        {rows.map((session) => (
          <li key={session.id} className="flex flex-wrap items-center gap-(--w-space-3)">
            <div className="grid min-w-0 flex-1">
              <Text as="span" variant="label-md" className="wrap-anywhere">
                {session.user_agent || p.unknownDevice}
              </Text>
              <Text as="span" variant="caption" tone="secondary">
                {p.signedInAt.replace('{date}', dates.format(new Date(session.created_at)))}
              </Text>
            </div>
            {session.current ? (
              <Text as="span" variant="caption" tone="secondary">
                {p.thisSession}
              </Text>
            ) : (
              <Button
                type="button"
                variant="tertiary"
                loading={ending === session.id}
                loadingLabel={p.endingSession}
                onClick={() => void end(session)}
              >
                {p.endOnDevice}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Edits the signed-in person's own account in short tabs, so the dialog hugs its content instead
 * of scrolling. One "Save changes" button under the tabs saves every tab at once. The photo
 * uploads on its own and sessions end on their own. Changing the authenticator app opens a dialog
 * in its place; closing that one goes back to the editor. Every outcome is a toast.
 */
export function ProfileEditDialog({ open, details, onClose }: ProfileEditDialogProps) {
  const { auth, setAuthState } = useAuth();
  const { t, setLocale } = useLanguage();
  const { notify } = useToast();
  const p = t.profile;
  const user = auth.user;
  const [tab, setTab] = useState('personal');
  const [view, setView] = useState<'editor' | 'authenticator'>('editor');
  const [saving, setSaving] = useState(false);
  const saved = useMemo(() => (user ? initialForm(user, details) : null), [user, details]);
  const [form, setForm] = useState<ProfileForm | null>(saved);

  useEffect(() => {
    if (open) {
      setForm(saved);
    } else {
      setTab('personal');
      setView('editor');
    }
    // Start from the saved values each time the editor opens, not on every save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!user || !form || !saved) return null;
  const owner = user.role === 'owner';
  const locked: Locked = owner
    ? {}
    : { disabled: true, disabledReason: p.ownerOnly, readOnly: true };
  const set = (patch: Partial<ProfileForm>) =>
    setForm((current) => current && { ...current, ...patch });
  const emailChanged = form.email.trim().toLowerCase() !== user.email.toLowerCase();
  const passwordStarted = Boolean(
    form.currentPassword || form.newPassword || form.confirmPassword || form.passwordCode,
  );
  const changed = (Object.keys(form) as (keyof ProfileForm)[]).some(
    (key) => form[key] !== saved[key],
  );

  /** The first reason the form cannot be saved, or null. */
  function problem(values: ProfileForm): string | null {
    if (owner) {
      if (values.fullName.trim().split(/\s+/).length < 2) return p.incompleteName;
      if (
        !values.jobTitle.trim() ||
        !values.documentType ||
        !values.documentNumber ||
        !values.birthDate
      )
        return t.common.completeFields;
      if (!PHONE_PATTERN.test(values.phone.trim())) return p.invalidPhone;
      if (!EMAIL_PATTERN.test(values.email.trim())) return p.invalidEmail;
      if (!values.email.trim().toLowerCase().endsWith(`@${COMPANY_EMAIL_DOMAIN}`))
        return p.emailDomain;
      if (emailChanged && !CODE_PATTERN.test(values.emailCode)) return t.common.completeCode;
    }
    if (passwordStarted) {
      if (!values.currentPassword || !values.newPassword) return t.common.completeFields;
      if (values.newPassword !== values.confirmPassword) return p.passwordMismatch;
      if (!CODE_PATTERN.test(values.passwordCode)) return t.common.completeCode;
    }
    return null;
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form || saving || !changed) return;
    const reason = problem(form);
    if (reason) {
      notify('danger', p.errorTitle, reason);
      return;
    }
    setSaving(true);
    try {
      const body: Record<string, unknown> = { language: form.language, timezone: form.timezone };
      if (owner) {
        Object.assign(body, {
          full_name: form.fullName.trim().replace(/\s+/g, ' '),
          job_title: form.jobTitle.trim(),
          id_document_type: form.documentType,
          id_document: form.documentNumber,
          phone: form.phone.trim(),
          birth_date: form.birthDate,
          email: form.email.trim(),
        });
        if (emailChanged) body.token = form.emailCode;
      }
      let next = await apiRequest<AuthState>('/api/v1/profile/', {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      if (passwordStarted) {
        next = await apiRequest<AuthState>('/api/v1/profile/password/', {
          method: 'POST',
          body: JSON.stringify({
            current_password: form.currentPassword,
            new_password: form.newPassword,
            token: form.passwordCode,
          }),
        });
      }
      setAuthState(next);
      if (form.language) setLocale(form.language);
      set({
        emailCode: '',
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
        passwordCode: '',
      });
      notify('success', p.savedTitle, passwordStarted ? p.passwordUpdated : p.saved);
    } catch (err) {
      notify('danger', p.errorTitle, errorMessage(err, p.saveError));
    } finally {
      setSaving(false);
    }
  }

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
          <form className="grid gap-(--w-space-6)" onSubmit={save} noValidate>
            <Tabs
              label={p.editProfile}
              value={tab}
              onValueChange={setTab}
              items={[
                {
                  value: 'personal',
                  label: p.personalTab,
                  icon: 'user-check',
                  content: <PersonalDataTab user={user} form={form} set={set} locked={locked} />,
                },
                {
                  value: 'account',
                  label: p.accountTab,
                  icon: 'user',
                  content: (
                    <AccountTab
                      user={user}
                      form={form}
                      set={set}
                      locked={locked}
                      emailChanged={emailChanged}
                    />
                  ),
                },
                {
                  value: 'preferences',
                  label: p.preferencesTab,
                  icon: 'globe',
                  content: <PreferencesTab form={form} set={set} />,
                },
                {
                  value: 'security',
                  label: p.securityTab,
                  icon: 'shield-check',
                  content: (
                    <div className={PANEL}>
                      <PasswordSection form={form} set={set} />
                      <Divider />
                      <AuthenticatorSummary
                        enrolled={auth.mfa_enrolled}
                        onChangeApp={() => setView('authenticator')}
                      />
                    </div>
                  ),
                },
                {
                  value: 'sessions',
                  label: p.sessionsTab,
                  icon: 'list',
                  content: <SessionsTab />,
                },
              ]}
            />
            <Actions>
              <Button
                type="submit"
                icon="check"
                loading={saving}
                loadingLabel={p.saving}
                disabled={!changed}
                disabledReason={p.noChanges}
              >
                {p.save}
              </Button>
            </Actions>
          </form>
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
              setTab('security');
              setView('editor');
            }}
          />
        )}
      </Dialog>
    </>
  );
}
