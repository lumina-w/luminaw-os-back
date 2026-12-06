import { Field, Input } from '@lumina-w/w-ui';
import { useLanguage } from '../../contexts/LanguageContext';
import { ApiError } from '../../lib/api';

export const CODE_PATTERN = /^[0-9]{6}$/;

/** Every sign-in email belongs to the company domain. */
export const COMPANY_EMAIL_DOMAIN = 'luminaw.co';

export type Outcome = { tone: 'success' | 'danger'; message: string } | null;

/** The first message the API gave for `field`, if any. */
export function fieldError(error: unknown, field: string): string | undefined {
  if (!(error instanceof ApiError) || !error.payload || typeof error.payload !== 'object') {
    return undefined;
  }
  const value = (error.payload as Record<string, unknown>)[field];
  return Array.isArray(value) ? value.join(' ') : undefined;
}

/** A banner for a failed save, unless a field already shows the reason. */
export function failure(error: unknown, fallback: string, fields: string[]): Outcome {
  if (['token', ...fields].some((field) => fieldError(error, field))) return null;
  return { tone: 'danger', message: error instanceof ApiError ? error.message : fallback };
}

export function CodeField({
  value,
  onChange,
  error,
  name = 'token',
  label,
  helper,
}: {
  value: string;
  onChange: (next: string) => void;
  error?: string;
  name?: string;
  label?: string;
  helper?: string;
}) {
  const { t } = useLanguage();
  return (
    <Field label={label ?? t.profile.code} helper={helper} error={error} required>
      {(control) => (
        <Input
          {...control}
          name={name}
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
