import { describe, expect, it } from 'vitest';

import { parseConsent, trackEvent, withUtm } from '@/lib/analytics';

describe('withUtm', () => {
  it('adds the blog attribution to a product link', () => {
    expect(withUtm('https://terracoreapp.co', { campaign: 'blog_products', content: 'terracore' })).toBe(
      'https://terracoreapp.co/?utm_source=blog&utm_medium=referral&utm_campaign=blog_products&utm_content=terracore',
    );
  });

  it('keeps existing query params and never overrides an existing utm', () => {
    const url = withUtm('https://okroot.co/es?ref=x&utm_source=newsletter', { campaign: 'c', content: 'okroot' });
    expect(url).toContain('ref=x');
    expect(url).toContain('utm_source=newsletter');
    expect(url).not.toContain('utm_source=blog');
    expect(url).toContain('utm_content=okroot');
  });

  it('leaves non-http links untouched', () => {
    expect(withUtm('mailto:contact@luminaw.co', { campaign: 'c', content: 'x' })).toBe('mailto:contact@luminaw.co');
    expect(withUtm('/products', { campaign: 'c', content: 'x' })).toBe('/products');
  });
});

describe('consent and events', () => {
  it('only accepts the two stored values', () => {
    expect(parseConsent('accepted')).toBe('accepted');
    expect(parseConsent('rejected')).toBe('rejected');
    expect(parseConsent('true')).toBeNull();
    expect(parseConsent(null)).toBeNull();
  });

  it('does nothing when analytics is not loaded', () => {
    expect(() => trackEvent('x')).not.toThrow();
  });
});
