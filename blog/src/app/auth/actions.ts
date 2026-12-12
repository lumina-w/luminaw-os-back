'use server';

import { fmt } from '@/i18n/format';
import { getT } from '@/i18n/server';
import { sendPasswordResetEmail, sendVerificationEmail } from '@/lib/brevo';
import { db } from '@/lib/db';
import { hashPassword, PASSWORD_MIN, passwordError, verifyPassword } from '@/lib/password';
import { checkRateLimits, LIMITS, rateLimitText, rulesFor } from '@/lib/rate-limit';
import { getRequestIp } from '@/lib/request-ip';
import { consumeToken, hashToken, issueToken, peekToken } from '@/lib/tokens';
import { isValidEmail, isValidUsername, normalizeEmail, normalizeUsername } from '@/lib/utils';

export type FormState = {
  ok?: boolean;
  error?: string;
  message?: string;
  /** Correo con el que el cliente debe iniciar sesión tras el éxito. */
  email?: string;
  /** El cliente debe cerrar la sesión actual (se revocaron las sesiones). */
  signOut?: boolean;
};

/** Mensaje de contraseña inválida en el idioma del request, o null si es válida. */
function passwordProblem(password: string, t: Awaited<ReturnType<typeof getT>>['t']): string | null {
  if (!passwordError(password)) return null;
  return password.length < PASSWORD_MIN
    ? fmt(t.auth.actions.passwordShort, { min: PASSWORD_MIN })
    : t.auth.actions.passwordLong;
}

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? '').trim();
}

/** Mensaje de "demasiados intentos" si la IP o el correo pasaron su límite, o null. */
async function limitedMessage(
  action: keyof typeof LIMITS,
  email: string | null,
  options: { skipIp?: boolean } = {},
): Promise<string | null> {
  const blocked = await checkRateLimits(
    rulesFor(action, LIMITS[action], {
      ip: options.skipIp ? undefined : await getRequestIp(),
      email: email ?? undefined,
    }),
  );
  return blocked ? rateLimitText(blocked) : null;
}

async function findValidInvitation(token: string) {
  if (!token) return null;
  const invitation = await db.invitation.findUnique({ where: { token: hashToken(token) } });
  if (!invitation || invitation.used || invitation.expiresAt < new Date()) return null;
  return invitation;
}

/**
 * Registro con email y contraseña. Sin invitación, la cuenta queda sin
 * verificar hasta que la persona abre el link del correo y confirma su
 * contraseña. Con invitación, el correo ya está probado (el link llegó ahí) y
 * la cuenta nace verificada.
 */
export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { t, locale } = await getT();
  const a = t.auth.actions;
  const name = field(formData, 'name').slice(0, 80);
  const username = normalizeUsername(field(formData, 'username'));
  const password = String(formData.get('password') ?? '');
  const inviteToken = field(formData, 'invite');

  const invitation = inviteToken ? await findValidInvitation(inviteToken) : null;
  if (inviteToken && !invitation) return { error: a.invalidInvitation };

  const email = invitation ? invitation.email : normalizeEmail(field(formData, 'email'));

  // Solo el límite por IP hasta validar el formato: el de correo no debe
  // crecer con basura que ni siquiera es un correo.
  const ipLimited = await limitedMessage('register', null);
  if (ipLimited) return { error: ipLimited };

  if (!name) return { error: a.nameRequired };
  if (!isValidUsername(username)) {
    return { error: a.invalidUsername };
  }
  if (!isValidEmail(email)) return { error: a.invalidEmail };
  const pwError = passwordProblem(password, t);
  if (pwError) return { error: pwError };

  if (!invitation) {
    // Sin invitación se manda un correo de verificación: se limita por
    // destinatario para que el formulario no sirva para inundar un buzón.
    const emailLimited = await limitedMessage('register', email);
    if (emailLimited) return { error: emailLimited };
  }

  const existing = await db.user.findUnique({ where: { email } });
  const usernameOwner = await db.user.findUnique({ where: { username }, select: { id: true } });
  if (usernameOwner && usernameOwner.id !== existing?.id) return { error: a.usernameTaken };

  const passwordHash = await hashPassword(password);

  if (invitation) {
    if (existing?.emailVerified) {
      return { error: a.accountExists };
    }
    const user = existing
      ? await db.user.update({
          where: { id: existing.id },
          data: { name, username, passwordHash, emailVerified: new Date(), failedLoginCount: 0, lockedUntil: null, locale },
        })
      : await db.user.create({ data: { name, username, email, passwordHash, emailVerified: new Date(), locale } });
    await db.invitation.update({ where: { id: invitation.id }, data: { used: true, userId: user.id } });
    return { ok: true, email };
  }

  if (existing?.emailVerified) {
    // No se revela que el correo ya tiene cuenta: misma respuesta que el
    // registro nuevo (y sin correo, que quien lo tiene ya puede entrar o
    // recuperar la clave).
    return { ok: true, message: fmt(a.verificationSent, { email }) };
  }

  // Un registro anterior sin verificar se reemplaza: gana el último, y la
  // verificación exige la contraseña, así que quien no la conozca no puede
  // activar la cuenta de otra persona.
  if (existing) {
    await db.user.update({ where: { id: existing.id }, data: { name, username, passwordHash, locale } });
  } else {
    await db.user.create({ data: { name, username, email, passwordHash, locale } });
  }

  try {
    await sendVerificationEmail(email, await issueToken('verify', email), locale);
  } catch (error) {
    console.error('[auth] no se pudo enviar la verificación', error);
    return { error: a.verificationSendFailed };
  }
  return { ok: true, message: fmt(a.verificationSent, { email }) };
}

/** Activa la cuenta: token del correo + contraseña de la cuenta. */
export async function verifyEmailAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { t } = await getT();
  const token = field(formData, 'token').slice(0, 200);
  const password = String(formData.get('password') ?? '').slice(0, 1000);

  // Por IP antes de tocar la base y por cuenta en cuanto el token dice cuál es:
  // sin esto, con un link válido se puede adivinar la contraseña sin freno.
  const ipLimited = await limitedMessage('verifyEmail', null);
  if (ipLimited) return { error: ipLimited };

  const email = await peekToken('verify', token);
  if (!email) return { error: t.auth.actions.verifyLinkInvalid };
  const emailLimited = await limitedMessage('verifyEmail', email, { skipIp: true });
  if (emailLimited) return { error: emailLimited };

  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: t.auth.actions.passwordMismatchAccount };
  }

  await consumeToken('verify', token);
  await db.user.update({ where: { id: user.id }, data: { emailVerified: user.emailVerified ?? new Date() } });
  return { ok: true, email };
}

export async function resendVerificationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { t, locale } = await getT();
  const email = normalizeEmail(field(formData, 'email'));
  if (isValidEmail(email)) {
    // El límite no depende de si la cuenta existe: no revela nada.
    const limited = await limitedMessage('resendVerification', email);
    if (limited) return { error: limited };
    const user = await db.user.findUnique({ where: { email } });
    if (user && !user.emailVerified && user.passwordHash) {
      try {
        await sendVerificationEmail(email, await issueToken('verify', email), locale);
      } catch (error) {
        console.error('[auth] no se pudo reenviar la verificación', error);
      }
    }
  }
  return { ok: true, message: t.auth.actions.genericSent };
}

export async function forgotPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { t, locale } = await getT();
  const email = normalizeEmail(field(formData, 'email'));
  if (!isValidEmail(email)) return { error: t.auth.actions.invalidEmail };

  const limited = await limitedMessage('forgotPassword', email);
  if (limited) return { error: limited };

  const user = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (user) {
    try {
      await sendPasswordResetEmail(email, await issueToken('reset', email), locale);
    } catch (error) {
      console.error('[auth] no se pudo enviar el restablecimiento', error);
    }
  }
  return { ok: true, message: t.auth.actions.genericSent };
}

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { t } = await getT();
  const token = field(formData, 'token').slice(0, 200);
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');

  const ipLimited = await limitedMessage('resetPassword', null);
  if (ipLimited) return { error: ipLimited };

  const pwError = passwordProblem(password, t);
  if (pwError) return { error: pwError };
  if (password !== confirm) return { error: t.auth.actions.passwordsDontMatch };

  const email = await consumeToken('reset', token);
  if (!email) return { error: t.auth.actions.resetLinkInvalid };

  const user = await db.user.findUnique({ where: { email } });
  if (!user) return { error: t.auth.actions.resetLinkInvalid };

  // Quien controla el correo controla la cuenta: el reset también la
  // verifica y levanta cualquier bloqueo por intentos fallidos.
  await db.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(password),
      emailVerified: user.emailVerified ?? new Date(),
      failedLoginCount: 0,
      lockedUntil: null,
      // Si alguien más tenía la sesión abierta, la pierde.
      sessionVersion: { increment: 1 },
    },
  });
  return { ok: true, email };
}
