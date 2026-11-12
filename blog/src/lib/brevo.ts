import { BrevoClient } from '@getbrevo/brevo';

import { LOCALES, type Locale } from '@/i18n/config';
import { fmt } from '@/i18n/format';
import { messages } from '@/i18n/messages';
import { absoluteUrl } from '@/i18n/server';
import { newsletterListIdFor } from '@/lib/newsletter';
import { defaultSender, newsletterSender, type Sender } from '@/lib/senders';
import { escapeHtml } from '@/lib/utils';

const apiKey = process.env.BREVO_API_KEY ?? '';
const brevo = new BrevoClient({ apiKey });

const SENDER = defaultSender();
const NEWSLETTER_SENDER = newsletterSender();

function layout(locale: Locale, title: string, body: string, cta?: { href: string; label: string }) {
  const t = messages[locale].emails.layout;
  const button = cta
    ? `<p style="margin:28px 0"><a href="${escapeHtml(cta.href)}" style="background:#407bff;color:#fff;padding:12px 20px;text-decoration:none;border-radius:2px;font-weight:500">${escapeHtml(cta.label)}</a></p>
       <p style="font-size:12px;color:#8a8e95">${escapeHtml(t.fallback)}<br>${escapeHtml(cta.href)}</p>`
    : '';
  return `<div style="font-family:system-ui,-apple-system,'Segoe UI',sans-serif;max-width:520px;margin:0 auto;color:#0f0f12">
    <p style="font-weight:800;font-size:17px;letter-spacing:-0.02em">Lúmina W · <span style="color:#407bff">${escapeHtml(t.blog)}</span></p>
    <h1 style="font-size:22px;letter-spacing:-0.02em">${escapeHtml(title)}</h1>
    ${body}
    ${button}
  </div>`;
}

/** `<strong>` con texto de usuario ya escapado, para insertarlo en un texto del diccionario. */
function strong(value: string): string {
  return `<strong>${escapeHtml(value)}</strong>`;
}

async function send(to: string, subject: string, htmlContent: string, sender: Sender = SENDER) {
  if (!apiKey) {
    // Sin API key (desarrollo local) no se envía nada: el link queda en la
    // consola del server para poder probar los flujos.
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[brevo:dev] Para ${to} · ${subject}\n${htmlContent.match(/href="([^"]+)"/)?.[1] ?? htmlContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}`);
      return;
    }
    throw new Error('BREVO_API_KEY no está configurada');
  }
  await brevo.transactionalEmails.sendTransacEmail({
    sender,
    to: [{ email: to }],
    subject,
    htmlContent,
  });
}

/** Notificaciones secundarias: un fallo de Brevo no debe tumbar la acción del usuario. */
async function sendQuietly(to: string, subject: string, htmlContent: string) {
  try {
    await send(to, subject, htmlContent);
  } catch (error) {
    console.error('[brevo] envío fallido', error);
  }
}

export async function sendVerificationEmail(to: string, token: string, locale: Locale) {
  const t = messages[locale].emails.verify;
  const href = absoluteUrl(`/auth/verify?token=${encodeURIComponent(token)}`, locale);
  await send(to, t.subject, layout(locale, t.title, `<p>${escapeHtml(t.body)}</p>`, { href, label: t.cta }));
}

export async function sendPasswordResetEmail(to: string, token: string, locale: Locale) {
  const t = messages[locale].emails.reset;
  const href = absoluteUrl(`/auth/reset?token=${encodeURIComponent(token)}`, locale);
  await send(to, t.subject, layout(locale, t.title, `<p>${escapeHtml(t.body)}</p>`, { href, label: t.cta }));
}

export async function sendPasswordCodeEmail(to: string, code: string, locale: Locale) {
  const t = messages[locale].emails.code;
  await send(
    to,
    t.subject,
    layout(
      locale,
      t.title,
      `<p>${escapeHtml(t.intro)}</p>
       <p style="font-family:ui-monospace,Menlo,monospace;font-size:28px;letter-spacing:0.18em;font-weight:700;background:#f2f4f8;padding:14px 18px;display:inline-block;margin:8px 0">${escapeHtml(code)}</p>
       <p>${escapeHtml(t.outro)}</p>`,
    ),
  );
}

export async function sendReplyNotification(params: {
  to: string;
  replierName: string;
  postSlug: string;
  postTitle: string;
  locale: Locale;
}) {
  const { to, replierName, postSlug, postTitle, locale } = params;
  const t = messages[locale].emails.reply;
  await sendQuietly(
    to,
    fmt(t.subject, { name: replierName }),
    layout(
      locale,
      t.title,
      `<p>${fmt(escapeHtml(t.body), { name: strong(replierName), post: escapeHtml(postTitle) })}</p>`,
      { href: `${absoluteUrl(`/posts/${postSlug}`, locale)}#comentarios`, label: t.cta },
    ),
  );
}

export async function sendFollowNotification(params: {
  to: string;
  followerName: string;
  followerUsername: string;
  locale: Locale;
}) {
  const { to, followerName, followerUsername, locale } = params;
  const t = messages[locale].emails.follow;
  await sendQuietly(
    to,
    fmt(t.subject, { name: followerName }),
    layout(locale, t.title, `<p>${fmt(escapeHtml(t.body), { name: strong(followerName) })}</p>`, {
      href: absoluteUrl(`/profile/${followerUsername}`, locale),
      label: t.cta,
    }),
  );
}

export async function sendFavoriteNotification(params: {
  to: string;
  fanName: string;
  postSlug: string;
  postTitle: string;
  locale: Locale;
}) {
  const { to, fanName, postSlug, postTitle, locale } = params;
  const t = messages[locale].emails.favorite;
  await sendQuietly(
    to,
    fmt(t.subject, { name: fanName }),
    layout(
      locale,
      t.title,
      `<p>${fmt(escapeHtml(t.body), { name: strong(fanName), post: escapeHtml(postTitle) })}</p>`,
      { href: absoluteUrl(`/posts/${postSlug}`, locale), label: t.cta },
    ),
  );
}

/** ¿Hay API key y lista para suscribir y enviar la newsletter en ese idioma? Sin idioma: en alguno de los dos. */
export function newsletterConfigured(locale?: Locale): boolean {
  if (!apiKey) return false;
  return locale ? newsletterListIdFor(locale) !== null : LOCALES.some((l) => newsletterListIdFor(l) !== null);
}

/**
 * Correo de prueba de un post, solo a la persona que lo pide (no crea campaña
 * en Brevo). Sale con el remitente de la newsletter, así la prueba también
 * comprueba que ese remitente está aceptado.
 */
/** Prueba al correo de la admin: el prefijo del asunto va en el idioma de su cuenta (`locale`). */
export async function sendNewsletterTest(to: string, subject: string, html: string, locale: Locale) {
  await send(to, `${messages[locale].emails.newsletter.testPrefix} ${subject}`, html, NEWSLETTER_SENDER);
}

/**
 * Crea la campaña en Brevo para toda la lista del idioma y la envía ahora. Devuelve el
 * id de la campaña. Es irreversible: una vez enviada no se puede recuperar.
 */
export async function sendNewsletterCampaign(params: {
  name: string;
  subject: string;
  previewText: string;
  html: string;
  /** Idioma del post: la campaña va a la lista de ese idioma. */
  locale: Locale;
}): Promise<number> {
  const listId = newsletterListIdFor(params.locale);
  if (!apiKey || listId === null) throw new Error('La newsletter no está configurada');
  const { id } = await brevo.emailCampaigns.createEmailCampaign({
    name: params.name,
    subject: params.subject,
    previewText: params.previewText.slice(0, 200),
    sender: NEWSLETTER_SENDER,
    htmlContent: params.html,
    recipients: { listIds: [listId] },
    tag: 'blog-w',
  });
  await brevo.emailCampaigns.sendEmailCampaignNow({ campaignId: id });
  return id;
}

export type NewsletterResult = 'ok' | 'not_configured' | 'error';

export async function subscribeToNewsletter(email: string, locale: Locale): Promise<NewsletterResult> {
  const listId = newsletterListIdFor(locale);
  if (!apiKey || listId === null) return 'not_configured';
  try {
    await brevo.contacts.createContact({ email, listIds: [listId], updateEnabled: true });
    return 'ok';
  } catch (error) {
    console.error('[brevo] suscripción fallida', error);
    return 'error';
  }
}
