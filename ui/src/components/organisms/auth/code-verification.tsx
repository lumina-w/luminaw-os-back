'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Input } from '@/components/atoms/form/form';
import { Field } from '@/components/molecules/field/field';
import { clock, codeDigits, isCode } from '@/components/organisms/auth/auth-utils';
import { useSecondsUntil } from '@/components/organisms/auth/use-seconds-until';

export interface CodeVerificationLabels {
  /** Names where the code comes from ("Code from your authenticator app"). */
  code: string;
  codePlaceholder: string;
  submit: string;
  pending: string;
  /** Why submit waits: the code does not hold six digits yet. */
  fillRequired: string;
  /** Asks for a new code; shown with `onResend`. */
  resend?: string;
  resending?: string;
  /** Why resend is locked, with the time left as m:ss ("Resend in 0:42"). */
  resendIn?: (time: string) => string;
  /** Another way to prove it is the person ("Use another method"); shown with `onAlternative`. */
  alternative?: string;
}

export interface CodeVerificationProps {
  labels: CodeVerificationLabels;
  /** The product reports the outcome in a toast, outside the form. */
  onSubmit: (code: string) => void;
  pending?: boolean;
  /** Mailed or texted codes: asks for another one. Authenticator codes need no resend. */
  onResend?: () => void;
  resending?: boolean;
  /** When resend unlocks, in epoch milliseconds; null or past means now. */
  resendAvailableAt?: number | null;
  onAlternative?: () => void;
}

/**
 * One six-digit code: the second step of a sign-in, an email confirmation or the last step of
 * linking an authenticator app. The input and its submit button share a row (stacked below the
 * small breakpoint); resend (secondary) and the alternative (tertiary) follow at full width.
 * Pasted spaces and dashes are dropped as the person types.
 */
export function CodeVerification({
  labels,
  onSubmit,
  pending = false,
  onResend,
  resending = false,
  resendAvailableAt = null,
  onAlternative,
}: CodeVerificationProps) {
  const [code, setCode] = useState('');
  const secondsLeft = useSecondsUntil(resendAvailableAt);
  const resendLocked = secondsLeft > 0;
  const resendLabel =
    resendLocked && labels.resendIn ? labels.resendIn(clock(secondsLeft)) : (labels.resend ?? '');
  const filled = isCode(code);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!filled || pending) return;
    onSubmit(code);
  }

  const resend = onResend && labels.resend;
  const alternative = onAlternative && labels.alternative;

  return (
    <form className="w-auth-form" noValidate onSubmit={submit}>
      <div className="w-auth-inline">
        <Field label={labels.code} placeholder={labels.codePlaceholder} required>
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
          loading={pending}
          loadingLabel={labels.pending}
          disabled={!filled}
          disabledReason={labels.fillRequired}
        >
          {labels.submit}
        </Button>
      </div>
      {(resend || alternative) && (
        <div className="w-auth-actions">
          {resend && (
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
          {alternative && (
            <Button type="button" variant="tertiary" onClick={onAlternative}>
              {labels.alternative}
            </Button>
          )}
        </div>
      )}
    </form>
  );
}
