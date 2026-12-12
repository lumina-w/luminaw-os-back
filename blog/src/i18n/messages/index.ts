import type { Locale } from '@/i18n/config';

import { en } from '@/i18n/messages/en';
import { es } from '@/i18n/messages/es';

export type Messages = typeof es;

export const messages: Record<Locale, Messages> = { es, en };

/** Namespaces que viajan al navegador. Los demás (legal, correos, API...) solo se usan en el server. */
export const CLIENT_NAMESPACES = ['common', 'categories', 'nav', 'home', 'post', 'auth', 'account', 'editor', 'admin'] as const;

export type ClientMessages = Pick<Messages, (typeof CLIENT_NAMESPACES)[number]>;

export function clientMessages(locale: Locale): ClientMessages {
  const all = messages[locale];
  return Object.fromEntries(CLIENT_NAMESPACES.map((ns) => [ns, all[ns]])) as ClientMessages;
}
