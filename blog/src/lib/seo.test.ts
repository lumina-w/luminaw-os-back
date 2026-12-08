import { describe, expect, it } from 'vitest';

import {
  AI_CRAWLERS,
  blogPostingJsonLd,
  breadcrumbJsonLd,
  buildRobotsRules,
  httpsUrlOrNull,
  latestDate,
  organizationJsonLd,
  profilePageJsonLd,
  truncateDescription,
  wasUpdated,
  websiteJsonLd,
} from '@/lib/seo';

describe('truncateDescription', () => {
  it('deja intacto un texto corto y colapsa espacios', () => {
    expect(truncateDescription('  hola   mundo ')).toBe('hola mundo');
  });
  it('recorta en una palabra completa y agrega puntos suspensivos', () => {
    const out = truncateDescription('palabra '.repeat(40), 50);
    expect(out.length).toBeLessThanOrEqual(50);
    expect(out.endsWith('…')).toBe(true);
    expect(out).not.toMatch(/palabr…$/);
  });
});

describe('latestDate / wasUpdated', () => {
  it('toma la fecha más reciente e ignora vacíos', () => {
    const a = new Date('2026-01-01');
    const b = new Date('2026-03-01');
    expect(latestDate([a, null, b, undefined])).toBe(b);
    expect(latestDate([])).toBeUndefined();
  });
  it('solo marca como actualizado si pasó más de un día', () => {
    expect(wasUpdated('2026-01-01T00:00:00Z', '2026-01-01T10:00:00Z')).toBe(false);
    expect(wasUpdated('2026-01-01T00:00:00Z', '2026-01-03T00:00:00Z')).toBe(true);
    expect(wasUpdated(null, '2026-01-03T00:00:00Z')).toBe(false);
  });
});

describe('JSON-LD', () => {
  const base = { siteUrl: 'https://blog.example', mainSite: 'https://example' };

  it('Organization y WebSite se enlazan por @id y declaran SearchAction', () => {
    const org = organizationJsonLd({ ...base, name: 'Org', description: 'd', logoUrl: 'https://blog.example/l.png' });
    const site = websiteJsonLd({
      ...base,
      name: 'Blog',
      description: 'd',
      url: 'https://blog.example',
      inLanguage: 'es-CO',
      searchTemplate: 'https://blog.example/buscar?q={search_term_string}',
    });
    expect(org['@type']).toBe('Organization');
    expect(site.publisher).toEqual({ '@id': org['@id'] });
    expect(JSON.stringify(site)).toContain('"@type":"SearchAction"');
    expect(JSON.stringify(site)).toContain('{search_term_string}');
  });

  it('BreadcrumbList numera desde 1 y conserva el orden', () => {
    const ld = breadcrumbJsonLd([
      { name: 'Inicio', url: 'https://a/' },
      { name: 'IA', url: 'https://a/categoria/ia' },
    ]) as { itemListElement: { position: number; name: string }[] };
    expect(ld.itemListElement.map((i) => i.position)).toEqual([1, 2]);
    expect(ld.itemListElement[1].name).toBe('IA');
  });

  it('BlogPosting trae los campos que piden los buscadores', () => {
    const ld = blogPostingJsonLd({
      ...base,
      url: 'https://blog.example/articulos/x',
      headline: 'Titulo',
      description: 'desc',
      inLanguage: 'es-CO',
      datePublished: '2026-01-01T00:00:00.000Z',
      dateModified: '2026-01-02T00:00:00.000Z',
      image: 'https://blog.example/i.jpg',
      articleSection: 'IA',
      keywords: ['a', 'b'],
      wordCount: 500,
      author: { name: 'Ana', url: 'https://blog.example/perfil/ana' },
      blogUrl: 'https://blog.example',
      publisherName: 'Org',
      logoUrl: 'https://blog.example/l.png',
      translation: { url: 'https://blog.example/en/posts/x', inLanguage: 'en', isTranslation: false },
    });
    for (const key of ['headline', 'image', 'datePublished', 'dateModified', 'author', 'publisher', 'inLanguage', 'mainEntityOfPage']) {
      expect(ld).toHaveProperty(key);
    }
    expect(ld.keywords).toBe('a, b');
    expect(ld).toHaveProperty('workTranslation');
    expect((ld.author as { url: string }).url).toContain('/perfil/ana');
  });

  it('una traducción apunta a su obra original', () => {
    const ld = blogPostingJsonLd({
      ...base,
      url: 'u',
      headline: 'h',
      description: 'd',
      inLanguage: 'en',
      datePublished: 'p',
      dateModified: 'm',
      image: 'i',
      articleSection: 's',
      author: { name: 'a', url: 'au' },
      blogUrl: 'b',
      publisherName: 'o',
      logoUrl: 'l',
      translation: { url: 'orig', inLanguage: 'es-CO', isTranslation: true },
    });
    expect(ld).toHaveProperty('translationOfWork');
    expect(ld).not.toHaveProperty('workTranslation');
  });

  it('ProfilePage anida a la Person y omite campos vacíos', () => {
    const ld = profilePageJsonLd({ url: 'https://a/perfil/ana', inLanguage: 'en', name: 'Ana', description: null }) as {
      mainEntity: Record<string, unknown>;
    };
    expect(ld.mainEntity['@type']).toBe('Person');
    expect(ld.mainEntity).not.toHaveProperty('description');
    expect(ld.mainEntity).not.toHaveProperty('sameAs');
  });
});

describe('httpsUrlOrNull', () => {
  it('solo acepta https', () => {
    expect(httpsUrlOrNull('https://a.co/x')).toBe('https://a.co/x');
    expect(httpsUrlOrNull('http://a.co')).toBeNull();
    expect(httpsUrlOrNull('javascript:alert(1)')).toBeNull();
    expect(httpsUrlOrNull(null)).toBeNull();
  });
});

describe('buildRobotsRules', () => {
  const rules = buildRobotsRules(['/api/', '/admin']);
  it('permite lo público y bloquea lo privado para todos', () => {
    for (const rule of rules) {
      expect(rule.allow).toBe('/');
      expect(rule.disallow).toEqual(['/api/', '/admin']);
    }
  });
  it('nombra a los crawlers de IA con su propio grupo', () => {
    const ai = rules.find((r) => Array.isArray(r.userAgent));
    expect(ai?.userAgent).toEqual(expect.arrayContaining(['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended']));
    expect(new Set(AI_CRAWLERS).size).toBe(AI_CRAWLERS.length);
  });
});
