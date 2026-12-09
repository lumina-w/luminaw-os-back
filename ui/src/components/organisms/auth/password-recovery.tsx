'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Input, PasswordInput } from '@/components/atoms/form/form';
import { Select } from '@/components/atoms/select/select';
import { Field } from '@/components/molecules/field/field';
import { Stepper } from '@/components/molecules/stepper/stepper';
import { clock, codeDigits, isCode, isEmail } from '@/components/organisms/auth/auth-utils';
import { Reveal } from '@/components/organisms/auth/reveal';
import { useSecondsUntil } from '@/components/organisms/auth/use-seconds-until';

/** How the person proves it is them: a code mailed to them or one from their app. */
export type RecoveryMethod = 'email' | 'authenticator';

export interface PasswordRecoveryLabels {
  stepVerify: string;
  stepPassword: string;
  /** Accessible name of the step bar ("Step 1 of 2"). */
  progress: (step: number, total: number) => string;
  email: string;
  emailPlaceholder: string;
  method: string;
  methodPlaceholder: string;
  methods: Record<RecoveryMethod, string>;
  /** Text of the method menu when it has nothing to offer. */
  noMethods: string;
  /** Why the method waits ("Write your email first"). */
  emailFirst: string;
  sendCode: string;
  sendingCode: string;
  resendCode: string;
  resendIn: (time: string) => string;
  emailCode: string;
  appCode: string;
  codePlaceholder: string;
  verify: string;
  verifying: string;
  newPassword: string;
  newPasswordPlaceholder: string;
  passwordHelper: (minLength: number) => string;
  confirmPassword: string;
  confirmPasswordPlaceholder: string;
  revealPassword: string;
  save: string;
  saving: string;
  /** Why a button waits: a required field is still empty. */
  fillRequired: string;
  invalidEmail: string;
  passwordTooShort: (minLength: number) => string;
  passwordMismatch: string;
  /** Secondary button for whoever lost the email or the app; shown with `onLostAccess`. */
  lostAccess?: string;
  /** Tertiary button back to sign in; shown with `onCancel`. */
  cancel?: string;
}

export interface RecoveryVerification {
  email: string;
  method: RecoveryMethod;
  code: string;
}

export interface PasswordRecoveryProps {
  labels: PasswordRecoveryLabels;
  /** `verify` proves it is the person; once the product checked the code, `reset` sets the password. */
  step: 'verify' | 'reset';
  /** Methods offered, in order. With one, the menu is left out. */
  methods?: RecoveryMethod[];
  /** When the last email code was sent (epoch milliseconds); null until one is sent. */
  codeSentAt?: number | null;
  /** Seconds before another email code can be asked for. */
  resendSeconds?: number;
  minPasswordLength?: number;
  sending?: boolean;
  verifying?: boolean;
  saving?: boolean;
  /** The product reports every outcome in a toast, outside the form. */
  onSendCode: (email: string) => void;
  onVerify: (verification: RecoveryVerification) => void;
  onReset: (password: string) => void;
  onLostAccess?: () => void;
  onCancel?: () => void;
}

/**
 * Two steps in one card, shown by a Stepper. Step one: the email and the method side by side,
 * then the code with its verify button (an email code is sent first and resend waits
 * `resendSeconds`). Step two, once the product verified the code: the new password, typed
 * twice. Blocks open and close with an eased height and opacity transition.
 */
export function PasswordRecovery({
  labels,
  step,
  methods = ['email', 'authenticator'],
  codeSentAt = null,
  resendSeconds = 60,
  minPasswordLength = 12,
  sending = false,
  verifying = false,
  saving = false,
  onSendCode,
  onVerify,
  onReset,
  onLostAccess,
  onCancel,
}: PasswordRecoveryProps) {
  const [email, setEmail] = useState('');
  const [chosen, setChosen] = useState<RecoveryMethod | ''>(
    methods.length === 1 ? methods[0]! : '',
  );
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [checkedEmail, setCheckedEmail] = useState(false);
  const [checkedReset, setCheckedReset] = useState(false);
  const secondsLeft = useSecondsUntil(
    codeSentAt === null ? null : codeSentAt + resendSeconds * 1000,
  );

  const validEmail = isEmail(email);
  const codeSent = chosen === 'email' && codeSentAt !== null;
  const showCode = chosen === 'authenticator' || codeSent;
  const current = step === 'reset' ? 2 : 1;
  const emailError = checkedEmail && !validEmail ? labels.invalidEmail : undefined;
  const canSend = Boolean(email.trim() && chosen);
  const canVerify = Boolean(email.trim() && chosen && isCode(code));
  const resetFilled = Boolean(password && confirm);
  const resetErrors = {
    password:
      password.length < minPasswordLength ? labels.passwordTooShort(minPasswordLength) : undefined,
    confirm: confirm !== password ? labels.passwordMismatch : undefined,
  };

  function sendCode() {
    if (!canSend || sending) return;
    setCheckedEmail(true);
    if (!validEmail) return;
    setCode('');
    onSendCode(email.trim());
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 'verify') {
      if (!showCode) {
        sendCode();
        return;
      }
      if (!canVerify || verifying || !chosen) return;
      setCheckedEmail(true);
      if (!validEmail) return;
      onVerify({ email: email.trim(), method: chosen, code });
      return;
    }
    if (!resetFilled || saving) return;
    setCheckedReset(true);
    if (Object.values(resetErrors).some(Boolean)) return;
    onReset(password);
  }

  const resendLabel = secondsLeft > 0 ? labels.resendIn(clock(secondsLeft)) : labels.resendCode;
  const methodLock = validEmail ? {} : { disabled: true, disabledReason: labels.emailFirst };
  const lostAccess = onLostAccess && labels.lostAccess && step === 'verify';
  const cancel = onCancel && labels.cancel;

  return (
    <form className="w-auth-form" noValidate onSubmit={submit}>
      <Stepper
        current={current}
        steps={[{ label: labels.stepVerify }, { label: labels.stepPassword }]}
        progressLabel={labels.progress(current, 2)}
      />

      <Reveal open={step === 'verify'}>
        <div className="w-auth-form__fields">
          <div className="w-auth-grid">
            <Field
              className={methods.length > 1 ? undefined : 'w-auth-grid__wide'}
              label={labels.email}
              placeholder={labels.emailPlaceholder}
              error={emailError}
              required
            >
              {(control) => (
                <Input
                  {...control}
                  type="email"
                  name="email"
                  autoComplete="username"
                  maxLength={254}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value.replace(/\s/g, ''));
                    setCode('');
                  }}
                />
              )}
            </Field>
            {methods.length > 1 && (
              <Field label={labels.method} required>
                {(control) => (
                  <Select
                    {...control}
                    {...methodLock}
                    name="method"
                    placeholder={labels.methodPlaceholder}
                    emptyText={labels.noMethods}
                    options={methods.map((value) => ({ value, label: labels.methods[value] }))}
                    value={chosen}
                    onValueChange={(value) => {
                      setChosen(value as RecoveryMethod);
                      setCode('');
                    }}
                  />
                )}
              </Field>
            )}
          </div>
          <Reveal open={chosen === 'email' && !codeSent}>
            <div className="w-auth-actions">
              <Button
                type="button"
                icon="paper-plane-tilt"
                loading={sending}
                loadingLabel={labels.sendingCode}
                disabled={!canSend}
                disabledReason={labels.fillRequired}
                onClick={sendCode}
              >
                {labels.sendCode}
              </Button>
            </div>
          </Reveal>
          <Reveal open={showCode}>
            <div className="w-auth-form__fields">
              <div className="w-auth-inline">
                <Field
                  label={chosen === 'authenticator' ? labels.appCode : labels.emailCode}
                  placeholder={labels.codePlaceholder}
                  required
                >
                  {(control) => (
                    <Input
                      {...control}
                      name="code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      className="w-auth-code"
                      value={code}
                      onChange={(event) => setCode(codeDigits(event.target.value))}
                    />
                  )}
                </Field>
                <Button
                  type="submit"
                  icon="shield-check"
                  loading={verifying}
                  loadingLabel={labels.verifying}
                  disabled={!canVerify}
                  disabledReason={labels.fillRequired}
                >
                  {labels.verify}
                </Button>
              </div>
              {codeSent && (
                <div className="w-auth-actions">
                  <Button
                    type="button"
                    variant="ghost"
                    icon="arrows-clockwise"
                    loading={sending}
                    loadingLabel={labels.sendingCode}
                    disabled={secondsLeft > 0}
                    disabledReason={resendLabel}
                    onClick={sendCode}
                  >
                    {resendLabel}
                  </Button>
                </div>
              )}
            </div>
          </Reveal>
        </div>
      </Reveal>

      <Reveal open={step === 'reset'}>
        <div className="w-auth-form__fields">
          <div className="w-auth-grid">
            <Field
              label={labels.newPassword}
              placeholder={labels.newPasswordPlaceholder}
              helper={labels.passwordHelper(minPasswordLength)}
              error={checkedReset ? resetErrors.password : undefined}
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
              error={checkedReset ? resetErrors.confirm : undefined}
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
          <div className="w-auth-actions">
            <Button
              type="submit"
              icon="check"
              loading={saving}
              loadingLabel={labels.saving}
              disabled={!resetFilled}
              disabledReason={labels.fillRequired}
            >
              {labels.save}
            </Button>
          </div>
        </div>
      </Reveal>

      {(lostAccess || cancel) && (
        <div className="w-auth-actions">
          {lostAccess && (
            <Button type="button" variant="secondary" icon="user" onClick={onLostAccess}>
              {labels.lostAccess}
            </Button>
          )}
          {cancel && (
            <Button type="button" variant="tertiary" onClick={onCancel}>
              {labels.cancel}
            </Button>
          )}
        </div>
      )}
    </form>
  );
}
