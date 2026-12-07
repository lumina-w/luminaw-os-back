import { describe, expect, it } from 'vitest';

import { autoRedirectLocale } from '@/i18n/detect';

function run(headers: Record<string, string>, over: Partial<Parameters<typeof autoRedirectLocale>[0]> = {}) {
  const map = new Map(Object.entries(headers));
  return autoRedirectLocale({
    method: 'GET',
    headers: { get: (name) => map.get(name.toLowerCase()) ?? null },
    hasLocaleCookie: false,
    pathLocale: 'es',
    ...over,
  });
}

const browser = { 'accept-language': 'en-US,en;q=0.9', 'sec-fetch-dest': 'document', 'user-agent': 'Mozilla/5.0 Chrome/120' };

describe('autoRedirectLocale', () => {
  it('sends an English browser on a Spanish page to English, and the other way round', () => {
    expect(run(browser)).toBe('en');
    expect(run({ ...browser, 'accept-language': 'es-CO,es;q=0.9' }, { pathLocale: 'en' })).toBe('es');
  });

  it('does nothing when the language already matches or the person chose one', () => {
    expect(run({ ...browser, 'accept-language': 'es-CO,es;q=0.9' })).toBeNull();
    expect(run(browser, { hasLocaleCookie: true })).toBeNull();
  });

  it('leaves bots, prefetches, data requests and non-GET requests alone', () => {
    expect(run({ ...browser, 'user-agent': 'Googlebot/2.1' })).toBeNull();
    expect(run({ ...browser, 'user-agent': 'WhatsApp/2.23' })).toBeNull();
    expect(run({ ...browser, rsc: '1' })).toBeNull();
    expect(run({ ...browser, 'next-router-prefetch': '1' })).toBeNull();
    expect(run({ ...browser, 'sec-fetch-dest': 'image' })).toBeNull();
    expect(run(browser, { method: 'POST' })).toBeNull();
  });

  it('falls back to the Accept header when the browser sends no Sec-Fetch headers', () => {
    const noFetch = { 'accept-language': 'en', accept: 'text/html,application/xhtml+xml' };
    expect(run(noFetch)).toBe('en');
    expect(run({ 'accept-language': 'en', accept: 'application/rss+xml' })).toBeNull();
  });
});
