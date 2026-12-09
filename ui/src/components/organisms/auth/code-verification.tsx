'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Input } from '@/components/atoms/form/form';
import { Field } from '@/components/molecules/field/field';
import { Notice } from '@/components/molecules/notice/notice';
import { clock, codeDigits, isCode } from '@/components/organisms/auth/auth-utils';
import { useSecondsUntil } from '@/components/organisms/auth/use-seconds-until';

export interface CodeVerificationLabels {
  /** Names where the code comes from ("Code from your authenticator app"). */
  code: string;
  codePlaceholder: string;
  submit: string;
  pending: string;
  /** Under the input when it does not hold six digits. */
  invalidCode: string;
  /** Asks for a new code; shown with `onResend`. */
  resend?: string;
  resending?: string;
  /** Why resend is locked, with the time left as m:ss ("Resend in 0:42"). */
  resendIn?: (time: string) => string;
  /** Another way to prove it is the person ("Use a recovery code"); shown with `onAlternative`. */
  alternative?: string;
}

export interface CodeVerificationProps {
  labels: CodeVerificationLabels;
  onSubmit: (code: string) => void;
  pending?: boolean;
  error?: ReactNode;
  /** Mailed or texted codes: asks for another one. Authenticator codes need no resend. */
  onResend?: () => void;
  resending?: boolean;
  /** When resend unlocks, in epoch milliseconds; null or past means now. */
  resendAvailableAt?: number | null;
  onAlternative?: () => void;
}

/**
 * One six-digit code: the second step of a sign-in, an email confirmation or the last step of
 * linking an authenticator app. Pasted spaces and dashes are dropped as the person types.
 */
export function CodeVerification({
  labels,
  onSubmit,
  pending = false,
  error,
  onResend,
  resending = false,
  resendAvailableAt = null,
  onAlternative,
}: CodeVerificationProps) {
  const [code, setCode] = useState('');
  const [checked, setChecked] = useState(false);
  const secondsLeft = useSecondsUntil(resendAvailableAt);
  const resendLocked = secondsLeft > 0;
  const resendLabel =
    resendLocked && labels.resendIn ? labels.resendIn(clock(secondsLeft)) : (labels.resend ?? '');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(true);
    if (pending || !isCode(code)) return;
    onSubmit(code);
  }

  return (
    <form className="w-auth-form" noValidate onSubmit={submit}>
      {error && <Notice tone="danger">{error}</Notice>}
      <Field
        label={labels.code}
        placeholder={labels.codePlaceholder}
        error={checked && !isCode(code) ? labels.invalidCode : undefined}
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
      <div className="w-auth-actions">
        {onResend && labels.resend && (
          <Button
            type="button"
            variant="secondary"
            icon="arrows-clockwise"
            loading={resending}
            loadingLabel={labels.resending}
            disabled={resendLocked}
            disabledReason={resendLabel}
            onClick={onResend}
          >
            {resendLabel}
          </Button>
        )}
        <Button type="submit" icon="shield-check" loading={pending} loadingLabel={labels.pending}>
          {labels.submit}
        </Button>
      </div>
      {onAlternative && labels.alternative && (
        <div className="w-auth-links">
          <Button type="button" variant="tertiary" onClick={onAlternative}>
            {labels.alternative}
          </Button>
        </div>
      )}
    </form>
  );
}
