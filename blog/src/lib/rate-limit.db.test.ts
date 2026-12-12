// Prueba contra una base real: la sentencia SQL del limitador es la parte
// delicada (atomicidad y zona horaria). Solo corre si TEST_DATABASE_URL está
// definida, con las migraciones aplicadas; en CI se omite.
//   TEST_DATABASE_URL=postgresql://... npm test
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

describe.skipIf(!url)('consumeRateLimit (database)', () => {
  let consumeRateLimit: typeof import('@/lib/rate-limit').consumeRateLimit;
  let db: typeof import('@/lib/db').db;
  const prefix = `test:${Date.now()}:`;

  beforeAll(async () => {
    ({ consumeRateLimit } = await import('@/lib/rate-limit'));
    ({ db } = await import('@/lib/db'));
  });

  afterAll(async () => {
    await db.rateLimit.deleteMany({ where: { key: { startsWith: prefix } } });
    await db.$disconnect();
  });

  it('allows up to the limit and blocks the next call', async () => {
    const key = `${prefix}basic`;
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await consumeRateLimit(key, 3, 60_000));
    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results.map((r) => r.remaining)).toEqual([2, 1, 0, 0]);
    expect(results[3].resetAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('keeps the same window while it is open', async () => {
    const key = `${prefix}window`;
    const first = await consumeRateLimit(key, 5, 60_000);
    const second = await consumeRateLimit(key, 5, 60_000);
    expect(second.resetAt.getTime()).toBe(first.resetAt.getTime());
  });

  it('starts a new window after it expires', async () => {
    const key = `${prefix}expire`;
    await consumeRateLimit(key, 1, 1000);
    expect((await consumeRateLimit(key, 1, 1000)).allowed).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 1300));
    const after = await consumeRateLimit(key, 1, 1000);
    expect(after.allowed).toBe(true);
    expect(after.remaining).toBe(0);
  });

  it('is atomic under concurrent calls', async () => {
    const key = `${prefix}concurrent`;
    const results = await Promise.all(Array.from({ length: 25 }, () => consumeRateLimit(key, 5, 60_000)));
    expect(results.filter((r) => r.allowed)).toHaveLength(5);
  });

  it('counts each key separately', async () => {
    const a = await consumeRateLimit(`${prefix}a`, 1, 60_000);
    const b = await consumeRateLimit(`${prefix}b`, 1, 60_000);
    expect([a.allowed, b.allowed]).toEqual([true, true]);
  });
});
