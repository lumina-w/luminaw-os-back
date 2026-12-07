import { Children, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  Button,
  Dialog,
  Field,
  Input,
  PasswordInput,
  Select,
  Stepper,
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

/** Seconds before a mailed code can be sent again; the code itself lives ten minutes. */
export const RESEND_SECONDS = 60;

/** Shows or hides a block by easing its height and opacity, so the form never jumps. */
function Reveal({ show, children }: { show: boolean; children: ReactNode }) {
  return (
    <div
      aria-hidden={!show}
      inert={!show}
      className={`grid transition-[grid-template-rows,opacity] duration-(--w-duration-moderate) ease-out motion-reduce:transition-none ${
        show ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
      }`}
    >
      <div className={show ? 'min-h-0' : 'min-h-0 overflow-hidden'}>{children}</div>
    </div>
  );
}

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Counts down to a moment, ticking once a second while there is time left. */
function useSecondsUntil(moment: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (moment === null) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [moment]);
  return moment === null ? 0 : Math.max(0, Math.ceil((moment - now) / 1000));
}

/**
 * Two steps in the sign-in card. Step one proves it is the person: with the email written they
 * choose a code mailed to it or one from their authenticator app. The email method shows only the
 * send button until a code is on its way; then the code input and the verify button open, the send
 * button locks and a countdown lets them resend after RESEND_SECONDS. A verified code moves to step
 * two, the new password. Whoever lost the email or the app asks an owner in a dialog over step one.
 */
export function PasswordResetForm({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  const { notify } = useToast();
  const r = t.auth.recovery;
  const p = r.placeholders;
  const [method, setMethod] = useState<Method | ''>('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [resendAt, setResendAt] = useState<number | null>(null);
  const [sendingCode, setSendingCode] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const secondsLeft = useSecondsUntil(resendAt);
  const verified = !!resetToken;
  const validEmail = EMAIL_PATTERN.test(email.trim());
  const showSend = method === 'email';
  const showCode = method === 'authenticator' || (method === 'email' && codeSent);
  const canVerify = !!method && validEmail && showCode && CODE_PATTERN.test(code);
  const complete = verified && !!password && !!confirm;
  // A locked verification still says why; so do the password inputs until it is verified.
  const locked = verified ? { disabled: true, disabledReason: r.alreadyVerified } : {};
  const waiting = verified ? {} : { disabled: true, disabledReason: r.verifyFirst };
  // The email comes first; the method opens with it.
  const methodLock = locked.disabled
    ? locked
    : validEmail
      ? {}
      : { disabled: true, disabledReason: r.emailFirst };

  function restart() {
    setCodeSent(false);
    setResendAt(null);
    setCode('');
  }

  function failure(err: unknown, fallback: string) {
    const recovery = err instanceof ApiError ? err : null;
    if (recovery?.status === 429) return r.throttled;
    if (recovery?.code === 'invalid_recovery') return r.invalid;
    if (recovery?.code === 'reset_expired') return r.expired;
    return errorMessage(err, fallback);
  }

  async function sendCode() {
    if (!validEmail || sendingCode || verified) return;
    setSendingCode(true);
    try {
      await apiRequest('/api/v1/auth/password-reset/code/', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setCodeSent(true);
      setCode('');
      setResendAt(Date.now() + RESEND_SECONDS * 1000);
      notify('success', r.successTitle, r.codeSent);
    } catch (err) {
      notify('danger', r.errorTitle, failure(err, r.error));
    } finally {
      setSendingCode(false);
    }
  }

  async function verify() {
    if (!canVerify || verifying || verified) return;
    setVerifying(true);
    try {
      const answer = await apiRequest<{ reset_token: string }>(
        '/api/v1/auth/password-reset/verify/',
        {
          method: 'POST',
          body: JSON.stringify({ method, email: email.trim(), token: code }),
        },
      );
      setResetToken(answer.reset_token);
      setResendAt(null);
      notify('success', r.successTitle, r.verified);
    } catch (err) {
      notify('danger', r.errorTitle, failure(err, r.error));
      setCode('');
    } finally {
      setVerifying(false);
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
        body: JSON.stringify({ reset_token: resetToken, new_password: password }),
      });
      notify('success', r.successTitle, r.done);
      onBack();
    } catch (err) {
      const recovery = err instanceof ApiError ? err : null;
      if (recovery?.code === 'reset_expired') {
        setResetToken('');
        restart();
      }
      notify('danger', r.errorTitle, failure(err, r.error));
    } finally {
      setSaving(false);
    }
  }

  const step = verified ? 2 : 1;

  return (
    <form className="grid gap-(--w-space-6)" onSubmit={submit} noValidate>
      <Stepper
        current={step}
        steps={[{ label: r.steps.verify }, { label: r.steps.password }]}
        progressLabel={r.steps.progress.replace('{step}', String(step))}
      />
      <Reveal show={step === 1}>
        <div className="grid gap-(--w-space-6)">
          <div className="grid">
            <div className="grid gap-(--w-space-4) sm:grid-cols-2">
              <Field label={t.auth.email} placeholder={p.email} required>
                {(control) => (
                  <Input
                    {...control}
                    {...locked}
                    type="email"
                    name="email"
                    autoComplete="username"
                    maxLength={254}
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value.replace(/\s/g, ''));
                      restart();
                    }}
                  />
                )}
              </Field>
              <Field label={r.method} required>
                {(control) => (
                  <Select
                    {...control}
                    {...methodLock}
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
                      restart();
                    }}
                  />
                )}
              </Field>
            </div>
            <Reveal show={showSend && !codeSent}>
              <div className="flex justify-end pt-(--w-space-4)">
                <Button
                  type="button"
                  variant="secondary"
                  icon="paper-plane-tilt"
                  loading={sendingCode}
                  loadingLabel={r.sendingCode}
                  disabled={verified || !validEmail}
                  disabledReason={verified ? r.alreadyVerified : r.emailFirst}
                  onClick={() => void sendCode()}
                >
                  {r.sendCode}
                </Button>
              </div>
            </Reveal>
            <Reveal show={showCode}>
              <div className="grid gap-(--w-space-4) pt-(--w-space-4) sm:grid-cols-2 sm:items-end">
                <Field
                  label={method === 'authenticator' ? r.appCode : r.emailCode}
                  placeholder={p.code}
                  required
                >
                  {(control) => (
                    <Input
                      {...control}
                      {...locked}
                      name="token"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={code}
                      onChange={(event) => setCode(digits(event.target.value))}
                    />
                  )}
                </Field>
                <div className="flex justify-end sm:justify-start">
                  <Button
                    type="button"
                    variant="primary"
                    icon="shield-check"
                    loading={verifying}
                    loadingLabel={r.verifying}
                    disabled={verified || !canVerify}
                    disabledReason={verified ? r.alreadyVerified : t.common.completeFields}
                    onClick={() => void verify()}
                  >
                    {r.verify}
                  </Button>
                </div>
              </div>
            </Reveal>
            <Reveal show={showSend && codeSent && !verified}>
              <div className="flex flex-wrap items-center justify-between gap-(--w-space-3) pt-(--w-space-4)">
                <Text as="span" variant="body-sm" tone="secondary">
                  {secondsLeft > 0
                    ? r.resendIn.replace('{time}', clock(secondsLeft))
                    : r.resendReady}
                </Text>
                <div className="flex flex-nowrap gap-(--w-space-3)">
                  <Button
                    type="button"
                    variant="secondary"
                    icon="paper-plane-tilt"
                    disabled
                    disabledReason={r.codeAlreadySent}
                  >
                    {r.sendCode}
                  </Button>
                  <Button
                    type="button"
                    variant="tertiary"
                    loading={sendingCode}
                    loadingLabel={r.sendingCode}
                    disabled={secondsLeft > 0}
                    disabledReason={r.resendWait}
                    onClick={() => void sendCode()}
                  >
                    {r.resendCode}
                  </Button>
                </div>
              </div>
            </Reveal>
          </div>
          <Actions>
            <Button type="button" variant="secondary" icon="arrow-left" onClick={onBack}>
              {r.backToSignIn}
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
        </div>
      </Reveal>
      <Reveal show={step === 2}>
        <div className="grid gap-(--w-space-6)">
          <div className="grid gap-(--w-space-4) sm:grid-cols-2">
            <Field label={r.newPassword} placeholder={p.password} required>
              {(control) => (
                <PasswordInput
                  {...control}
                  {...waiting}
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
                  {...waiting}
                  name="confirm_password"
                  autoComplete="new-password"
                  revealLabel={t.auth.showPassword}
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                />
              )}
            </Field>
          </div>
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
        </div>
      </Reveal>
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
      <div className="grid gap-(--w-space-4) sm:grid-cols-2">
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
        <Field label={r.details} placeholder={p.details} required className="sm:col-span-2">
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
      </div>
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
