/**
 * Google Analytics 4, solo con consentimiento. La medición se activa con
 * `NEXT_PUBLIC_GA_MEASUREMENT_ID`; sin ella no hay analítica ni aviso de
 * cookies. Vercel Web Analytics (sin cookies) es independiente.
 */

export const CONSENT_KEY = 'blog_cookies';
export type Consent = 'accepted' | 'rejected';

/** Dominios de Lúmina W y sus productos: GA4 enlaza la sesión al pasar de uno a otro. */
export const CROSS_DOMAINS = ['luminaw.co', 'terracoreapp.co', 'okroot.co'];

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __gaLoaded?: boolean;
  }
}

export function parseConsent(value: string | null | undefined): Consent | null {
  return value === 'accepted' || value === 'rejected' ? value : null;
}

/**
 * Agrega la atribución UTM a un enlace hacia otro sitio de Lúmina W, para que
 * sepa que la visita viene del blog. No pisa los `utm_*` que ya traiga el enlace.
 */
export function withUtm(href: string, params: { campaign: string; content: string }): string {
  try {
    const url = new URL(href);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return href;
    const defaults: Record<string, string> = {
      utm_source: 'blog',
      utm_medium: 'referral',
      utm_campaign: params.campaign,
      utm_content: params.content,
    };
    for (const [key, value] of Object.entries(defaults)) {
      if (!url.searchParams.has(key)) url.searchParams.set(key, value);
    }
    return url.toString();
  } catch {
    return href;
  }
}

/** Evento de GA4; no hace nada si no hay consentimiento (gtag no está cargado). */
export function trackEvent(name: string, params: Record<string, string | number> = {}) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  window.gtag('event', name, { transport_type: 'beacon', ...params });
}

/** Carga gtag.js una sola vez. Los page_view los manda `CookieConsent` en cada ruta. */
export function loadGa(id: string) {
  if (typeof window === 'undefined' || window.__gaLoaded) return;
  window.__gaLoaded = true;
  (window as unknown as Record<string, unknown>)[`ga-disable-${id}`] = false;

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer!.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', id, { send_page_view: false, linker: { domains: CROSS_DOMAINS } });
}

/** Si se retira el consentimiento: apaga la medición y borra las cookies `_ga*` (mejor esfuerzo). */
export function disableGa(id: string) {
  if (typeof window === 'undefined') return;
  (window as unknown as Record<string, unknown>)[`ga-disable-${id}`] = true;
  const host = window.location.hostname;
  const parts = host.split('.');
  const domains = [host, ...(parts.length > 2 ? [`.${parts.slice(-2).join('.')}`] : [`.${host}`])];
  for (const cookie of document.cookie.split('; ')) {
    const name = cookie.split('=')[0];
    if (!name.startsWith('_ga')) continue;
    for (const domain of domains) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${domain}`;
  }
}
