import { getCurrentUser } from '@/lib/session';

/**
 * The API reference is for Lúmina W developers only, which here means the
 * signed-in admin (`ADMIN_EMAIL`), read fresh from the database like every
 * other permission. Checked in each handler; the middleware never sees `/api`.
 */
export async function canReadApiDocs(): Promise<boolean> {
  const user = await getCurrentUser();
  return Boolean(user?.isAdmin);
}

/** 404 instead of 401/403, so the reference does not reveal it exists. */
export function apiDocsNotFound(): Response {
  return new Response('Not Found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'private, no-store' },
  });
}
