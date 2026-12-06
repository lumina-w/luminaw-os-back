import { Field, Input } from '@lumina-w/w-ui';
import { useLanguage } from '../../contexts/LanguageContext';
import { ApiError } from '../../lib/api';

export const CODE_PATTERN = /^[0-9]{6}$/;

/** Every sign-in email belongs to the company domain. */
export const COMPANY_EMAIL_DOMAIN = 'luminaw.co';

/** Photo formats the API re-encodes; anything else is refused before upload. */
export const PHOTO_ACCEPT = 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp';

/** The username is always the part of the email before "@". */
export function usernameOf(email: string) {
  return email.trim().split('@')[0] ?? '';
}

/** The sentence a toast shows for a failed save: the API's first field message, else its detail. */
export function errorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) return fallback;
  const payload = error.payload;
  if (payload && typeof payload === 'object') {
    for (const value of Object.values(payload as Record<string, unknown>)) {
      if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
    }
  }
  return error.message || fallback;
}

export function CodeField({
  value,
  onChange,
  name = 'token',
  label,
}: {
  value: string;
  onChange: (next: string) => void;
  name?: string;
  label?: string;
}) {
  const { t } = useLanguage();
  return (
    <Field label={label ?? t.profile.code} required>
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

/** Keeps what a name may hold: letters of any language, spaces, apostrophes, hyphens and dots. */
export function onlyNameCharacters(value: string) {
  return value.replace(/[^\p{L}\s'.-]/gu, '');
}

/** A document number: digits only, or letters and digits for a passport. */
export function onlyDocumentCharacters(value: string, passport: boolean) {
  return passport ? value.toUpperCase().replace(/[^A-Z0-9]/g, '') : value.replace(/[^0-9]/g, '');
}

export const DOCUMENT_TYPES = ['cc', 'ce', 'ti', 'pa', 'ppt'] as const;

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Same rule as the API: digits, an optional leading "+", single spaces or hyphens between groups. */
export const PHONE_PATTERN = /^\+?[0-9](?:[ -]?[0-9]){6,14}$/;

export function onlyPhoneCharacters(value: string): string {
  return value.replace(/[^0-9+ -]/g, '').replace(/(?!^)\+/g, '');
}
