import { after } from 'next/server';

import { LOCALES, otherLocale, type Locale } from '@/i18n/config';
import { db } from '@/lib/db';
import { translatePost, translationEnabled } from '@/lib/translate';
import { slugify } from '@/lib/utils';

/**
 * Versiones de un post por idioma.
 *
 * Un post tiene una versión original (en el idioma en que se escribió) y, una
 * vez publicado, una traducción automática en el otro idioma: otra fila `Post`
 * con `translationOfId` apuntando al original. Los likes, guardados y
 * comentarios viven siempre en el original, así se comparten entre idiomas.
 */

/** Id donde viven las interacciones de un post (el del original). */
export function interactionId(post: { id: string; translationOfId: string | null }): string {
  return post.translationOfId ?? post.id;
}

/**
 * Ruta interna (`/posts/<slug>`) de un post en el idioma pedido, a partir de
 * sus versiones. Si no existe esa versión, cae a la que se tiene (`fallback`).
 */
export function postPathFor(
  versions: { lang: string; slug: string }[],
  locale: Locale,
  fallback: { slug: string },
  hash = '',
): string {
  const slug = versions.find((v) => v.lang === locale)?.slug ?? fallback.slug;
  return `/posts/${slug}${hash}`;
}

/** Slug libre en un idioma (el slug es único por idioma, no global). */
export async function uniqueSlug(title: string, lang: Locale, excludeId?: string): Promise<string> {
  const base = slugify(title).slice(0, 80).replace(/-+$/, '') || 'post';
  let slug = base;
  for (let i = 2; ; i++) {
    const existing = await db.post.findUnique({ where: { lang_slug: { lang, slug } }, select: { id: true } });
    if (!existing || existing.id === excludeId) return slug;
    slug = `${base}-${i}`;
  }
}

/** Todas las versiones de un post (original y traducciones), con lo necesario para enlazarlas. */
export async function versionsOf(post: { id: string; translationOfId: string | null }) {
  const originalId = interactionId(post);
  return db.post.findMany({
    where: { OR: [{ id: originalId }, { translationOfId: originalId }] },
    select: { id: true, lang: true, slug: true, status: true, translationOfId: true },
  });
}

/**
 * Deja la traducción de un post original al día: la crea o la actualiza si está
 * publicado, y copia su estado si no (una traducción nunca se publica sola si
 * el original no lo está). Lanza si la API de traducción falla.
 */
export async function syncTranslation(sourceId: string): Promise<'translated' | 'skipped'> {
  const source = await db.post.findUnique({ where: { id: sourceId } });
  if (!source || source.translationOfId) return 'skipped';
  if (!LOCALES.includes(source.lang as Locale)) return 'skipped';
  const target = otherLocale(source.lang as Locale);

  const existing = await db.post.findUnique({ where: { translationOfId_lang: { translationOfId: source.id, lang: target } } });

  if (source.status !== 'published') {
    if (existing) await db.post.update({ where: { id: existing.id }, data: { status: source.status === 'rejected' ? 'draft' : source.status } });
    return 'skipped';
  }
  if (!translationEnabled()) return 'skipped';

  const translated = await translatePost(
    { title: source.title, description: source.description, body: source.body, tags: source.tags },
    source.lang as Locale,
    target,
  );
  const shared = {
    ...translated,
    // Si el banner lleva texto, la traducción puede traer el suyo; si no, comparte el del original.
    cover: source.coverTranslated ?? source.cover,
    category: source.category,
    featured: source.featured,
    status: 'published',
    authorId: source.authorId,
    submittedAt: source.submittedAt,
    reviewedAt: source.reviewedAt,
    publishedAt: source.publishedAt,
  };

  if (existing) {
    // El slug de una versión publicada no cambia, para no romper enlaces.
    await db.post.update({ where: { id: existing.id }, data: shared });
  } else {
    await db.post.create({
      data: { ...shared, lang: target, translationOfId: source.id, slug: await uniqueSlug(translated.title, target), createdAt: source.createdAt },
    });
  }
  return 'translated';
}

/** Traduce en segundo plano, después de responder. Un fallo se registra y no afecta la acción. */
export function scheduleTranslationSync(sourceId: string) {
  after(async () => {
    try {
      await syncTranslation(sourceId);
    } catch (error) {
      console.error('[translations] no se pudo traducir el post', sourceId, error);
    }
  });
}
