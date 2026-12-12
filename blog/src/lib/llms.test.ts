import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { parsePublicPath, toPublicPath } from '@/i18n/paths';
import { CATEGORIES } from '@/lib/categories';

const text = readFileSync(path.join(process.cwd(), 'public/llms.txt'), 'utf8');
const urls = [...text.matchAll(/https:\/\/blog\.luminaw\.co(\/[^\s)`]*)?/g)].map((m) => m[1] ?? '/');

describe('public/llms.txt', () => {
  it('sigue el formato llms.txt: un H1 y un resumen en cita', () => {
    expect(text.startsWith('# ')).toBe(true);
    expect(text).toMatch(/^> /m);
  });

  it('enlaza el sitemap, los dos feeds y robots.txt', () => {
    for (const file of ['/sitemap.xml', '/feed.xml', '/en/feed.xml', '/robots.txt']) expect(urls).toContain(file);
  });

  it('cada categoría aparece en español y en inglés con su ruta real', () => {
    for (const c of CATEGORIES) {
      expect(urls).toContain(toPublicPath(`/category/${c.slug}`, 'es'));
      expect(urls).toContain(toPublicPath(`/category/${c.slug}`, 'en'));
    }
  });

  it('todo enlace de página es una ruta pública que el middleware reconoce', () => {
    const pages = urls.filter((u) => !/\.(xml|txt)$/.test(u));
    expect(pages.length).toBeGreaterThan(5);
    for (const url of pages) {
      const { locale, internal } = parsePublicPath(url);
      expect(toPublicPath(internal, locale)).toBe(url === '/en' ? '/en' : url);
    }
  });
});
