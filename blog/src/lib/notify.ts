import { db } from '@/lib/db';
import { isLocale, type Locale } from '@/i18n/config';
import { messages, type Messages } from '@/i18n/messages';

export type NotificationType =
  | 'reply'
  | 'follow'
  | 'favorite'
  | 'like'
  | 'post_pending'
  | 'post_approved'
  | 'post_rejected'
  | 'comment_pending'
  | 'comment_approved'
  | 'comment_rejected';

/**
 * Notificación dentro del blog (campana del nav). Nunca a uno mismo.
 *
 * El texto se guarda ya resuelto, en el idioma de cada destinataria
 * (`User.locale`): `message` recibe los textos de ese idioma y el idioma mismo (para elegir, por ejemplo,
 * el título del post en su versión en ese idioma). `link` es una
 * ruta interna (`/posts/x`) que la página de notificaciones localiza; si apunta
 * a un post, que cambia de slug por idioma, pasa una función que reciba el
 * idioma de la destinataria (ver `postPathFor` en `src/lib/translations.ts`).
 */
export async function notify(params: {
  userIds: string[];
  actorId?: string;
  type: NotificationType;
  referenceId: string;
  message: (t: Messages['notifications'], locale: Locale) => string;
  link: string | ((locale: Locale) => string);
}) {
  const recipients = [...new Set(params.userIds)].filter((id) => id && id !== params.actorId);
  if (recipients.length === 0) return;
  const users = await db.user.findMany({ where: { id: { in: recipients } }, select: { id: true, locale: true } });
  await db.notification.createMany({
    data: users.map((user) => {
      const locale: Locale = isLocale(user.locale) ? user.locale : 'es';
      return {
        userId: user.id,
        type: params.type,
        referenceId: params.referenceId,
        message: params.message(messages[locale].notifications, locale),
        link: typeof params.link === 'function' ? params.link(locale) : params.link,
      };
    }),
  });
}
