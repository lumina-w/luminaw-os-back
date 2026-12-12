import { pickLocale, type Locale } from '@/i18n/config';

const BOT_UA = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|discord|embedly|preview|lighthouse/i;

type HeaderReader = { get(name: string): string | null };

/**
 * ¿Hay que llevar a esta persona a la versión de la página en otro idioma?
 *
 * Solo en la primera visita (sin cookie de idioma), en una navegación real a una
 * página (no un bot, un prefetch ni una petición de datos) cuando el idioma que
 * pide el navegador no es el de la ruta. Devuelve el idioma al que redirigir o
 * null. Los bots no se redirigen: cada URL se queda en su idioma para que los
 * enlaces compartidos y el SEO (hreflang) sean estables.
 */
export function autoRedirectLocale(input: {
  method: string;
  headers: HeaderReader;
  hasLocaleCookie: boolean;
  pathLocale: Locale;
}): Locale | null {
  const { method, headers, hasLocaleCookie, pathLocale } = input;
  if (method !== 'GET' && method !== 'HEAD') return null;
  if (hasLocaleCookie) return null;
  if (BOT_UA.test(headers.get('user-agent') ?? '')) return null;
  if (headers.get('rsc') || headers.get('next-router-prefetch') || headers.get('purpose') === 'prefetch') return null;

  const dest = headers.get('sec-fetch-dest');
  const isNavigation = dest ? dest === 'document' : (headers.get('accept') ?? '').includes('text/html');
  if (!isNavigation) return null;

  const preferred = pickLocale(headers.get('accept-language'));
  return preferred !== pathLocale ? preferred : null;
}
