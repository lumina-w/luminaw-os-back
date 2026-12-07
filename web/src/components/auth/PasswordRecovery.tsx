import { Children, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  Button,
  Dialog,
  Field,
  Input,
  PasswordInput,
  Select,
  Text,
  Textarea,
} from '@lumina-w/w-ui';
import { useLanguage } from '../../contexts/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiError, apiRequest } from '../../lib/api';
import {
  CODE_PATTERN,
  EMAIL_PATTERN,
  errorMessage,
  onlyNameCharacters,
} from '../profile/profileFields';

type Method = 'email' | 'authenticator';
type Reason = 'email' | 'authenticator' | 'password';
type Owner = { id: number; name: string };

/** Buttons always share one row: one sits on the right, two or more are centred. */
export function Actions({ children }: { children: ReactNode }) {
  const align = Children.count(children) > 1 ? 'justify-center' : 'justify-end';
  return <div className={`flex flex-nowrap ${align} gap-(--w-space-3)`}>{children}</div>;
}

function Title({ children }: { children: ReactNode }) {
  return (
    <Text as="span" variant="heading-sm">
      {children}
    </Text>
  );
}

function digits(value: string) {
  return value.replace(/[^0-9]/g, '').slice(0, 6);
}

/**
 * Email, a one-time code and the new password. The person chooses whether the code is mailed to
 * them or read from their authenticator app. It takes the place of the sign-in form in the same
 * card; whoever lost the email or the app asks an owner in a dialog over it.
 */
export function PasswordResetForm({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  const { notify } = useToast();
  const r = t.auth.recovery;
  const p = r.placeholders;
  const [method, setMethod] = useState<Method | ''>('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const validEmail = EMAIL_PATTERN.test(email.trim());
  const complete = !!method && validEmail && CODE_PATTERN.test(code) && !!password && !!confirm;

  function failure(err: unknown, fallback: string) {
    const recovery = err instanceof ApiError ? err : null;
    return recovery?.status === 429
      ? r.throttled
      : recovery?.code === 'invalid_recovery'
        ? r.invalid
        : errorMessage(err, fallback);
  }

  async function sendCode() {
    if (!validEmail || sendingCode) return;
    setSendingCode(true);
    try {
      await apiRequest('/api/v1/auth/password-reset/code/', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      notify('success', r.successTitle, r.codeSent);
    } catch (err) {
      notify('danger', r.errorTitle, failure(err, r.error));
    } finally {
      setSendingCode(false);
    }
  }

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
        body: JSON.stringify({ method, email: email.trim(), token: code, new_password: password }),
      });
      notify('success', r.successTitle, r.done);
      onBack();
    } catch (err) {
      notify('danger', r.errorTitle, failure(err, r.error));
      setCode('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="grid gap-(--w-space-6)" onSubmit={submit} noValidate>
      <Field label={r.method} required>
        {(control) => (
          <Select
            {...control}
            name="method"
            placeholder={p.choose}
            options={(['email', 'authenticator'] as const).map((value) => ({
              value,
              label: r.methods[value],
            }))}
            emptyText={t.common.noOptions}
            value={method}
            onValueChange={(next) => {
              setMethod(next as Method);
              setCode('');
            }}
          />
        )}
      </Field>
      <Field label={t.auth.email} placeholder={p.email} required>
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
      {method && (
        <Field label={method === 'email' ? r.emailCode : r.appCode} placeholder={p.code} required>
          {(control) =>
            method === 'email' ? (
              <div className="flex flex-nowrap items-start gap-(--w-space-3)">
                <Input
                  {...control}
                  name="token"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  className="min-w-0 flex-1"
                  value={code}
                  onChange={(event) => setCode(digits(event.target.value))}
                />
                <Button
                  type="button"
                  variant="secondary"
                  icon="paper-plane-tilt"
                  loading={sendingCode}
                  loadingLabel={r.sendingCode}
                  disabled={!validEmail}
                  disabledReason={t.common.completeFields}
                  onClick={() => void sendCode()}
                >
                  {r.sendCode}
                </Button>
              </div>
            ) : (
              <Input
                {...control}
                name="token"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(event) => setCode(digits(event.target.value))}
              />
            )
          }
        </Field>
      )}
      <Field label={r.newPassword} placeholder={p.password} required>
        {(control) => (
          <PasswordInput
            {...control}
            name="new_password"
            autoComplete="new-password"
            revealLabel={t.auth.showPassword}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        )}
      </Field>
      <Field label={r.confirmPassword} placeholder={p.password} required>
        {(control) => (
          <PasswordInput
            {...control}
            name="confirm_password"
            autoComplete="new-password"
            revealLabel={t.auth.showPassword}
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
        )}
      </Field>
      <Actions>
        <Button type="button" variant="secondary" icon="arrow-left" onClick={onBack}>
          {r.backToSignIn}
        </Button>
        <Button
          type="submit"
          icon="check"
          loading={saving}
          loadingLabel={r.submitting}
          disabled={!complete}
          disabledReason={t.common.completeFields}
        >
          {r.submit}
        </Button>
      </Actions>
      <div className="grid justify-items-center gap-(--w-space-1) text-center">
        <Text as="span" variant="body-sm" tone="secondary">
          {r.lostAccess}
        </Text>
        <Button type="button" variant="tertiary" onClick={() => setAsking(true)}>
          {r.askAdmin}
        </Button>
      </div>
      <OwnerRequestDialog open={asking} onClose={() => setAsking(false)} />
    </form>
  );
}

/** A request an owner of the person's choice receives as a task and an email. */
function OwnerRequestForm({ onClose }: { onClose: () => void }) {
  const { t } = useLanguage();
  const { notify } = useToast();
  const r = t.auth.recovery;
  const p = r.placeholders;
  const [owners, setOwners] = useState<Owner[] | null>(null);
  const [owner, setOwner] = useState('');
  const [reason, setReason] = useState<Reason | ''>('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<Owner[]>('/api/v1/auth/recovery/owners/', { signal: request.signal })
      .then((list) => {
        if (request.signal.aborted) return;
        setOwners(list);
        if (list.length === 1) setOwner(String(list[0]!.id));
      })
      .catch(() => {
        if (request.signal.aborted) return;
        setOwners([]);
        notify('danger', r.errorTitle, r.ownersError);
      });
    return () => request.abort();
  }, [notify, r.errorTitle, r.ownersError]);

  const needsEmail = reason !== 'email';
  const complete =
    !!owner &&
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
          owner: Number(owner),
          reason,
          name: name.trim().replace(/\s+/g, ' '),
          email: needsEmail ? email.trim() : '',
          details: details.trim(),
        }),
      });
      const chosen = owners?.find((item) => String(item.id) === owner)?.name ?? '';
      notify('success', r.successTitle, r.sent.replace('{name}', chosen));
      onClose();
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
        {owners && owners.length === 0 ? r.noOwners : r.requestDescription}
      </Text>
      <Field label={r.owner} required>
        {(control) => (
          <Select
            {...control}
            name="owner"
            placeholder={p.choose}
            options={(owners ?? []).map((item) => ({ value: String(item.id), label: item.name }))}
            emptyText={r.noOwners}
            value={owner}
            onValueChange={setOwner}
          />
        )}
      </Field>
      <Field label={r.reason} required>
        {(control) => (
          <Select
            {...control}
            name="reason"
            placeholder={p.choose}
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
      <Field label={r.name} placeholder={p.name} required>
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
        <Field label={r.email} placeholder={p.email} required>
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
      <Field label={r.details} placeholder={p.details} required>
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
        <Button type="button" variant="secondary" icon="x" onClick={onClose}>
          {r.cancel}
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

/** The one dialog of the sign-in flow: it opens over the reset form. */
function OwnerRequestDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLanguage();
  return (
    <Dialog
      size="narrow"
      open={open}
      title={<Title>{t.auth.recovery.requestTitle}</Title>}
      onClose={onClose}
    >
      {open && <OwnerRequestForm onClose={onClose} />}
    </Dialog>
  );
}
