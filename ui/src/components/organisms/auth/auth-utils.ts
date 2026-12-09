/** Digits of a one-time code from an authenticator app or an email. */
export const CODE_LENGTH = 6;

const CODE_PATTERN = new RegExp(`^\\d{${CODE_LENGTH}}$`);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Keeps only the digits a code can hold, so a pasted "123 456" becomes "123456". */
export function codeDigits(value: string): string {
  return value.replace(/\D/g, '').slice(0, CODE_LENGTH);
}

export function isCode(value: string): boolean {
  return CODE_PATTERN.test(value);
}

export function isEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

/** Seconds as m:ss, for a resend countdown. */
export function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
