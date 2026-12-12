import { otpDigits } from '@/lib/otp';

describe('otpDigits', () => {
  it('keeps the six digits of a code copied with a space', () => {
    expect(otpDigits('123 456')).toBe('123456');
    expect(otpDigits(' 123-456 ')).toBe('123456');
  });

  it('never keeps more than six digits', () => {
    expect(otpDigits('1234567')).toBe('123456');
  });
});
