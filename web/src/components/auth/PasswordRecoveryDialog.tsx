import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Button, Dialog, Field, Input, Select, Text, Textarea } from '@lumina-w/w-ui';
import { useLanguage } from '../../contexts/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiError, apiRequest } from '../../lib/api';
import {
  CODE_PATTERN,
  CodeField,
  EMAIL_PATTERN,
  errorMessage,
  onlyNameCharacters,
} from '../profile/profileFields';

type Reason = 'email' | 'authenticator' | 'password';
type Admin = { id: number; name: string };

function Actions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap justify-end gap-(--w-space-3)">{children}</div>;
}

function Title({ children }: { children: ReactNode }) {
  return (
    <Text as="span" variant="heading-sm">
      {children}
    </Text>
  );
}

/** Email, a fresh authenticator code and the new password, always all three. */
function ResetForm({ onDone, onAskAdmin }: { onDone: () => void; onAskAdmin: () => void }) {
  const { t } = useLanguage();
  const { notify } = useToast();
  const r = t.auth.recovery;
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const complete = EMAIL_PATTERN.test(email.trim()) && CODE_PATTERN.test(code) && !!password;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!complete || saving) return;
    if (password !== confirm) {
      notify('danger', r.errorTitle, r.mismatch);
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/api/v1/auth/password-reset/', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), token: code, new_password: password }),
      });
      notify('success', r.successTitle, r.done);
      onDone();
    } catch (err) {
      const recovery = err instanceof ApiError ? err : null;
      const message =
        recovery?.status === 429
          ? r.throttled
          : recovery?.code === 'invalid_recovery'
            ? r.invalid
            : errorMessage(err, r.error);
      notify('danger', r.errorTitle, message);
      setCode('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="grid gap-(--w-space-4) pt-(--w-space-4)" onSubmit={submit} noValidate>
      <Text variant="body-sm" tone="secondary">
        {r.description}
      </Text>
      <Field label={t.auth.email} required>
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
      <CodeField value={code} onChange={setCode} />
      <Field label={r.newPassword} required>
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
      <Field label={r.confirmPassword} required>
        {(control) => (
          <Input
            {...control}
            type="password"
            name="confirm_password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
        )}
      </Field>
      <Button
        type="submit"
        icon="check"
        className="w-full"
        loading={saving}
        loadingLabel={r.submitting}
        disabled={!complete || !confirm}
        disabledReason={t.common.completeFields}
      >
        {r.submit}
      </Button>
      <div className="grid justify-items-center gap-(--w-space-1) text-center">
        <Text as="span" variant="body-sm" tone="secondary">
          {r.lostAccess}
        </Text>
        <Button type="button" variant="tertiary" onClick={onAskAdmin}>
          {r.askAdmin}
        </Button>
      </div>
    </form>
  );
}

/** A request an owner of the person's choice receives as a task. */
function AdminRequestForm({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const { t } = useLanguage();
  const { notify } = useToast();
  const r = t.auth.recovery;
  const [admins, setAdmins] = useState<Admin[] | null>(null);
  const [admin, setAdmin] = useState('');
  const [reason, setReason] = useState<Reason | ''>('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<Admin[]>('/api/v1/auth/recovery/admins/', { signal: request.signal })
      .then((list) => {
        if (request.signal.aborted) return;
        setAdmins(list);
        if (list.length === 1) setAdmin(String(list[0]!.id));
      })
      .catch(() => {
        if (!request.signal.aborted) setAdmins([]);
      });
    return () => request.abort();
  }, []);

  const needsEmail = reason !== 'email';
  const complete =
    !!admin &&
    !!reason &&
    name.trim().split(/\s+/).length >= 2 &&
    (!needsEmail || EMAIL_PATTERN.test(email.trim())) &&
    !!details.trim();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!complete || sending) return;
    setSending(true);
    try {
      await apiRequest('/api/v1/auth/recovery/requests/', {
        method: 'POST',
        body: JSON.stringify({
          admin: Number(admin),
          reason,
          name: name.trim().replace(/\s+/g, ' '),
          email: needsEmail ? email.trim() : '',
          details: details.trim(),
        }),
      });
      const chosen = admins?.find((item) => String(item.id) === admin)?.name ?? '';
      notify('success', r.successTitle, r.sent.replace('{name}', chosen));
      onDone();
    } catch (err) {
      const message =
        err instanceof ApiError && err.status === 429
          ? r.throttled
          : errorMessage(err, r.sendError);
      notify('danger', r.errorTitle, message);
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="grid gap-(--w-space-4) pt-(--w-space-4)" onSubmit={submit} noValidate>
      <Text variant="body-sm" tone="secondary">
        {admins && admins.length === 0 ? r.noAdmins : r.requestDescription}
      </Text>
      <Field label={r.admin} required>
        {(control) => (
          <Select
            {...control}
            name="admin"
            options={(admins ?? []).map((item) => ({ value: String(item.id), label: item.name }))}
            emptyText={r.noAdmins}
            value={admin}
            onValueChange={setAdmin}
          />
        )}
      </Field>
      <Field label={r.reason} required>
        {(control) => (
          <Select
            {...control}
            name="reason"
            options={(['email', 'authenticator', 'password'] as const).map((value) => ({
              value,
              label: r.reasons[value],
            }))}
            emptyText={t.common.noOptions}
            value={reason}
            onValueChange={(next) => setReason(next as Reason)}
          />
        )}
      </Field>
      <Field label={r.name} required>
        {(control) => (
          <Input
            {...control}
            name="name"
            autoComplete="name"
            maxLength={150}
            value={name}
            onChange={(event) => setName(onlyNameCharacters(event.target.value))}
          />
        )}
      </Field>
      {needsEmail && (
        <Field label={r.email} required>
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
      )}
      <Field label={r.details} required>
        {(control) => (
          <Textarea
            {...control}
            name="details"
            rows={3}
            maxLength={2000}
            value={details}
            onChange={(event) => setDetails(event.target.value)}
          />
        )}
      </Field>
      <Actions>
        <Button type="button" variant="secondary" icon="arrow-left" onClick={onBack}>
          {r.back}
        </Button>
        <Button
          type="submit"
          icon="paper-plane-tilt"
          loading={sending}
          loadingLabel={r.sending}
          disabled={!complete}
          disabledReason={t.common.completeFields}
        >
          {r.send}
        </Button>
      </Actions>
    </form>
  );
}

/**
 * Signed-out recovery from the sign-in page. Resetting the password always takes the email and a
 * code of the authenticator app; whoever lost either asks an administrator in a dialog that takes
 * the place of this one, and going back returns here. Every outcome is a toast.
 */
export function PasswordRecoveryDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLanguage();
  const r = t.auth.recovery;
  const [view, setView] = useState<'reset' | 'request'>('reset');

  useEffect(() => {
    if (!open) setView('reset');
  }, [open]);

  return (
    <>
      <Dialog
        size="narrow"
        open={open && view === 'reset'}
        title={<Title>{r.title}</Title>}
        onClose={onClose}
      >
        {open && view === 'reset' && (
          <ResetForm onDone={onClose} onAskAdmin={() => setView('request')} />
        )}
      </Dialog>
      <Dialog
        size="narrow"
        open={open && view === 'request'}
        title={<Title>{r.requestTitle}</Title>}
        onClose={() => setView('reset')}
      >
        {open && view === 'request' && (
          <AdminRequestForm onBack={() => setView('reset')} onDone={onClose} />
        )}
      </Dialog>
    </>
  );
}
