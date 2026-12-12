import { isLocale, type Locale } from '@/i18n/config';
import { fmt } from '@/i18n/format';
import { sendReplyNotification } from '@/lib/brevo';
import { db } from '@/lib/db';
import { notify } from '@/lib/notify';
import { adminUserIds } from '@/lib/session';
import { interactionId, postPathFor } from '@/lib/translations';

/** Idioma de una cuenta; español si el valor guardado no es uno de los dos. */
export function localeOf(value: string | null | undefined): Locale {
  return isLocale(value) ? value : 'es';
}

/**
 * Cómo nombrar y enlazar un post en el idioma de cada destinataria. Los
 * comentarios, likes y guardados viven en el original, pero la persona que los
 * recibe lee la versión de su idioma (otro título y otro slug). Solo cuentan las
 * versiones publicadas; sin la de su idioma se cae al post dado.
 */
export async function localizedPost(post: { id: string; translationOfId: string | null; slug: string; title: string }) {
  const originalId = interactionId(post);
  const versions = await db.post.findMany({
    where: { status: 'published', OR: [{ id: originalId }, { translationOfId: originalId }] },
    select: { lang: true, slug: true, title: true },
  });
  return {
    title: (locale: Locale) => versions.find((v) => v.lang === locale)?.title ?? post.title,
    slug: (locale: Locale) => versions.find((v) => v.lang === locale)?.slug ?? post.slug,
    /** Ruta interna del post en el idioma de la destinataria (con `#hash` opcional). */
    path: (locale: Locale, hash = '') => postPathFor(versions, locale, post, hash),
  };
}

/**
 * Avisos de un comentario que ya quedó publicado: notificación en el blog y
 * correo a quien recibe la respuesta (la autora del comentario padre o, si es
 * raíz, la del post). Se llama al publicar y, para los retenidos, al aprobar.
 */
export async function notifyCommentPublished(commentId: string) {
  const comment = await db.comment.findUnique({
    where: { id: commentId },
    include: {
      author: { select: { id: true, name: true } },
      post: { select: { id: true, translationOfId: true, slug: true, title: true, authorId: true } },
      parent: { select: { authorId: true } },
    },
  });
  if (!comment || comment.status !== 'published') return;

  const post = await localizedPost(comment.post);
  const recipientId = comment.parent?.authorId ?? comment.post.authorId;
  await notify({
    userIds: [recipientId],
    actorId: comment.author.id,
    type: 'reply',
    referenceId: comment.id,
    message: (t, locale) =>
      fmt(comment.parent ? t.reply : t.comment, {
        name: comment.author.name,
        title: post.title(locale),
      }),
    link: (locale) => post.path(locale, '#comentarios'),
  });

  if (recipientId !== comment.author.id) {
    const recipient = await db.user.findUnique({ where: { id: recipientId }, select: { email: true, locale: true } });
    if (recipient) {
      const locale = localeOf(recipient.locale);
      await sendReplyNotification({
        to: recipient.email,
        replierName: comment.author.name,
        postSlug: post.slug(locale),
        postTitle: post.title(locale),
        locale,
      });
    }
  }
}

/** Avisa a la admin que un comentario quedó retenido y espera revisión. */
export async function notifyCommentHeld(params: {
  commentId: string;
  authorId: string;
  authorName: string;
  postTitle: string;
}) {
  await notify({
    userIds: await adminUserIds(),
    actorId: params.authorId,
    type: 'comment_pending',
    referenceId: params.commentId,
    message: (t) => fmt(t.commentPending, { name: params.authorName, title: params.postTitle }),
    link: '/admin#comentarios',
  });
}
