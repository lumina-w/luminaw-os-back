import { describe, expect, it } from 'vitest';

import { isSameOriginRequest } from '@/lib/api';

const hosts = ['blog.luminaw.co', undefined];

describe('isSameOriginRequest', () => {
  it('lets safe methods through', () => {
    expect(isSameOriginRequest({ method: 'GET', origin: 'https://evil.test', hosts })).toBe(true);
  });

  it('accepts a matching Origin', () => {
    expect(isSameOriginRequest({ method: 'POST', origin: 'https://blog.luminaw.co', hosts })).toBe(true);
    expect(isSameOriginRequest({ method: 'DELETE', origin: 'http://localhost:3000', hosts: ['localhost:3000'] })).toBe(true);
  });

  it('rejects a different, null or malformed Origin', () => {
    expect(isSameOriginRequest({ method: 'POST', origin: 'https://evil.test', hosts })).toBe(false);
    expect(isSameOriginRequest({ method: 'POST', origin: 'https://blog.luminaw.co.evil.test', hosts })).toBe(false);
    expect(isSameOriginRequest({ method: 'PATCH', origin: 'null', hosts })).toBe(false);
    expect(isSameOriginRequest({ method: 'POST', origin: '', hosts })).toBe(false);
  });

  it('rejects cross-site Sec-Fetch-Site even without Origin', () => {
    expect(isSameOriginRequest({ method: 'POST', secFetchSite: 'cross-site', hosts })).toBe(false);
    expect(isSameOriginRequest({ method: 'POST', secFetchSite: 'same-site', hosts })).toBe(false);
    expect(isSameOriginRequest({ method: 'POST', secFetchSite: 'same-origin', hosts })).toBe(true);
    expect(isSameOriginRequest({ method: 'POST', secFetchSite: 'none', hosts })).toBe(true);
  });

  it('lets non-browser clients (no Origin, no Sec-Fetch-Site) through', () => {
    expect(isSameOriginRequest({ method: 'POST', hosts })).toBe(true);
  });

  it('matches a forwarded host list', () => {
    expect(isSameOriginRequest({ method: 'POST', origin: 'https://blog.luminaw.co', hosts: ['blog.luminaw.co, proxy.internal'] })).toBe(true);
  });
});
