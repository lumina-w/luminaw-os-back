import { CATEGORIES } from '@/lib/categories';

import type { Locale } from '@/i18n/config';

/**
 * Rutas por idioma. Las páginas viven en `src/app` con nombres en inglés (las
 * rutas "internas"). El middleware traduce lo que ve el usuario:
 *
 * - español, sin prefijo: `/articulos/mi-post`, `/categoria/producto`
 * - inglés, con prefijo `/en`: `/en/posts/my-post`, `/en/category/product`
 *
 * Todo lo que sea ruta de página se escribe en el código en su forma interna
 * (`/posts/x`) y se localiza con `toPublicPath` o el `Link` de `@/i18n/client`.
 * Este archivo no importa nada de Node para poder correr en el middleware.
 */

type Param = 'plain' | 'category';
/** `es`/`en`: nombre público del segmento si difiere del interno (que está en inglés). */
type Node = { es?: string; en?: string; param?: Param; children?: Record<string, Node> };

const TREE: Record<string, Node> = {
  posts: { es: 'articulos', param: 'plain' },
  category: { es: 'categoria', param: 'category' },
  profile: { es: 'perfil', param: 'plain' },
  search: { es: 'buscar' },
  write: { es: 'escribir', param: 'plain' },
  me: { es: 'cuenta', en: 'account' },
  notifications: { es: 'notificaciones' },
  privacy: { es: 'privacidad' },
  terms: { es: 'terminos' },
  products: { es: 'productos' },
  auth: {
    es: 'acceso',
    children: {
      signin: { es: 'iniciar-sesion' },
      register: { es: 'registro' },
      verify: { es: 'verificar' },
      forgot: { es: 'olvide-mi-contrasena' },
      reset: { es: 'restablecer-contrasena' },
      invite: { es: 'invitacion', param: 'plain' },
    },
  },
  admin: { es: 'admin', children: { users: { es: 'usuarios' } } },
  'feed.xml': {},
};

const CATEGORY_SLUG_TO_ID = new Map<string, string>(CATEGORIES.map((c) => [c.slug, c.id]));
const CATEGORY_ID_TO_SLUG = new Map<string, string>(CATEGORIES.map((c) => [c.id, c.slug]));

const ES_NAMES = new Set(Object.values(TREE).flatMap((n) => (n.es ? [n.es] : [])));

function publicName(node: Node, key: string, locale: Locale): string {
  return (locale === 'es' ? node.es : node.en) ?? key;
}

function split(path: string) {
  const hashAt = path.indexOf('#');
  const hash = hashAt === -1 ? '' : path.slice(hashAt);
  const rest = hashAt === -1 ? path : path.slice(0, hashAt);
  const queryAt = rest.indexOf('?');
  const query = queryAt === -1 ? '' : rest.slice(queryAt);
  const pathname = queryAt === -1 ? rest : rest.slice(0, queryAt);
  return { pathname, query, hash, segments: pathname.split('/').filter(Boolean) };
}

function translateParam(param: Param, value: string, direction: 'toEs' | 'toInternal') {
  if (param !== 'category') return value;
  return (direction === 'toEs' ? CATEGORY_SLUG_TO_ID.get(value) : CATEGORY_ID_TO_SLUG.get(value)) ?? value;
}

/**
 * Traduce los segmentos conocidos de una ruta; lo desconocido pasa igual.
 * `toPublic`: de interna a pública en `locale`; `toInternal`: al revés.
 */
function mapSegments(segments: string[], direction: 'toPublic' | 'toInternal', locale: Locale): string[] {
  const out: string[] = [];
  let children: Record<string, Node> | undefined = TREE;
  let param: Param | undefined;
  let afterParam = false;

  for (const segment of segments) {
    if (afterParam) {
      out.push(segment);
      continue;
    }
    const entries: [string, Node][] = children ? Object.entries(children) : [];
    const entry = entries.find(([key, candidate]) =>
      direction === 'toPublic' ? key === segment : publicName(candidate, key, locale) === segment,
    );
    if (entry) {
      const key: string = entry[0];
      const node: Node = entry[1];
      out.push(direction === 'toPublic' ? publicName(node, key, locale) : key);
      children = node.children;
      param = node.param;
    } else if (param) {
      out.push(translateParam(param, segment, locale === 'es' && direction === 'toPublic' ? 'toEs' : 'toInternal'));
      afterParam = true;
    } else {
      out.push(segment);
      children = undefined;
    }
  }
  return out;
}

/** ¿Es una ruta de página del blog (y no `/api`, `/images`...)? */
export function isPagePath(path: string): boolean {
  const first = split(path).segments[0];
  return first === undefined || first in TREE;
}

/** Ruta interna (`/posts/x?y=1#z`) a la ruta pública del idioma. */
export function toPublicPath(internalPath: string, locale: Locale): string {
  const { query, hash, segments } = split(internalPath);
  const path = '/' + mapSegments(segments, 'toPublic', locale).join('/');
  if (locale === 'es') return path + query + hash;
  return (path === '/' ? '/en' : `/en${path}`) + query + hash;
}

export type ParsedPath = {
  locale: Locale;
  /** Ruta de la página en `src/app` (segmentos en inglés, sin prefijo). */
  internal: string;
  /** Ruta con segmentos en inglés y sin `/en`: una URL anterior a los idiomas. Se redirige al español. */
  legacy: boolean;
};

/** Ruta pública (lo que escribe el navegador) a la ruta interna. */
export function parsePublicPath(pathname: string): ParsedPath {
  const { segments } = split(pathname);
  if (segments[0] === 'en') {
    return { locale: 'en', internal: '/' + mapSegments(segments.slice(1), 'toInternal', 'en').join('/'), legacy: false };
  }
  const first = segments[0];
  if (first !== undefined && ES_NAMES.has(first)) {
    return { locale: 'es', internal: '/' + mapSegments(segments, 'toInternal', 'es').join('/'), legacy: false };
  }
  const legacy = first !== undefined && first in TREE && (TREE[first].es ?? first) !== first;
  return { locale: 'es', internal: '/' + segments.join('/'), legacy };
}

/** Localiza un `href` de enlace: solo toca rutas de página que empiezan por `/`. */
export function localizeHref(href: string, locale: Locale): string {
  if (!href.startsWith('/') || href.startsWith('//') || !isPagePath(href)) return href;
  return toPublicPath(href, locale);
}
