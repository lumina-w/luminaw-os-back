import { describe, expect, it } from 'vitest';

import { localizedMetadata } from '@/i18n/seo';

describe('localizedMetadata', () => {
  it('canonical absoluto, hreflang es/en/x-default y og:locale para una página estática', () => {
    const m = localizedMetadata('en', '/products');
    expect(m.alternates?.canonical).toMatch(/^https?:\/\/.+\/en\/products$/);
    const languages = m.alternates?.languages as Record<string, string>;
    expect(Object.keys(languages).sort()).toEqual(['en', 'es', 'x-default']);
    expect(languages.es).toMatch(/\/productos$/);
    expect(languages['x-default']).toBe(languages.es);
    expect(m.openGraph).toMatchObject({ locale: 'en_US', alternateLocale: ['es_CO'], type: 'website' });
  });

  it('un post con slug distinto por idioma enlaza cada versión con su ruta', () => {
    const m = localizedMetadata('es', '/posts/bienvenida', { es: '/posts/bienvenida', en: '/posts/welcome' });
    const languages = m.alternates?.languages as Record<string, string>;
    expect(languages.es).toMatch(/\/articulos\/bienvenida$/);
    expect(languages.en).toMatch(/\/en\/posts\/welcome$/);
  });

  it('un post sin traducción no declara el otro idioma', () => {
    const m = localizedMetadata('es', '/posts/solo-es', { es: '/posts/solo-es' });
    expect(Object.keys(m.alternates?.languages as object).sort()).toEqual(['es', 'x-default']);
    expect(m.openGraph.alternateLocale).toEqual([]);
  });

  it('repite la imagen de marca y la tarjeta de Twitter (el openGraph de una página reemplaza al del layout)', () => {
    const m = localizedMetadata('es', '/');
    expect(JSON.stringify(m.openGraph.images)).toContain('og-default');
    expect(m.twitter).toMatchObject({ card: 'summary_large_image' });
  });

  it('conserva la paginación en el canonical', () => {
    const m = localizedMetadata('es', '/category/ai?page=2');
    expect(m.alternates?.canonical).toMatch(/\/categoria\/ia\?page=2$/);
  });
});
