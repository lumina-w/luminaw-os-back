import { createHash, randomBytes, randomInt } from 'crypto';

import { db } from '@/lib/db';

export type TokenPurpose = 'verify' | 'reset' | 'setpw';

const TTL_MS: Record<TokenPurpose, number> = {
  verify: 24 * 60 * 60 * 1000,
  reset: 60 * 60 * 1000,
  setpw: 10 * 60 * 1000,
};

// Sin 0/O ni 1/I/L: el código se teclea a mano desde un correo.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 8;

export function randomToken(): string {
  return randomBytes(32).toString('base64url');
}

/** En la base solo vive el hash: una fuga de la tabla no sirve para usar los links. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function identifier(purpose: TokenPurpose, email: string) {
  return `${purpose}:${email}`;
}

/** Crea un token de un solo uso y borra los anteriores del mismo propósito. */
export async function issueToken(purpose: TokenPurpose, email: string): Promise<string> {
  const token = randomToken();
  const id = identifier(purpose, email);
  await db.$transaction([
    db.verificationToken.deleteMany({ where: { identifier: id } }),
    db.verificationToken.create({
      data: { identifier: id, token: hashToken(token), expires: new Date(Date.now() + TTL_MS[purpose]) },
    }),
  ]);
  return token;
}

/** Devuelve el email dueño del token si es válido y lo consume. */
export async function consumeToken(purpose: TokenPurpose, token: string): Promise<string | null> {
  if (!token) return null;
  const record = await db.verificationToken.findUnique({ where: { token: hashToken(token) } });
  if (!record || !record.identifier.startsWith(`${purpose}:`)) return null;

  await db.verificationToken.deleteMany({ where: { token: record.token } });
  if (record.expires < new Date()) return null;

  return record.identifier.slice(purpose.length + 1);
}

/** Valida sin consumir (para mostrar el formulario de nueva contraseña). */
export async function peekToken(purpose: TokenPurpose, token: string): Promise<string | null> {
  if (!token) return null;
  const record = await db.verificationToken.findUnique({ where: { token: hashToken(token) } });
  if (!record || !record.identifier.startsWith(`${purpose}:`) || record.expires < new Date()) return null;
  return record.identifier.slice(purpose.length + 1);
}

/** Código corto alfanumérico (8 caracteres) para teclear desde un correo. */
export function randomCode(): string {
  return Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
}

/** Ignora mayúsculas, espacios y guiones: "abcd-2345" y "ABCD2345" son el mismo código. */
export function normalizeCode(input: string): string {
  return input.replace(/[\s-]/g, '').toUpperCase();
}

/** El correo va dentro del hash: un mismo código en dos cuentas no comparte fila. */
function codeHash(email: string, code: string): string {
  return hashToken(`${email}:${normalizeCode(code)}`);
}

/** Crea un código de un solo uso para `email` y borra los anteriores del mismo propósito. */
export async function issueCode(purpose: TokenPurpose, email: string): Promise<string> {
  const code = randomCode();
  const id = identifier(purpose, email);
  await db.$transaction([
    db.verificationToken.deleteMany({ where: { identifier: id } }),
    db.verificationToken.create({
      data: { identifier: id, token: codeHash(email, code), expires: new Date(Date.now() + TTL_MS[purpose]) },
    }),
  ]);
  return code;
}

/** true si el código es el vigente de `email` para ese propósito; lo consume. */
export async function consumeCode(purpose: TokenPurpose, email: string, code: string): Promise<boolean> {
  if (normalizeCode(code).length !== CODE_LENGTH) return false;
  const record = await db.verificationToken.findUnique({
    where: { identifier_token: { identifier: identifier(purpose, email), token: codeHash(email, code) } },
  });
  if (!record) return false;
  await db.verificationToken.deleteMany({ where: { token: record.token } });
  return record.expires >= new Date();
}
