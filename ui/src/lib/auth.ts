/** Digits of a one-time code from an authenticator app or an email. */
export const CODE_LENGTH = 6;

const CODE_PATTERN = new RegExp(`^\\d{${CODE_LENGTH}}$`);

/** Keeps only the digits a code can hold, so a pasted "123 456" becomes "123456". */
export function codeDigits(value: string): string {
  return value.replace(/\D/g, '').slice(0, CODE_LENGTH);
}

export function isCode(value: string): boolean {
  return CODE_PATTERN.test(value);
}

/**
 * One "@" between a local part and a domain with an inner dot, no whitespace. Checked without a
 * regular expression so a long crafted input costs linear time (no backtracking).
 */
export function isEmail(value: string): boolean {
  const email = value.trim();
  if (/\s/.test(email)) return false;
  const at = email.indexOf('@');
  if (at < 1 || at !== email.lastIndexOf('@')) return false;
  const domain = email.slice(at + 1);
  const dot = domain.lastIndexOf('.');
  return dot > 0 && dot < domain.length - 1;
}

/** Seconds as m:ss, for a resend countdown. */
export function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
