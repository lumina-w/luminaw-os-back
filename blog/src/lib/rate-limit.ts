import { createHash } from 'node:crypto';
import { isIP } from 'node:net';

import type { Locale } from '@/i18n/config';
import { pluralize } from '@/i18n/format';
import { messages } from '@/i18n/messages';
import { getLocale } from '@/i18n/server';
import { db } from '@/lib/db';

export type RateLimitResult = { allowed: boolean; remaining: number; resetAt: Date };
export type RateLimitRule = {
  key: string;
  limit: number;
  windowMs: number;
  /** Si la base falla, bloquea en vez de dejar pasar (credenciales y tokens). */
  failClosed?: boolean;
};

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;

/**
 * Límites por acción. Los de comentarios, favoritos, follow y posts vienen de
 * la integración anterior; el resto cubre las rutas que envían correo o
 * aceptan credenciales, que son las que se pueden abusar sin sesión.
 *
 * `failClosed: true` marca las que protegen credenciales o tokens: si la base
 * del limitador no responde, se bloquea la acción en vez de dejarla pasar sin
 * freno (un atacante que tumbe la tabla no debe ganar intentos infinitos). El
 * resto sigue fail-open: un fallo del limitador no puede tumbar el sitio.
 */
export const LIMITS = {
  register: { perIp: [15, HOUR], perEmail: [3, HOUR], failClosed: true },
  resendVerification: { perIp: [10, HOUR], perEmail: [3, HOUR], failClosed: true },
  forgotPassword: { perIp: [10, HOUR], perEmail: [3, HOUR], failClosed: true },
  // Activar la cuenta exige token + contraseña: por IP, y por cuenta una vez
  // que el token revela el correo (frena adivinar la contraseña desde varias IP).
  verifyEmail: { perIp: [20, HOUR], perEmail: [10, HOUR], failClosed: true },
  resetPassword: { perIp: [10, HOUR], failClosed: true },
  login: { perIp: [30, 15 * MINUTE], failClosed: true },
  changePassword: { perUser: [10, HOUR], failClosed: true },
  sendPasswordCode: { perUser: [3, HOUR], failClosed: true },
  updateProfile: { perUser: [20, HOUR] },
  newsletter: { perIp: [5, HOUR] },
  search: { perIp: [120, MINUTE] },
  comment: { perUser: [10, HOUR] },
  like: { perUser: [60, HOUR] },
  favorite: { perUser: [30, HOUR] },
  follow: { perUser: [30, HOUR] },
  post: { perUser: [20, HOUR] },
  /** DELETE de posts, comentarios, likes, guardados y follows. */
  remove: { perUser: [60, HOUR] },
  upload: { perUser: [30, HOUR] },
  newsletterSend: { perUser: [5, HOUR] },
  /** Cada traducción llama a la API de Anthropic (con costo). */
  retranslate: { perUser: [10, HOUR] },
} as const;

/**
 * Cuenta una llamada más para `key` y dice si sigue dentro del límite.
 *
 * Una sola sentencia atómica: dos requests simultáneos no pueden leer el mismo
 * contador. Ventana fija: al vencer, la primera llamada la reinicia. Se compara
 * contra `NOW() AT TIME ZONE 'UTC'` porque las columnas son `timestamp` sin
 * zona y Prisma las guarda en UTC.
 */
export async function consumeRateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  const windowSeconds = windowMs / 1000;
  const rows = await db.$queryRaw<{ count: number; resetAt: Date }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt", "updatedAt")
    VALUES (
      ${key}, 1,
      (NOW() AT TIME ZONE 'UTC') + make_interval(secs => ${windowSeconds}::double precision),
      NOW() AT TIME ZONE 'UTC'
    )
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" <= (NOW() AT TIME ZONE 'UTC') THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE
        WHEN "RateLimit"."resetAt" <= (NOW() AT TIME ZONE 'UTC') THEN EXCLUDED."resetAt"
        ELSE "RateLimit"."resetAt"
      END,
      "updatedAt" = NOW() AT TIME ZONE 'UTC'
    RETURNING "count", "resetAt"`;

  const { count, resetAt } = rows[0];
  // Ocasionalmente se limpian las ventanas vencidas hace más de un día.
  if (Math.random() < 0.02) {
    db.rateLimit
      .deleteMany({ where: { resetAt: { lt: new Date(Date.now() - 24 * HOUR) } } })
      .catch(() => undefined);
  }
  return { allowed: count <= limit, remaining: Math.max(0, limit - count), resetAt };
}

/** Reintento sugerido cuando se bloquea por un fallo del limitador (fail-closed). */
const FAIL_CLOSED_RETRY_MS = MINUTE;

/**
 * Aplica varias reglas y devuelve la primera que bloquea, o null si todas
 * pasan. Si la base falla, deja pasar (es una defensa, no puede tumbar el
 * sitio; se registra el error), salvo en las reglas `failClosed`, que bloquean.
 */
export async function checkRateLimits(rules: RateLimitRule[]): Promise<RateLimitResult | null> {
  for (const rule of rules) {
    try {
      const result = await consumeRateLimit(rule.key, rule.limit, rule.windowMs);
      if (!result.allowed) return result;
    } catch (error) {
      console.error('[rate-limit] no se pudo consultar el límite', error);
      if (rule.failClosed) {
        return { allowed: false, remaining: 0, resetAt: new Date(Date.now() + FAIL_CLOSED_RETRY_MS) };
      }
      return null;
    }
  }
  return null;
}

type HeaderBag = Headers | Record<string, string | string[] | undefined>;

function readHeader(headers: HeaderBag, name: string): string | undefined {
  if (typeof (headers as Headers).get === 'function') return (headers as Headers).get(name) ?? undefined;
  const value = (headers as Record<string, string | string[] | undefined>)[name];
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Identificador del cliente para los límites por IP. En Vercel `x-forwarded-for`
 * la fija la plataforma. Solo se acepta lo que de verdad es una IP (así una
 * cabecera enorme o con basura no fabrica llaves arbitrarias en `RateLimit`).
 *
 * Sin IP válida (otro proxy que no la pasa, un request directo) NO se usa un
 * cubo global compartido: eso permitiría que una sola conexión sin IP agote el
 * límite de todas las demás y bloquee a todo el mundo. En su lugar se agrupa
 * por una huella corta de `user-agent` + `accept-language`: reparte a los
 * clientes en muchos cubos y quien abusa solo se bloquea a sí mismo. Rotar el
 * user-agent evade el límite, pero solo pasa cuando falta la IP, que en
 * producción (Vercel) no ocurre.
 */
export function clientIp(headers: HeaderBag): string {
  const forwarded = readHeader(headers, 'x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded && isIP(forwarded)) return forwarded;
  const real = readHeader(headers, 'x-real-ip')?.trim();
  if (real && isIP(real)) return real;
  const fingerprint = `${readHeader(headers, 'user-agent') ?? ''}|${readHeader(headers, 'accept-language') ?? ''}`;
  return `noip-${createHash('sha256').update(fingerprint).digest('hex').slice(0, 16)}`;
}

/** "Demasiados intentos. Vuelve a intentarlo en 12 minutos." (en el idioma pedido) */
export function rateLimitMessage(
  result: Pick<RateLimitResult, 'resetAt'>,
  locale: Locale = 'es',
  now: Date = new Date(),
): string {
  const minutes = Math.max(1, Math.ceil((result.resetAt.getTime() - now.getTime()) / MINUTE));
  return pluralize(messages[locale].api.rateLimited, minutes);
}

/** Igual que `rateLimitMessage`, en el idioma del request en curso. */
export async function rateLimitText(result: Pick<RateLimitResult, 'resetAt'>): Promise<string> {
  return rateLimitMessage(result, await getLocale());
}

/** Reglas por IP y por correo/usuario para una acción con `perIp` y/o `perEmail`. */
export function rulesFor(
  action: string,
  spec: {
    perIp?: readonly [number, number];
    perEmail?: readonly [number, number];
    perUser?: readonly [number, number];
    failClosed?: boolean;
  },
  ids: { ip?: string; email?: string; userId?: string },
): RateLimitRule[] {
  const rules: RateLimitRule[] = [];
  const failClosed = spec.failClosed ? { failClosed: true } : {};
  if (spec.perIp && ids.ip) {
    rules.push({ key: `${action}:ip:${ids.ip}`, limit: spec.perIp[0], windowMs: spec.perIp[1], ...failClosed });
  }
  if (spec.perEmail && ids.email) {
    rules.push({ key: `${action}:email:${ids.email}`, limit: spec.perEmail[0], windowMs: spec.perEmail[1], ...failClosed });
  }
  if (spec.perUser && ids.userId) {
    rules.push({ key: `${action}:user:${ids.userId}`, limit: spec.perUser[0], windowMs: spec.perUser[1], ...failClosed });
  }
  return rules;
}
