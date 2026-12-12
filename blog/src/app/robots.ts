import type { MetadataRoute } from 'next';

import { LOCALES } from '@/i18n/config';
import { toPublicPath } from '@/i18n/paths';
import { buildRobotsRules } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';

// Privado o sin valor para buscadores: cuenta, editor, panel, notificaciones,
// pantallas de auth y resultados de búsqueda, en la ruta de cada idioma.
const PRIVATE_PATHS = ['/admin', '/me', '/write', '/notifications', '/auth/', '/search'];

// Los crawlers de IA tienen su propio grupo (ver `AI_CRAWLERS`): el contenido
// público se puede leer y citar; lo privado, no.
export default function robots(): MetadataRoute.Robots {
  const disallow = ['/api/', ...LOCALES.flatMap((locale) => PRIVATE_PATHS.map((path) => toPublicPath(path, locale)))];
  return {
    rules: buildRobotsRules(disallow),
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
