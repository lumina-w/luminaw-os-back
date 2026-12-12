import { describe, expect, it } from 'vitest';

import { buildCsp, generateNonce, LOCKED_CSP, STATIC_SECURITY_HEADERS } from '@/lib/security-headers';

const directive = (csp: string, name: string) =>
  csp.split('; ').find((d) => d === name || d.startsWith(`${name} `)) ?? '';

describe('buildCsp', () => {
  const csp = buildCsp({ nonce: 'abc123' });

  it('locks down framing, base, forms and plugins', () => {
    expect(directive(csp, 'frame-ancestors')).toBe("frame-ancestors 'none'");
    expect(directive(csp, 'base-uri')).toBe("base-uri 'self'");
    expect(directive(csp, 'form-action')).toBe("form-action 'self'");
    expect(directive(csp, 'object-src')).toBe("object-src 'none'");
    expect(directive(csp, 'frame-src')).toBe("frame-src 'none'");
  });

  it('runs scripts only by nonce, never unsafe-inline or eval in production', () => {
    const script = directive(csp, 'script-src');
    expect(script).toContain("'nonce-abc123'");
    expect(script).toContain("'strict-dynamic'");
    expect(script).not.toContain("'unsafe-inline'");
    expect(script).not.toContain("'unsafe-eval'");
    expect(csp).toContain('upgrade-insecure-requests');
  });

  it('allows the third parties the site really uses', () => {
    expect(directive(csp, 'style-src')).toContain('https://api.fontshare.com');
    expect(directive(csp, 'font-src')).toContain('https://cdn.fontshare.com');
    expect(directive(csp, 'script-src')).toContain('https://www.googletagmanager.com');
    expect(directive(csp, 'script-src')).toContain('https://va.vercel-scripts.com');
    const connect = directive(csp, 'connect-src');
    expect(connect).toContain('https://*.google-analytics.com');
    expect(connect).toContain('https://*.analytics.google.com');
    expect(connect).toContain('https://vitals.vercel-insights.com');
    expect(directive(csp, 'img-src')).toContain('https:');
    expect(directive(csp, 'media-src')).toContain('https:');
  });

  it('only adds eval in dev and vercel.live in previews', () => {
    expect(directive(buildCsp({ nonce: 'n', dev: true }), 'script-src')).toContain("'unsafe-eval'");
    expect(buildCsp({ nonce: 'n', dev: true })).not.toContain('upgrade-insecure-requests');
    expect(csp).not.toContain('vercel.live');
    expect(buildCsp({ nonce: 'n', preview: true })).toContain('https://vercel.live');
  });
});

describe('generateNonce', () => {
  it('is random and base64', () => {
    const a = generateNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(generateNonce()).not.toBe(a);
  });
});

describe('static headers', () => {
  const map = Object.fromEntries(STATIC_SECURITY_HEADERS.map((h) => [h.key, h.value]));
  it('sets the baseline', () => {
    expect(map['Strict-Transport-Security']).toBe('max-age=63072000; includeSubDomains');
    expect(map['X-Content-Type-Options']).toBe('nosniff');
    expect(map['X-Frame-Options']).toBe('DENY');
    expect(map['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(map['Cross-Origin-Opener-Policy']).toBe('same-origin');
    for (const feature of ['camera', 'microphone', 'geolocation', 'payment', 'usb']) {
      expect(map['Permissions-Policy']).toContain(`${feature}=()`);
    }
  });
  it('closes everything for non-page responses', () => {
    expect(LOCKED_CSP).toContain("default-src 'none'");
  });
});
