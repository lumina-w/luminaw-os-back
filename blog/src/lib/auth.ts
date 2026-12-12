import { PrismaAdapter } from '@next-auth/prisma-adapter';
import type { NextAuthOptions } from 'next-auth';
import type { Adapter, AdapterAccount, AdapterUser } from 'next-auth/adapters';
import CredentialsProvider from 'next-auth/providers/credentials';
import GitHubProvider from 'next-auth/providers/github';
import GoogleProvider from 'next-auth/providers/google';
import LinkedInProvider from 'next-auth/providers/linkedin';
import type { OAuthConfig } from 'next-auth/providers/oauth';

import { getLocale } from '@/i18n/server';
import { db } from '@/lib/db';
import { githubProfileUrl, withLinkIfEmpty } from '@/lib/oauth-profile';
import { verifyPassword } from '@/lib/password';
import { checkRateLimits, clientIp, LIMITS, rulesFor } from '@/lib/rate-limit';
import { normalizeEmail, normalizeUsername } from '@/lib/utils';

const MAX_FAILED_LOGINS = 5;
const LOCK_MS = 15 * 60 * 1000;

export function isAdminEmail(email: string | null | undefined): boolean {
  const admin = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(admin && email && email.trim().toLowerCase() === admin);
}

/** Username único a partir del nombre o del correo, para cuentas creadas por OAuth. */
export async function uniqueUsername(seed: string): Promise<string> {
  const base = (normalizeUsername(seed).replace(/^-+|-+$/g, '') || 'lector').slice(0, 16).padEnd(3, '0');
  let candidate = base;
  for (let i = 2; await db.user.findUnique({ where: { username: candidate } }); i++) {
    candidate = `${base}-${i}`.slice(0, 20);
  }
  return candidate;
}

const prismaAdapter = PrismaAdapter(db);

// El User de este schema tiene `username` obligatorio y `avatar` en vez de
// `image`, así que la creación de cuentas por OAuth no puede usar el adapter
// tal cual.
const adapter: Adapter = {
  ...prismaAdapter,
  async createUser(data: Omit<AdapterUser, 'id'>) {
    const email = normalizeEmail(data.email);
    const name = data.name?.trim() || email.split('@')[0];
    const user = await db.user.create({
      data: {
        email,
        name,
        username: await uniqueUsername(data.name || email.split('@')[0]),
        avatar: data.image ?? null,
        // Solo se llega acá después de `signIn`, que exige email verificado
        // por el proveedor.
        emailVerified: new Date(),
        locale: await getLocale(),
      },
    });
    return { ...user, image: user.avatar } as AdapterUser;
  },
  async getUserByEmail(email: string) {
    const user = await db.user.findUnique({ where: { email: normalizeEmail(email) } });
    return user ? ({ ...user, image: user.avatar } as AdapterUser) : null;
  },
  async linkAccount(account: AdapterAccount) {
    // Whitelist: algunos proveedores devuelven campos extra (p. ej.
    // `refresh_token_expires_in`) que no existen en el modelo Account.
    const data = {
      userId: account.userId,
      type: account.type,
      provider: account.provider,
      providerAccountId: account.providerAccountId,
      refresh_token: account.refresh_token ?? null,
      access_token: account.access_token ?? null,
      expires_at: account.expires_at ?? null,
      token_type: account.token_type ?? null,
      scope: account.scope ?? null,
      id_token: account.id_token ?? null,
      session_state: account.session_state ?? null,
    };
    await db.account.create({ data });
    return data as AdapterAccount;
  },
};

// Los tres proveedores vinculan por email (allowDangerousEmailAccountLinking):
// una cuenta creada con contraseña o por invitación se une al OAuth con el
// mismo correo. Es seguro porque `signIn` rechaza correos que el proveedor no
// haya verificado.
const oauthProviders: OAuthConfig<Record<string, unknown>>[] = [];

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  oauthProviders.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      allowDangerousEmailAccountLinking: true,
    }) as unknown as OAuthConfig<Record<string, unknown>>,
  );
}

if (process.env.GITHUB_ID && process.env.GITHUB_SECRET) {
  oauthProviders.push(
    GitHubProvider({
      clientId: process.env.GITHUB_ID,
      clientSecret: process.env.GITHUB_SECRET,
      allowDangerousEmailAccountLinking: true,
    }) as unknown as OAuthConfig<Record<string, unknown>>,
  );
}

if (process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET) {
  // "Sign In with LinkedIn using OpenID Connect": el provider por defecto de
  // NextAuth v4 usa la API v2 anterior, que LinkedIn ya no habilita para apps
  // nuevas. Ver docs/ENVIRONMENT.md > LinkedIn.
  oauthProviders.push(
    LinkedInProvider({
      clientId: process.env.LINKEDIN_CLIENT_ID,
      clientSecret: process.env.LINKEDIN_CLIENT_SECRET,
      client: { token_endpoint_auth_method: 'client_secret_post' },
      wellKnown: 'https://www.linkedin.com/oauth/.well-known/openid-configuration',
      authorization: { params: { scope: 'openid profile email' } },
      idToken: true,
      profile(profile) {
        return { id: profile.sub, name: profile.name, email: profile.email, image: profile.picture };
      },
      allowDangerousEmailAccountLinking: true,
    }) as unknown as OAuthConfig<Record<string, unknown>>,
  );
}

/** Proveedores OAuth configurados, para pintar solo sus botones. */
export const enabledOAuthProviders = oauthProviders.map((p) => ({ id: p.id, name: p.name }));

async function githubEmailIsVerified(accessToken: string | undefined, email: string): Promise<boolean> {
  if (!accessToken) return false;
  const res = await fetch('https://api.github.com/user/emails', {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) return false;
  const emails = (await res.json()) as { email: string; verified: boolean }[];
  return emails.some((e) => e.verified && e.email.toLowerCase() === email);
}

/** true si la cuenta con ese correo puede entrar; si está suspendida, redirige con el motivo. */
async function notSuspendedRedirect(email: string): Promise<true | string> {
  const existing = await db.user.findUnique({ where: { email }, select: { suspendedAt: true } });
  return existing?.suspendedAt ? '/auth/signin?error=SUSPENDED' : true;
}

async function registerFailedLogin(userId: string, failedLoginCount: number) {
  const count = failedLoginCount + 1;
  await db.user.update({
    where: { id: userId },
    data:
      count >= MAX_FAILED_LOGINS
        ? { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCK_MS) }
        : { failedLoginCount: count },
  });
}

export const authOptions: NextAuthOptions = {
  adapter,
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/auth/signin',
    error: '/auth/signin',
    newUser: '/me?welcome=1',
  },
  providers: [
    CredentialsProvider({
      id: 'credentials',
      name: 'Email',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        const email = normalizeEmail(credentials?.email ?? '');
        const password = credentials?.password ?? '';
        if (!email || !password) return null;

        // El bloqueo por cuenta (abajo) frena a quien insiste con un correo; este
        // frena a quien prueba muchas cuentas desde la misma conexión.
        const ipBlocked = await checkRateLimits(
          rulesFor('login', LIMITS.login, { ip: clientIp((req?.headers ?? {}) as Record<string, string>) }),
        );
        if (ipBlocked) throw new Error('RATE_LIMITED');

        const user = await db.user.findUnique({ where: { email } });
        if (user?.lockedUntil && user.lockedUntil > new Date()) throw new Error('LOCKED');

        const valid = await verifyPassword(password, user?.passwordHash);
        if (!user || !valid) {
          if (user) await registerFailedLogin(user.id, user.failedLoginCount);
          return null;
        }
        // Se revisa después de la contraseña: solo quien la conoce se entera
        // de que la cuenta existe y falta verificarla.
        if (!user.emailVerified) throw new Error('EMAIL_NOT_VERIFIED');
        if (user.suspendedAt) throw new Error('SUSPENDED');

        if (user.failedLoginCount > 0 || user.lockedUntil) {
          await db.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null } });
        }
        return { id: user.id, email: user.email, name: user.name, image: user.avatar };
      },
    }),
    ...oauthProviders,
  ],
  callbacks: {
    async signIn({ account, profile, user }) {
      if (!account || account.type !== 'oauth') return true;
      const email = normalizeEmail((profile?.email as string | undefined) ?? user.email ?? '');
      if (!email) return false;
      if (account.provider === 'github') {
        if (!(await githubEmailIsVerified(account.access_token, email))) return false;
        return notSuspendedRedirect(email);
      }
      // Google y LinkedIn (OIDC) informan la verificación en el perfil.
      const verified = (profile as { email_verified?: boolean | string } | undefined)?.email_verified;
      if (verified !== true && verified !== 'true') return false;
      return notSuspendedRedirect(email);
    },
    async jwt({ token, user, trigger }) {
      if (user || trigger === 'update') {
        const id = user?.id ?? token.sub;
        const dbUser = id
          ? await db.user.findUnique({
              where: { id },
              select: { id: true, email: true, name: true, username: true, avatar: true, sessionVersion: true },
            })
          : null;
        if (dbUser) {
          token.sub = dbUser.id;
          token.email = dbUser.email;
          token.name = dbUser.name;
          token.picture = dbUser.avatar;
          token.username = dbUser.username;
          token.isAdmin = isAdminEmail(dbUser.email);
          // Solo al iniciar sesión: un `update` no debe renovar una versión ya revocada.
          if (user) token.sv = dbUser.sessionVersion;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.username = token.username ?? '';
        session.user.isAdmin = Boolean(token.isAdmin);
        session.user.sv = token.sv ?? 0;
        session.user.name = token.name ?? null;
        session.user.image = (token.picture as string | null | undefined) ?? null;
      }
      return session;
    },
  },
  events: {
    async linkAccount({ user }) {
      // Si alguien registró este correo con contraseña pero nunca lo
      // verificó, la dueña real que entra por OAuth recupera la cuenta: se
      // verifica el correo y se descarta esa contraseña.
      const current = await db.user.findUnique({ where: { id: user.id }, select: { emailVerified: true } });
      if (current && !current.emailVerified) {
        await db.user.update({
          where: { id: user.id },
          data: { emailVerified: new Date(), passwordHash: null, failedLoginCount: 0, lockedUntil: null },
        });
      }
    },
    async signIn({ user, account, profile }) {
      if (account?.type !== 'oauth' || !user.email) return;
      // GitHub sí entrega el usuario; LinkedIn (OIDC) no entrega la URL del perfil.
      const github = account.provider === 'github' ? githubProfileUrl(profile) : null;
      if (github) {
        const current = await db.user.findUnique({ where: { id: user.id }, select: { links: true } });
        const links = withLinkIfEmpty(current?.links, 'github', github);
        if (links) await db.user.update({ where: { id: user.id }, data: { links } });
      }
      // Una invitación pendiente se da por usada al entrar con OAuth.
      await db.invitation.updateMany({
        where: { email: normalizeEmail(user.email), used: false },
        data: { used: true, userId: user.id },
      });
    },
  },
};
