'use server';

import { revalidatePath } from 'next/cache';

import type { FormState } from '@/app/auth/actions';
import { isLocale } from '@/i18n/config';
import { fmt } from '@/i18n/format';
import { getT } from '@/i18n/server';
import { sendPasswordCodeEmail } from '@/lib/brevo';
import { db } from '@/lib/db';
import { hashPassword, passwordError, PASSWORD_MIN, verifyPassword } from '@/lib/password';
import { checkRateLimits, LIMITS, rateLimitText, rulesFor } from '@/lib/rate-limit';
import { getCurrentUser } from '@/lib/session';
import { isOwnAvatarUrl } from '@/lib/storage';
import { consumeCode, issueCode } from '@/lib/tokens';
import { isValidUsername, normalizeUsername } from '@/lib/utils';

function field(formData: FormData, name: string, max: number): string {
  return String(formData.get(name) ?? '').trim().slice(0, max);
}

function optionalUrl(value: string): string | null | undefined {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { t } = await getT();
  const a = t.account.actions;
  const user = await getCurrentUser();
  if (!user) return { error: a.sessionExpired };

  // También frena sondear nombres de usuario ocupados (el mensaje no cambia).
  const blocked = await checkRateLimits(rulesFor('updateProfile', LIMITS.updateProfile, { userId: user.id }));
  if (blocked) return { error: await rateLimitText(blocked) };

  const name = field(formData, 'name', 80);
  const username = normalizeUsername(field(formData, 'username', 40));
  const headline = field(formData, 'headline', 80);
  const bio = field(formData, 'bio', 600);
  const avatarRaw = field(formData, 'avatar', 600);
  const locale = formData.get('locale');

  if (!isLocale(locale)) return { error: a.localeInvalid };
  if (!name) return { error: a.nameRequired };
  if (!isValidUsername(username)) {
    return { error: a.usernameInvalid };
  }
  const taken = await db.user.findUnique({ where: { username }, select: { id: true } });
  if (taken && taken.id !== user.id) return { error: a.usernameTaken };

  // La foto solo puede ser una imagen subida por esta cuenta, la que ya tenía
  // (p. ej. la de Google o GitHub) o ninguna: nunca una URL arbitraria.
  const { avatar: currentAvatar } = await db.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { avatar: true },
  });
  const avatar = avatarRaw || null;
  if (avatar && avatar !== currentAvatar && !isOwnAvatarUrl(avatar, user.id)) {
    return { error: a.avatarNotOwn };
  }

  const links: Record<string, string> = {};
  for (const key of ['website', 'linkedin', 'github', 'x'] as const) {
    const url = optionalUrl(field(formData, key, 300));
    if (url === undefined) return { error: a.linksInvalid };
    if (url) links[key] = url;
  }

  await db.user.update({
    where: { id: user.id },
    data: { name, username, headline: headline || null, bio: bio || null, avatar, links, locale },
  });
  revalidatePath('/', 'layout');
  return { ok: true, message: a.profileUpdated };
}

/** Manda al correo de la cuenta un código para crear la primera contraseña (cuentas que entran solo por OAuth). */
export async function sendPasswordCodeAction(): Promise<FormState> {
  const { t, locale } = await getT();
  const a = t.account.actions;
  const user = await getCurrentUser();
  if (!user) return { error: a.sessionExpired };

  const blocked = await checkRateLimits(rulesFor('sendPasswordCode', LIMITS.sendPasswordCode, { userId: user.id }));
  if (blocked) return { error: await rateLimitText(blocked) };

  const record = await db.user.findUnique({ where: { id: user.id }, select: { passwordHash: true, email: true, locale: true } });
  if (!record) return { error: a.sessionExpired };
  if (record.passwordHash) return { error: a.alreadyHasPassword };

  try {
    await sendPasswordCodeEmail(
      record.email,
      await issueCode('setpw', record.email),
      isLocale(record.locale) ? record.locale : locale,
    );
  } catch (error) {
    console.error('[me] no se pudo enviar el código', error);
    return { error: a.emailFailed };
  }
  return { ok: true, message: fmt(a.codeSent, { email: record.email }) };
}

export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { t } = await getT();
  const a = t.account.actions;
  const user = await getCurrentUser();
  if (!user) return { error: a.sessionExpired };

  const blocked = await checkRateLimits(rulesFor('changePassword', LIMITS.changePassword, { userId: user.id }));
  if (blocked) return { error: await rateLimitText(blocked) };

  const current = String(formData.get('current') ?? '');
  const code = String(formData.get('code') ?? '');
  const next = String(formData.get('password') ?? '');
  const record = await db.user.findUnique({ where: { id: user.id }, select: { passwordHash: true, email: true } });
  if (!record) return { error: a.sessionExpired };

  // Con contraseña se pide la actual; sin ella (Google, GitHub, LinkedIn), el
  // código que llegó al correo de la cuenta. Se valida antes de gastar el código.
  const pwRaw = passwordError(next);
  const pwError = pwRaw
    ? next.length < PASSWORD_MIN
      ? fmt(a.passwordTooShort, { min: PASSWORD_MIN })
      : a.passwordTooLong
    : null;
  if (record.passwordHash) {
    if (!(await verifyPassword(current, record.passwordHash))) return { error: a.currentWrong };
    if (pwError) return { error: pwError };
  } else {
    if (pwError) return { error: pwError };
    if (!(await consumeCode('setpw', record.email, code))) {
      return { error: a.codeInvalid };
    }
  }

  const changed = Boolean(record.passwordHash);
  await db.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(next),
      // Cambiar una contraseña existente cierra todas las sesiones abiertas
      // (también esta): quien la tuviera robada pierde el acceso.
      ...(changed ? { sessionVersion: { increment: 1 } } : {}),
    },
  });
  if (!changed) revalidatePath('/me');
  return changed
    ? { ok: true, message: a.passwordChanged, signOut: true }
    : { ok: true, message: a.passwordCreated };
}
