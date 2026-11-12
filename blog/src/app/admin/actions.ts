'use server';

import { revalidatePath } from 'next/cache';

import type { FormState } from '@/app/auth/actions';
import { isLocale, LOCALE_LABEL, type Locale } from '@/i18n/config';
import { fmt } from '@/i18n/format';
import { absoluteUrl, getT } from '@/i18n/server';
import { newsletterConfigured, sendNewsletterCampaign, sendNewsletterTest } from '@/lib/brevo';
import { localizedPost, notifyCommentPublished } from '@/lib/comments';
import { db } from '@/lib/db';
import { buildNewsletterHtml, forTestSend, newsletterNames } from '@/lib/newsletter';
import { notify } from '@/lib/notify';
import { categoryName } from '@/lib/posts';
import { checkRateLimits, LIMITS, rateLimitText, rulesFor } from '@/lib/rate-limit';
import { getCurrentUser } from '@/lib/session';
import { removeUserUploads } from '@/lib/storage';
import { interactionId, scheduleTranslationSync, syncTranslation } from '@/lib/translations';
import { translationEnabled } from '@/lib/translate';
import { hashToken, randomToken } from '@/lib/tokens';
import { isAdminEmail } from '@/lib/auth';
import { isValidEmail, normalizeEmail } from '@/lib/utils';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

async function requireAdminAction() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) throw new Error((await getT()).t.admin.onlyAdmin);
  return user;
}

export async function approvePost(postId: string) {
  const admin = await requireAdminAction();
  const post = await db.post.findUnique({ where: { id: postId } });
  // Solo se aprueban originales: una traducción sigue el estado de su original.
  if (!post || post.status !== 'pending' || post.translationOfId) return;

  const now = new Date();
  await db.post.update({
    where: { id: postId },
    data: {
      status: 'published',
      reviewNote: null,
      reviewedAt: now,
      publishedAt: post.publishedAt ?? now,
    },
  });
  const localized = await localizedPost(post);
  await notify({
    userIds: [post.authorId],
    actorId: admin.id,
    type: 'post_approved',
    referenceId: post.id,
    message: (t, locale) => fmt(t.postApproved, { title: localized.title(locale) }),
    link: (locale) => localized.path(locale),
  });
  scheduleTranslationSync(post.id);
  revalidatePath('/', 'layout');
}

export async function rejectPost(postId: string, formData: FormData) {
  const admin = await requireAdminAction();
  const post = await db.post.findUnique({ where: { id: postId } });
  if (!post || post.status !== 'pending' || post.translationOfId) return;

  const note =
    String(formData.get('note') ?? '')
      .trim()
      .slice(0, 1000) || null;
  await db.post.update({
    where: { id: postId },
    data: { status: 'rejected', reviewNote: note, reviewedAt: new Date() },
  });
  const localized = await localizedPost(post);
  await notify({
    userIds: [post.authorId],
    actorId: admin.id,
    type: 'post_rejected',
    referenceId: post.id,
    message: (t, locale) =>
      fmt(t.postRejected, { title: localized.title(locale) }) + (note ? fmt(t.postRejectedNote, { note }) : ''),
    link: `/write/${post.id}`,
  });
  // La traducción (si existe) deja de estar publicada junto con su original.
  scheduleTranslationSync(post.id);
  revalidatePath('/admin');
}

export async function approveComment(commentId: string) {
  const admin = await requireAdminAction();
  const comment = await db.comment.findUnique({
    where: { id: commentId },
    include: {
      post: { select: { id: true, title: true, slug: true, translationOfId: true } },
      parent: { select: { status: true } },
    },
  });
  if (!comment || comment.status !== 'pending') return;
  // Una respuesta no se publica bajo un comentario que no está publicado.
  if (comment.parent && comment.parent.status !== 'published') return;

  await db.comment.update({
    where: { id: commentId },
    data: { status: 'published', moderatedAt: new Date() },
  });
  await notifyCommentPublished(commentId);
  const localized = await localizedPost(comment.post);
  await notify({
    userIds: [comment.authorId],
    actorId: admin.id,
    type: 'comment_approved',
    referenceId: comment.id,
    message: (t, locale) => fmt(t.commentApproved, { title: localized.title(locale) }),
    link: (locale) => localized.path(locale, '#comentarios'),
  });
  revalidatePath('/admin');
  revalidatePath('/', 'layout');
}

export async function rejectComment(commentId: string) {
  const admin = await requireAdminAction();
  const comment = await db.comment.findUnique({
    where: { id: commentId },
    include: { post: { select: { id: true, title: true, slug: true, translationOfId: true } } },
  });
  if (!comment || comment.status !== 'pending') return;

  await db.comment.update({
    where: { id: commentId },
    data: { status: 'rejected', moderatedAt: new Date() },
  });
  const localized = await localizedPost(comment.post);
  await notify({
    userIds: [comment.authorId],
    actorId: admin.id,
    type: 'comment_rejected',
    referenceId: comment.id,
    message: (t, locale) => fmt(t.commentRejected, { title: localized.title(locale) }),
    link: (locale) => localized.path(locale),
  });
  revalidatePath('/admin');
  revalidatePath('/', 'layout');
}

export async function toggleFeatured(postId: string) {
  await requireAdminAction();
  const post = await db.post.findUnique({
    where: { id: postId },
    select: { id: true, translationOfId: true, featured: true },
  });
  if (!post) return;
  // El destacado se aplica al original y a sus traducciones.
  const originalId = interactionId(post);
  await db.post.updateMany({
    where: { OR: [{ id: originalId }, { translationOfId: originalId }] },
    data: { featured: !post.featured },
  });
  revalidatePath('/', 'layout');
}

/**
 * Traduce de nuevo un post original publicado (crea o actualiza su versión en
 * el otro idioma) y espera el resultado para mostrárselo a la admin.
 */
export async function retranslatePostAction(postId: string): Promise<FormState> {
  const admin = await requireAdminAction();
  const { t } = await getT();
  // Cada llamada gasta la API de Anthropic: tope por cuenta.
  const blocked = await checkRateLimits(rulesFor('retranslate', LIMITS.retranslate, { userId: admin.id }));
  if (blocked) return { error: await rateLimitText(blocked) };
  const post = await db.post.findUnique({
    where: { id: postId },
    select: { id: true, status: true, translationOfId: true },
  });
  if (!post) return { error: t.admin.translation.notFound };
  if (post.translationOfId || post.status !== 'published')
    return { error: t.admin.translation.onlyPublishedOriginals };
  if (!translationEnabled()) return { error: t.admin.translation.disabled };

  try {
    await syncTranslation(post.id);
  } catch (error) {
    console.error('[admin] traducción fallida', post.id, error);
    return { error: t.admin.translation.failed };
  }
  revalidatePath('/', 'layout');
  return { ok: true, message: t.admin.translation.done };
}

export async function createInvitationAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const admin = await requireAdminAction();
  const { t, locale } = await getT();
  const email = normalizeEmail(String(formData.get('email') ?? ''));
  if (!isValidEmail(email)) return { error: t.admin.invitations.invalidEmail };

  const existingUser = await db.user.findUnique({
    where: { email },
    select: { emailVerified: true },
  });
  if (existingUser?.emailVerified) return { error: t.admin.invitations.alreadyActive };

  const token = randomToken();
  await db.invitation.upsert({
    where: { email },
    create: {
      email,
      token: hashToken(token),
      createdBy: admin.id,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    },
    update: {
      token: hashToken(token),
      used: false,
      userId: null,
      createdBy: admin.id,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    },
  });
  revalidatePath('/admin');
  // El token plano solo existe en esta respuesta: en la base queda el hash.
  return { ok: true, message: absoluteUrl(`/auth/invite/${token}`, locale), email };
}

export async function revokeInvitation(invitationId: string) {
  await requireAdminAction();
  await db.invitation.deleteMany({ where: { id: invitationId, used: false } });
  revalidatePath('/admin');
}

/** Cuenta sobre la que la admin puede actuar: existe y no es la propia admin. */
async function managedUser(userId: string, adminId: string) {
  if (userId === adminId) return null;
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, username: true, suspendedAt: true },
  });
  return user && !isAdminEmail(user.email) ? user : null;
}

/** Suspende una cuenta: no puede entrar ni actuar, y sus sesiones abiertas dejan de valer. Su contenido no se toca. */
export async function suspendUser(userId: string, formData: FormData) {
  const admin = await requireAdminAction();
  const user = await managedUser(userId, admin.id);
  if (!user || user.suspendedAt) return;

  const reason =
    String(formData.get('reason') ?? '')
      .trim()
      .slice(0, 300) || null;
  await db.user.update({
    where: { id: user.id },
    data: { suspendedAt: new Date(), suspendedReason: reason, sessionVersion: { increment: 1 } },
  });
  revalidatePath('/admin/users');
}

export async function reactivateUser(userId: string) {
  const admin = await requireAdminAction();
  const user = await managedUser(userId, admin.id);
  if (!user?.suspendedAt) return;

  await db.user.update({
    where: { id: user.id },
    data: { suspendedAt: null, suspendedReason: null },
  });
  revalidatePath('/admin/users');
}

/**
 * Elimina la cuenta y todo lo suyo (posts, comentarios, likes, guardados,
 * seguidores, notificaciones e imágenes subidas). No se puede deshacer: exige
 * escribir el usuario para confirmar.
 */
export async function deleteUser(userId: string, formData: FormData) {
  const admin = await requireAdminAction();
  const user = await managedUser(userId, admin.id);
  if (!user) return;
  if (
    String(formData.get('confirm') ?? '')
      .trim()
      .replace(/^@/, '') !== user.username
  )
    return;

  await removeUserUploads(user.id);
  await db.user.delete({ where: { id: user.id } });
  revalidatePath('/', 'layout');
}

/**
 * Newsletter de un post publicado. `intent=test` manda una prueba al correo de
 * la admin; `intent=send` crea la campaña en Brevo y la envía a toda la lista.
 * Un post que ya se envió pide confirmar el reenvío.
 */
export async function sendNewsletterAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const admin = await requireAdminAction();
  const { t } = await getT();

  const post = await db.post.findUnique({
    where: { id: String(formData.get('postId') ?? '') },
    include: { author: { select: { name: true } } },
  });
  if (!post || post.status !== 'published') return { error: t.admin.newsletter.pickPost };
  // Cada versión de idioma es su propio envío: va a la lista y con el texto de su idioma.
  const lang: Locale = isLocale(post.lang) ? post.lang : 'es';
  if (!newsletterConfigured(lang)) {
    return { error: fmt(t.admin.newsletter.missingConfig, { language: LOCALE_LABEL[lang] }) };
  }

  const blocked = await checkRateLimits(
    rulesFor('newsletterSend', LIMITS.newsletterSend, { userId: admin.id }),
  );
  if (blocked) return { error: await rateLimitText(blocked) };

  const intent = formData.get('intent') === 'send' ? 'send' : 'test';
  const note = String(formData.get('note') ?? '')
    .trim()
    .slice(0, 600);
  const html = buildNewsletterHtml(
    {
      title: post.title,
      excerpt: post.description,
      slug: post.slug,
      authorName: post.author.name,
      categoryName: categoryName(post.category, lang),
      coverUrl: post.cover,
      lang,
    },
    note,
  );
  const { subject, campaignName } = newsletterNames(post.title, lang);

  try {
    if (intent === 'test') {
      const account = await db.user.findUnique({ where: { id: admin.id }, select: { locale: true } });
      const accountLocale = isLocale(account?.locale) ? account.locale : 'es';
      await sendNewsletterTest(admin.email, subject, forTestSend(html, absoluteUrl('/', lang)), accountLocale);
      return { ok: true, message: fmt(t.admin.newsletter.testSent, { email: admin.email }) };
    }

    if (post.newsletterSentAt && formData.get('resend') !== 'on') {
      return { error: t.admin.newsletter.alreadySent };
    }
    const campaignId = await sendNewsletterCampaign({
      name: campaignName,
      subject,
      previewText: post.description,
      html,
      locale: lang,
    });
    await db.post.update({
      where: { id: post.id },
      data: { newsletterSentAt: new Date(), newsletterCampaignId: campaignId },
    });
    revalidatePath('/admin');
    return { ok: true, message: fmt(t.admin.newsletter.campaignSent, { id: campaignId }) };
  } catch (error) {
    console.error('[admin] envío de newsletter fallido', error);
    return { error: t.admin.newsletter.failed };
  }
}
