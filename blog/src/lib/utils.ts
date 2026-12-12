/** Genera un slug URL-safe desde un título, normalizando acentos españoles. */
export function slugify(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

const USERNAME_REGEX = /^[a-z0-9-]{3,20}$/;

/** Normaliza un nombre a un username slug-friendly: minúsculas, sin acentos, espacios → guiones. */
export function normalizeUsername(input: string): string {
  return slugify(input).slice(0, 20);
}

/** Alfanumérico + guión, 3-20 caracteres. */
export function isValidUsername(username: string): boolean {
  return USERNAME_REGEX.test(username);
}

const WORDS_PER_MINUTE = 200;
const MIN_READ_TIME = 3;

/** Read time estimado a partir del cuerpo del post: words / 200, mínimo 3 min. */
export function calculateReadTime(body: string): number {
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(MIN_READ_TIME, Math.ceil(words / WORDS_PER_MINUTE));
}

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? '').trim().toLowerCase();
}

// Validación de forma, no de existencia: la verificación real es el link por
// correo.
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_REGEX.test(email);
}

/** Solo rutas internas como destino post-login: evita open redirects. */
export function safeCallbackUrl(value: string | null | undefined, fallback = '/'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  return value;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
