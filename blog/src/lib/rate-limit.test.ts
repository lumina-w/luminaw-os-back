import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => ({
  db: {
    $queryRaw: vi.fn().mockRejectedValue(new Error('db down')),
    rateLimit: { deleteMany: vi.fn() },
  },
}));

import { checkRateLimits, clientIp, HOUR, LIMITS, MINUTE, rateLimitMessage, rulesFor } from '@/lib/rate-limit';

describe('clientIp', () => {
  it('takes the first address of x-forwarded-for', () => {
    const headers = new Headers({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' });
    expect(clientIp(headers)).toBe('203.0.113.7');
  });

  it('falls back to x-real-ip', () => {
    expect(clientIp(new Headers({ 'x-real-ip': '198.51.100.4' }))).toBe('198.51.100.4');
  });

  it('accepts IPv6 and ignores values that are not an IP', () => {
    expect(clientIp(new Headers({ 'x-forwarded-for': '2001:db8::1' }))).toBe('2001:db8::1');
    const junk = clientIp(new Headers({ 'x-forwarded-for': 'x'.repeat(5000), 'user-agent': 'a' }));
    expect(junk).toMatch(/^noip-[0-9a-f]{16}$/);
  });

  it('never shares one global bucket when the IP is missing', () => {
    const a = clientIp(new Headers({ 'user-agent': 'Mozilla/5.0 A', 'accept-language': 'es' }));
    const b = clientIp(new Headers({ 'user-agent': 'Mozilla/5.0 B', 'accept-language': 'es' }));
    expect(a).toMatch(/^noip-/);
    expect(a).not.toBe(b);
    expect(a).not.toBe('unknown');
    expect(clientIp(new Headers({ 'user-agent': 'Mozilla/5.0 A', 'accept-language': 'es' }))).toBe(a);
  });

  it('reads the plain header objects NextAuth passes to authorize()', () => {
    expect(clientIp({ 'x-forwarded-for': '203.0.113.9' })).toBe('203.0.113.9');
    expect(clientIp({ 'x-forwarded-for': ['203.0.113.9', '10.0.0.1'] })).toBe('203.0.113.9');
    expect(clientIp({})).toMatch(/^noip-[0-9a-f]{16}$/);
  });
});

describe('rateLimitMessage', () => {
  const now = new Date('2026-09-29T12:00:00.000Z');
  it('rounds up to whole minutes, minimum one', () => {
    expect(rateLimitMessage({ resetAt: new Date(now.getTime() + 10 * 1000) }, 'es', now)).toContain('1 minuto.');
    expect(rateLimitMessage({ resetAt: new Date(now.getTime() + 61 * 1000) }, 'es', now)).toContain('2 minutos.');
  });
});

describe('rulesFor', () => {
  it('builds one rule per identifier that the action limits', () => {
    const rules = rulesFor(
      'register',
      { perIp: [15, HOUR], perEmail: [3, HOUR] },
      { ip: '1.2.3.4', email: 'a@x.co', userId: 'u1' },
    );
    expect(rules).toEqual([
      { key: 'register:ip:1.2.3.4', limit: 15, windowMs: HOUR },
      { key: 'register:email:a@x.co', limit: 3, windowMs: HOUR },
    ]);
  });

  it('skips rules whose identifier is missing', () => {
    expect(rulesFor('comment', { perUser: [10, HOUR] }, {})).toEqual([]);
    expect(rulesFor('login', { perIp: [30, 15 * MINUTE] }, { ip: '1.2.3.4' })).toHaveLength(1);
  });
});

describe('fail-closed limits', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('marks the credential and token limits as fail-closed', () => {
    for (const action of ['login', 'verifyEmail', 'resetPassword', 'register', 'forgotPassword', 'resendVerification', 'sendPasswordCode', 'changePassword'] as const) {
      expect(LIMITS[action].failClosed, action).toBe(true);
    }
    for (const action of ['comment', 'like', 'search', 'remove', 'updateProfile', 'retranslate'] as const) {
      expect('failClosed' in LIMITS[action], action).toBe(false);
    }
  });

  it('propagates failClosed to the rules', () => {
    const [closed] = rulesFor('login', LIMITS.login, { ip: '1.2.3.4' });
    expect(closed.failClosed).toBe(true);
    const [open] = rulesFor('comment', LIMITS.comment, { userId: 'u' });
    expect(open.failClosed).toBeUndefined();
  });

  it('blocks when the database fails on a fail-closed rule', async () => {
    const blocked = await checkRateLimits([{ key: 'login:ip:1.2.3.4', limit: 5, windowMs: MINUTE, failClosed: true }]);
    expect(blocked?.allowed).toBe(false);
    expect(blocked!.resetAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('lets the request through when the database fails on a regular rule', async () => {
    expect(await checkRateLimits([{ key: 'like:user:u', limit: 5, windowMs: MINUTE }])).toBeNull();
  });
});
