import { describe, expect, it } from 'vitest';

import { hashPassword, PASSWORD_MIN, passwordError, verifyPassword } from '@/lib/password';

describe('passwordError', () => {
  it('requires the minimum length', () => {
    expect(passwordError('a'.repeat(PASSWORD_MIN - 1))).toMatch(/al menos/);
    expect(passwordError('a'.repeat(PASSWORD_MIN))).toBeNull();
  });

  it('rejects passwords bcrypt would truncate (over 72 bytes)', () => {
    expect(passwordError('a'.repeat(72))).toBeNull();
    expect(passwordError('a'.repeat(73))).toMatch(/larga/);
    // 40 caracteres de 2 bytes = 80 bytes
    expect(passwordError('ñ'.repeat(40))).toMatch(/larga/);
  });
});

describe('hash and verify', () => {
  it('accepts the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('una-clave-larga-123');
    expect(hash).not.toContain('una-clave-larga-123');
    expect(await verifyPassword('una-clave-larga-123', hash)).toBe(true);
    expect(await verifyPassword('otra-clave-larga-123', hash)).toBe(false);
  });

  it('never verifies an account without a password, but still spends the compare', async () => {
    expect(await verifyPassword('una-clave-larga-123', null)).toBe(false);
    expect(await verifyPassword('una-clave-larga-123', undefined)).toBe(false);
  });
});
