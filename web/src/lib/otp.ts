/**
 * The six digits of a one-time code. Authenticator apps show and copy codes as
 * "123 456", so the input keeps every digit it gets and drops the rest; a
 * maxLength on the input would cut a pasted "123 456" to "123 45" first.
 */
export function otpDigits(value: string): string {
  return value.replace(/[^0-9]/g, '').slice(0, 6);
}
