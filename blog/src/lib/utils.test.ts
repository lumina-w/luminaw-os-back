import { describe, expect, it } from 'vitest';

import {
  calculateReadTime,
  isValidEmail,
  isValidUsername,
  normalizeEmail,
  normalizeUsername,
  safeCallbackUrl,
  slugify,
} from '@/lib/utils';

describe('utils', () => {
  it('creates stable slugs from Spanish titles', () => {
    expect(slugify('Qué construimos en Lúmina W')).toBe('que-construimos-en-lumina-w');
  });

  it('normalizes and validates usernames', () => {
    expect(normalizeUsername('Valentina Ramírez')).toBe('valentina-ramirez');
    expect(isValidUsername('valentina-ramirez')).toBe(true);
    expect(isValidUsername('x')).toBe(false);
    expect(isValidUsername('Mayúsculas')).toBe(false);
  });

  it('enforces the minimum reading time', () => {
    expect(calculateReadTime('corto')).toBe(3);
    expect(calculateReadTime(Array.from({ length: 401 }, () => 'palabra').join(' '))).toBe(3);
    expect(calculateReadTime(Array.from({ length: 1001 }, () => 'palabra').join(' '))).toBe(6);
  });

  it('normalizes and validates emails', () => {
    expect(normalizeEmail('  Ana@Example.COM ')).toBe('ana@example.com');
    expect(normalizeEmail(null)).toBe('');
    expect(isValidEmail('ana@example.com')).toBe(true);
    expect(isValidEmail('ana@example')).toBe(false);
    expect(isValidEmail('ana example@x.co')).toBe(false);
    expect(isValidEmail(`${'a'.repeat(250)}@x.co`)).toBe(false);
  });

  it('only accepts internal callback URLs', () => {
    expect(safeCallbackUrl('/posts/x')).toBe('/posts/x');
    expect(safeCallbackUrl('https://evil.test')).toBe('/');
    expect(safeCallbackUrl('//evil.test')).toBe('/');
    expect(safeCallbackUrl('/\\evil.test')).toBe('/');
    expect(safeCallbackUrl(undefined, '/me')).toBe('/me');
  });
});
