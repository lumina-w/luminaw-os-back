import { describe, expect, it } from 'vitest';

import { pickLocale } from '@/i18n/config';
import { fmt, pluralize } from '@/i18n/format';
import { isPagePath, localizeHref, parsePublicPath, toPublicPath } from '@/i18n/paths';

describe('toPublicPath', () => {
  it('translates segments in Spanish, with no prefix', () => {
    expect(toPublicPath('/', 'es')).toBe('/');
    expect(toPublicPath('/posts/mi-post', 'es')).toBe('/articulos/mi-post');
    expect(toPublicPath('/category/product', 'es')).toBe('/categoria/producto');
    expect(toPublicPath('/auth/signin?callbackUrl=%2Fwrite', 'es')).toBe('/acceso/iniciar-sesion?callbackUrl=%2Fwrite');
    expect(toPublicPath('/admin/users', 'es')).toBe('/admin/usuarios');
    expect(toPublicPath('/products#terracore', 'es')).toBe('/productos#terracore');
  });

  it('names the account route in each language', () => {
    expect(toPublicPath('/me', 'es')).toBe('/cuenta');
    expect(toPublicPath('/me', 'en')).toBe('/en/account');
    expect(parsePublicPath('/en/account')).toEqual({ locale: 'en', internal: '/me', legacy: false });
    expect(parsePublicPath('/cuenta')).toEqual({ locale: 'es', internal: '/me', legacy: false });
  });

  it('keeps English segments under /en', () => {
    expect(toPublicPath('/', 'en')).toBe('/en');
    expect(toPublicPath('/posts/my-post', 'en')).toBe('/en/posts/my-post');
    expect(toPublicPath('/category/product', 'en')).toBe('/en/category/product');
    expect(toPublicPath('/feed.xml', 'en')).toBe('/en/feed.xml');
  });

  it('does not translate dynamic segments, even when they look like a route', () => {
    expect(toPublicPath('/posts/products', 'es')).toBe('/articulos/products');
    expect(toPublicPath('/profile/admin', 'es')).toBe('/perfil/admin');
    expect(toPublicPath('/write/abc123', 'es')).toBe('/escribir/abc123');
    expect(toPublicPath('/auth/invite/tok-en', 'es')).toBe('/acceso/invitacion/tok-en');
  });
});

describe('parsePublicPath', () => {
  it('maps Spanish routes back to the internal ones', () => {
    expect(parsePublicPath('/articulos/mi-post')).toEqual({ locale: 'es', internal: '/posts/mi-post', legacy: false });
    expect(parsePublicPath('/categoria/producto')).toEqual({ locale: 'es', internal: '/category/product', legacy: false });
    expect(parsePublicPath('/admin/usuarios')).toEqual({ locale: 'es', internal: '/admin/users', legacy: false });
    expect(parsePublicPath('/')).toEqual({ locale: 'es', internal: '/', legacy: false });
    expect(parsePublicPath('/feed.xml')).toEqual({ locale: 'es', internal: '/feed.xml', legacy: false });
  });

  it('strips /en and keeps the route as is', () => {
    expect(parsePublicPath('/en')).toEqual({ locale: 'en', internal: '/', legacy: false });
    expect(parsePublicPath('/en/posts/my-post')).toEqual({ locale: 'en', internal: '/posts/my-post', legacy: false });
  });

  it('flags old English-at-root URLs so the middleware redirects them', () => {
    expect(parsePublicPath('/posts/welcome').legacy).toBe(true);
    expect(parsePublicPath('/category/ai').legacy).toBe(true);
    expect(parsePublicPath('/profile/wavival').legacy).toBe(true);
    expect(parsePublicPath('/admin').legacy).toBe(false);
  });

  it('round trips every route in both languages', () => {
    for (const internal of ['/', '/posts/x', '/category/ai', '/profile/u', '/search', '/write', '/write/id', '/me', '/notifications', '/privacy', '/terms', '/products', '/auth/signin', '/auth/register', '/auth/verify', '/auth/forgot', '/auth/reset', '/auth/invite/t', '/admin', '/admin/users']) {
      for (const locale of ['es', 'en'] as const) {
        expect(parsePublicPath(toPublicPath(internal, locale))).toEqual({ locale, internal, legacy: false });
      }
    }
  });
});

describe('localizeHref', () => {
  it('only touches page paths', () => {
    expect(localizeHref('/posts/x', 'es')).toBe('/articulos/x');
    expect(localizeHref('/api/likes', 'en')).toBe('/api/likes');
    expect(localizeHref('/images/a.webp', 'en')).toBe('/images/a.webp');
    expect(localizeHref('https://example.com/posts/x', 'es')).toBe('https://example.com/posts/x');
    expect(localizeHref('#comentarios', 'en')).toBe('#comentarios');
    expect(localizeHref('//cdn.example.com/a', 'en')).toBe('//cdn.example.com/a');
    expect(isPagePath('/brand/logo.png')).toBe(false);
  });
});

describe('pickLocale', () => {
  it('uses the highest ranked supported language and defaults to Spanish', () => {
    expect(pickLocale('en-US,en;q=0.9,es;q=0.8')).toBe('en');
    expect(pickLocale('es-CO,es;q=0.9,en;q=0.8')).toBe('es');
    expect(pickLocale('fr-FR,fr;q=0.9,en;q=0.5')).toBe('en');
    expect(pickLocale('fr,de')).toBe('es');
    expect(pickLocale(null)).toBe('es');
  });
});

describe('fmt and pluralize', () => {
  it('replaces placeholders', () => {
    expect(fmt('Hola {name}, {n} posts', { name: 'Ana', n: 2 })).toBe('Hola Ana, 2 posts');
    expect(fmt('{missing}', {})).toBe('{missing}');
    expect(pluralize({ one: '{n} post', other: '{n} posts' }, 1)).toBe('1 post');
    expect(pluralize({ one: '{n} post', other: '{n} posts' }, 3)).toBe('3 posts');
  });
});
