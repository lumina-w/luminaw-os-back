import { getServerSession } from 'next-auth';
import { authOptions, isAdminEmail } from '@/lib/auth';
import { getLocale, redirectTo } from '@/i18n/server';
import { toPublicPath } from '@/i18n/paths';
import { db } from '@/lib/db';

export type CurrentUser = {
  id: string;
  email: string;
  username: string;
  name: string;
  avatar: string | null;
  isAdmin: boolean;
};

/**
 * Usuario de la sesión leído de la base, no del JWT: los permisos (admin,
 * autoría) se deciden con datos frescos aunque el token tenga días. Una cuenta
 * suspendida, o un token de una versión de sesión anterior (se sube al cambiar
 * o restablecer la contraseña), cuenta como sin sesión.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      username: true,
      name: true,
      avatar: true,
      suspendedAt: true,
      sessionVersion: true,
    },
  });
  if (!user || user.suspendedAt || user.sessionVersion !== session.user.sv) return null;
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    name: user.name,
    avatar: user.avatar,
    isAdmin: isAdminEmail(user.email),
  };
}

export async function requireUser(callbackUrl: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    // El callback va ya en la ruta pública del idioma, así vuelve directo sin otra redirección.
    const target = toPublicPath(callbackUrl, await getLocale());
    return redirectTo(`/auth/signin?callbackUrl=${encodeURIComponent(target)}`);
  }
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser('/admin');
  if (!user.isAdmin) return redirectTo('/');
  return user;
}

/** Ids de los admins (usuarios con el correo de ADMIN_EMAIL), para notificarles. */
export async function adminUserIds(): Promise<string[]> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!email) return [];
  const admin = await db.user.findUnique({ where: { email }, select: { id: true } });
  return admin ? [admin.id] : [];
}
