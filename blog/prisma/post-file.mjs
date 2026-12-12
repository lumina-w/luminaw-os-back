// Lógica pura de los posts que viven como Markdown en `content/posts/<idioma>/*.md`
// (es o en): leer el frontmatter, validarlo y decidir qué cambia frente a la
// base. La usan `prisma/import-posts.mjs` (deploy) y su test (CI), así un
// archivo inválido se detecta en el PR y no al desplegar.

// Mantener igual a CATEGORY_IDS de src/lib/categories.ts y a LOCALES de
// src/i18n/config.ts (lo comprueba el test).
export const CATEGORY_IDS = ['ia', 'producto', 'diseno', 'desarrollo', 'seguridad'];
export const LANGS = ['es', 'en'];

// Mismos límites que parsePostInput (src/lib/post-input.ts).
const LIMITS = { title: 160, description: 300, body: 100_000, tags: 8, tag: 30, cover: 500 };

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/;

/**
 * @typedef {object} ParsedPost
 * @property {string} lang idioma (la carpeta del archivo)
 * @property {string} slug nombre del archivo, único por idioma
 * @property {string} title
 * @property {string} description
 * @property {string} body
 * @property {string} category
 * @property {string[]} tags
 * @property {string | null} cover
 * @property {boolean | undefined} featured
 * @property {Date} publishedAt
 * @property {string | null} translationOf slug del original (en el otro idioma) si este archivo es su traducción
 * @property {string | null} replaces slug anterior de este post en la base: se renombra en vez de crear otro
 */

/** Frontmatter mínimo: pares `clave: valor` de una línea entre `---`. */
export function splitFrontmatter(source) {
  const match = source.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return null;
  /** @type {Record<string, string>} */
  const data = {};
  for (const line of match[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const raw = line.slice(idx + 1).trim();
    data[key] = raw.replace(/^"(.*)"$/, '$1');
  }
  return { data, body: match[2].trim() + '\n' };
}

function parseTags(raw) {
  if (!raw) return [];
  const inner = raw.replace(/^\[(.*)\]$/, '$1');
  const tags = inner
    .split(',')
    .map((t) => t.trim().replace(/^["']|["']$/g, '').replace(/^#/, ''))
    .filter(Boolean);
  return [...new Set(tags)];
}

/** `2026-10-01` se publica a las 12:00 de Colombia; con hora y zona se respeta tal cual. */
function parseDate(raw) {
  if (DATE_ONLY_RE.test(raw)) return new Date(`${raw}T12:00:00-05:00`);
  if (DATE_TIME_RE.test(raw)) return new Date(raw);
  return null;
}

/**
 * Valida un archivo de post. `filename` es el nombre con extensión (`mi-post.md`,
 * el slug sale de ahí) y `lang` la carpeta en la que está (`es` o `en`).
 * @param {string} source
 * @param {string} filename
 * @param {string} lang
 * @returns {{ post: ParsedPost, errors?: undefined } | { post?: undefined, errors: string[] }}
 */
export function parsePostFile(source, filename, lang) {
  const errors = [];
  const slug = filename.replace(/\.md$/, '');
  if (!LANGS.includes(lang)) errors.push(`el idioma debe ser uno de: ${LANGS.join(', ')}`);
  if (!SLUG_RE.test(slug)) {
    errors.push('el nombre del archivo debe ser un slug en minúsculas, números y guiones (mi-post.md)');
  }

  const parts = splitFrontmatter(source);
  if (!parts) return { errors: [...errors, 'falta el frontmatter entre líneas ---'] };
  const { data, body } = parts;

  const title = data.title?.trim() ?? '';
  const description = data.description?.trim() ?? '';
  const category = data.category?.trim() ?? '';
  const cover = data.cover?.trim() ?? '';
  const tags = parseTags(data.tags);
  const date = data.date ? parseDate(data.date.trim()) : null;
  const translationOf = data.translationOf?.trim() || null;
  const replaces = data.replaces?.trim() || null;

  if (title.length < 3 || title.length > LIMITS.title) errors.push(`title debe tener entre 3 y ${LIMITS.title} caracteres`);
  if (description.length < 10 || description.length > LIMITS.description) {
    errors.push(`description debe tener entre 10 y ${LIMITS.description} caracteres`);
  }
  if (!CATEGORY_IDS.includes(category)) errors.push(`category debe ser una de: ${CATEGORY_IDS.join(', ')}`);
  if (!date || Number.isNaN(date.getTime())) {
    errors.push('date debe ser AAAA-MM-DD o una fecha ISO con hora y zona (2026-10-01T09:30:00-05:00)');
  }
  if (cover && (cover.length > LIMITS.cover || !/^(https:\/\/|\/(?!\/))/.test(cover))) {
    errors.push('cover debe ser una URL https o una ruta que empiece por /');
  }
  if (tags.length > LIMITS.tags) errors.push(`tags admite máximo ${LIMITS.tags}`);
  if (tags.some((t) => t.length > LIMITS.tag)) errors.push(`cada tag admite máximo ${LIMITS.tag} caracteres`);
  if (data.featured && !['true', 'false'].includes(data.featured)) errors.push('featured debe ser true o false');
  if (translationOf && !SLUG_RE.test(translationOf)) errors.push('translationOf debe ser el slug del post original');
  if (replaces && !SLUG_RE.test(replaces)) errors.push('replaces debe ser un slug');
  if (!body.trim()) errors.push('el post no tiene contenido');
  if (body.length > LIMITS.body) errors.push('el contenido es demasiado largo');

  if (errors.length > 0 || !date) return { errors };

  return {
    post: {
      lang,
      slug,
      title,
      description,
      body,
      category,
      tags,
      cover: cover || null,
      // Si el frontmatter no trae `featured`, una actualización no toca el destacado.
      featured: data.featured === undefined ? undefined : data.featured === 'true',
      publishedAt: date,
      translationOf,
      replaces,
    },
  };
}

/**
 * Valida el conjunto de posts de todos los idiomas: slugs únicos por idioma,
 * cada `translationOf` apunta a un original que existe en el otro idioma, un
 * original no tiene más de una traducción por idioma y el banner (`cover`) existe
 * en los dos idiomas o en ninguno.
 * @param {ParsedPost[]} posts
 * @returns {string[]}
 */
export function validatePostSet(posts) {
  const errors = [];
  const byKey = new Map();
  const translated = new Set();
  for (const post of posts) byKey.set(`${post.lang}/${post.slug}`, post);

  for (const post of posts) {
    const where = `${post.lang}/${post.slug}.md`;
    if (post.translationOf) {
      const other = LANGS.find((l) => l !== post.lang);
      const original = byKey.get(`${other}/${post.translationOf}`);
      if (!original) errors.push(`${where}: translationOf "${post.translationOf}" no existe en ${other}/`);
      else if (original.translationOf) errors.push(`${where}: "${post.translationOf}" es a su vez una traducción`);
      // El banner va en los dos idiomas: o los dos tienen portada o ninguno.
      if (original && Boolean(original.cover) !== Boolean(post.cover)) {
        errors.push(`${where}: la portada debe existir en los dos idiomas (${other}/${post.translationOf} y ${post.lang}/${post.slug})`);
      }
      const key = `${other}/${post.translationOf}→${post.lang}`;
      if (translated.has(key)) errors.push(`${where}: el original ya tiene otra traducción en ${post.lang}/`);
      translated.add(key);
    }
  }
  return errors;
}

/** Rutas locales (que empiezan por `/`) que el post usa: portada, imágenes y video del cuerpo. */
export function localAssets(post) {
  const found = new Set();
  if (post.cover?.startsWith('/')) found.add(post.cover);
  const patterns = [/!\[[^\]]*\]\(\s*(\/[^\s)]+)/g, /<(?:img|source|video)\b[^>]*?\ssrc=["'](\/[^"']+)["']/gi];
  for (const re of patterns) {
    for (const m of post.body.matchAll(re)) found.add(m[1]);
  }
  return [...found];
}

/**
 * Compara un post del archivo con el de la base y devuelve los campos a
 * actualizar, o null si ya coinciden. El archivo manda: lo que se edite en el
 * blog sobre un post importado se sobrescribe en el siguiente deploy.
 * `translationOfId` es el id (ya resuelto) del original, o null.
 * @param {object} existing fila de la base
 * @param {ParsedPost} post
 * @param {string | null} translationOfId
 */
export function changesFor(existing, post, translationOfId = null) {
  const data = {};
  for (const key of ['slug', 'title', 'description', 'body', 'category', 'cover']) {
    if (existing[key] !== post[key]) data[key] = post[key];
  }
  if (existing.tags.length !== post.tags.length || existing.tags.some((t, i) => t !== post.tags[i])) {
    data.tags = post.tags;
  }
  if (post.featured !== undefined && existing.featured !== post.featured) data.featured = post.featured;
  if (existing.status !== 'published') data.status = 'published';
  if (existing.publishedAt?.getTime() !== post.publishedAt.getTime()) data.publishedAt = post.publishedAt;
  if ((existing.translationOfId ?? null) !== translationOfId) data.translationOfId = translationOfId;
  return Object.keys(data).length > 0 ? data : null;
}
