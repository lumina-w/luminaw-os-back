/**
 * Cabeceras de seguridad de todas las respuestas. Puro (sin Next ni la base)
 * para que `next.config.ts`, el middleware y los tests compartan la misma
 * fuente.
 */

/** Cabeceras fijas: iguales en todas las rutas. */
export const STATIC_SECURITY_HEADERS: { key: string; value: string }[] = [
  // 2 años; sin `preload` a propósito (entrar a la lista es una decisión aparte).
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

/** CSP de respuestas que no son páginas (API, estáticos): no cargan nada. */
export const LOCKED_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

/**
 * CSP of `/api/docs` (Swagger UI, admin only). Same-origin files only, no CDN
 * and no inline scripts; `style-src 'unsafe-inline'` and `img-src data:`
 * because Swagger UI renders `style` attributes and `data:` SVG icons.
 */
export const API_DOCS_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

type CspOptions = {
  /** Nonce de este request (base64). */
  nonce: string;
  /** `next dev` necesita `eval` para el overlay y los source maps de React. */
  dev?: boolean;
  /** Deploys de preview de Vercel: la barra de comentarios de vercel.live. */
  preview?: boolean;
};

/**
 * CSP de las páginas.
 *
 * - `script-src` va con nonce + `'strict-dynamic'`, sin `'unsafe-inline'`: el
 *   layout es `force-dynamic`, así que cada request puede llevar su nonce y
 *   Next lo aplica a sus scripts. Con `strict-dynamic` los scripts que cargan
 *   los de confianza (gtag.js tras el consentimiento, el de Vercel Analytics)
 *   heredan la confianza; los hosts de la lista solo valen de respaldo para
 *   navegadores sin soporte de `strict-dynamic`.
 * - `style-src` conserva `'unsafe-inline'`: React pinta atributos `style` y
 *   Next inyecta estilos en línea; un estilo no ejecuta código y los
 *   atributos no admiten nonce.
 * - `img-src https:` y `media-src https:` porque el Markdown de un post
 *   admite imágenes y `<video>` de cualquier dominio https (Supabase Storage,
 *   avatares de GitHub y Google ya caen ahí).
 */
export function buildCsp({ nonce, dev = false, preview = false }: CspOptions): string {
  const live = preview ? ' https://vercel.live' : '';
  const directives: string[] = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://www.googletagmanager.com https://va.vercel-scripts.com${live}${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline' https://api.fontshare.com",
    "font-src 'self' https://cdn.fontshare.com data:",
    "img-src 'self' data: blob: https:",
    "media-src 'self' https:",
    `connect-src 'self' https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://www.google.com https://vitals.vercel-insights.com https://va.vercel-scripts.com${live}${preview ? ' wss://ws-us3.pusher.com' : ''}`,
    preview ? "frame-src https://vercel.live" : "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
  ];
  if (!dev) directives.push('upgrade-insecure-requests');
  return directives.join('; ');
}

/** Nonce aleatorio por request (Web Crypto: sirve en el runtime del middleware). */
export function generateNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}
