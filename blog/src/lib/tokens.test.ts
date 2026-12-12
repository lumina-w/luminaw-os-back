import { describe, expect, it } from 'vitest';

import { hashToken, normalizeCode, randomCode, randomToken } from '@/lib/tokens';

describe('tokens', () => {
  it('generates long, unique, URL-safe tokens', () => {
    const a = randomToken();
    const b = randomToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('hashes with SHA-256 hex, deterministically', () => {
    // Mismo valor que calcula la migración 20260929120000 en SQL.
    expect(hashToken('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(hashToken('abc')).toBe(hashToken('abc'));
    expect(hashToken('abc')).not.toBe(hashToken('abd'));
  });
});

describe('codes', () => {
  it('generates 8 unambiguous alphanumeric characters', () => {
    for (let i = 0; i < 50; i++) expect(randomCode()).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
  });

  it('normalizes case, spaces and dashes', () => {
    expect(normalizeCode(' abcd-2345 ')).toBe('ABCD2345');
  });
});
