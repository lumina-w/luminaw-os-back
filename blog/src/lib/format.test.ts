import { describe, expect, it } from 'vitest';

import { fmtDate, fmtDateLong, fmtRelative, initials, plural, yearOf } from '@/lib/format';

describe('dates use Colombia time', () => {
  it('does not roll a late evening post to the next day', () => {
    // 2026-04-29 22:00 en Bogotá (UTC-5) = 2026-04-30 03:00 UTC
    const iso = '2026-04-30T03:00:00.000Z';
    expect(fmtDate(iso)).toBe('29 abr 26');
    expect(fmtDateLong(iso)).toBe('29 de abril, 2026');
  });

  it('formats dates in English', () => {
    const iso = '2026-04-30T03:00:00.000Z';
    expect(fmtDate(iso, 'en')).toBe('Apr 29, 26');
    expect(fmtDateLong(iso, 'en')).toBe('April 29, 2026');
  });

  it('gets the year in Colombia time', () => {
    expect(yearOf('2027-01-01T03:00:00.000Z')).toBe(2026);
  });
});

describe('fmtRelative', () => {
  const now = new Date('2026-09-29T12:00:00.000Z');
  it('formats recent and older times in Spanish', () => {
    expect(fmtRelative('2026-09-29T11:59:40.000Z', 'es', now)).toBe('ahora');
    expect(fmtRelative('2026-09-29T11:30:00.000Z', 'es', now)).toBe('hace 30 minutos');
    expect(fmtRelative('2026-09-29T09:00:00.000Z', 'es', now)).toBe('hace 3 horas');
    expect(fmtRelative('2026-09-27T12:00:00.000Z', 'es', now)).toBe('hace 2 días');
  });

  it('formats in English', () => {
    expect(fmtRelative('2026-09-29T11:59:40.000Z', 'en', now)).toBe('now');
    expect(fmtRelative('2026-09-27T12:00:00.000Z', 'en', now)).toBe('2 days ago');
  });
});

describe('initials and plural', () => {
  it('uses first and last word', () => {
    expect(initials('Valentina Ramírez')).toBe('VR');
    expect(initials('Ana María Gómez López')).toBe('AL');
    expect(initials('wavival')).toBe('W');
    expect(initials('   ')).toBe('?');
  });

  it('pluralizes', () => {
    expect(plural(1, 'post', 'posts')).toBe('1 post');
    expect(plural(3, 'post', 'posts')).toBe('3 posts');
  });
});
