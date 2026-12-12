import { NextResponse } from 'next/server';

import { getT } from '@/i18n/server';
import { checkRateLimits, rateLimitText, type RateLimitRule } from '@/lib/rate-limit';
import { getCurrentUser, type CurrentUser } from '@/lib/session';

export function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function readJson<T>(request: Request): Promise<Partial<T>> {
  try {
    const data = await request.json();
    return data && typeof data === 'object' ? (data as Partial<T>) : {};
  } catch {
    return {};
  }
}

type OriginInput = {
  method: string;
  origin?: string | null;
  secFetchSite?: string | null;
  /** Hosts con los que el navegador pudo llegar al sitio (`Host` y `X-Forwarded-Host`). */
  hosts: (string | null | undefined)[];
};

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Defensa CSRF por origen para las rutas que mutan. Un navegador siempre manda
 * `Origin` (y `Sec-Fetch-Site`) en un POST/PATCH/DELETE entre sitios, y la
 * página que lo provoca no puede falsearlos. Falla cerrado: si `Origin` existe y
 * no es el de este sitio, se rechaza (también `Origin: null`); si
 * `Sec-Fetch-Site` dice que no es del mismo origen, también. Sin ninguna de las
 * dos cabeceras (curl, servidores) no hay navegador de por medio y no hay CSRF
 * posible, así que pasa: la sesión sigue siendo obligatoria.
 */
export function isSameOriginRequest({ method, origin, secFetchSite, hosts }: OriginInput): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return true;
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') return false;
  if (origin !== undefined && origin !== null) {
    let originHost: string;
    try {
      originHost = new URL(origin).host;
    } catch {
      return false;
    }
    const allowed = hosts.flatMap((h) => (h ? h.split(',') : [])).map((h) => h.trim().toLowerCase());
    return allowed.includes(originHost.toLowerCase());
  }
  return true;
}

/**
 * Respuesta 403 lista para devolver si el request mutador viene de otro
 * origen; null si pasa. Va al inicio de todo POST/PATCH/DELETE de `/api`,
 * excepto `/api/auth/*` (NextAuth trae su propio token CSRF y sus callbacks de
 * OAuth llegan del proveedor). Ninguna ruta del blog acepta peticiones de
 * otros sitios: no hay webhooks ni API pública de escritura.
 */
export async function rejectCrossOrigin(request: Request): Promise<NextResponse | null> {
  const ok = isSameOriginRequest({
    method: request.method,
    origin: request.headers.get('origin'),
    secFetchSite: request.headers.get('sec-fetch-site'),
    hosts: [request.headers.get('x-forwarded-host'), request.headers.get('host'), new URL(request.url).host],
  });
  return ok ? null : jsonError((await getT()).t.api.crossOrigin, 403);
}

/** Usuario de la sesión o una respuesta 401 lista para devolver. */
export async function apiUser(): Promise<CurrentUser | NextResponse> {
  const user = await getCurrentUser();
  return user ?? jsonError((await getT()).t.api.unauthorized, 401);
}

/** Respuesta 429 lista para devolver si alguna regla bloquea; null si todas pasan. */
export async function rateLimitedResponse(rules: RateLimitRule[]) {
  const blocked = await checkRateLimits(rules);
  if (!blocked) return null;
  const retryAfter = Math.max(1, Math.ceil((blocked.resetAt.getTime() - Date.now()) / 1000));
  return NextResponse.json(
    { error: await rateLimitText(blocked) },
    { status: 429, headers: { 'Retry-After': String(retryAfter) } },
  );
}
