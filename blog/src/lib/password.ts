import bcrypt from 'bcryptjs';

const COST = 12;
export const PASSWORD_MIN = 10;
// bcrypt solo usa los primeros 72 bytes: más largo daría una falsa sensación
// de seguridad (dos contraseñas distintas con el mismo prefijo coincidirían).
const PASSWORD_MAX_BYTES = 72;

// Hash fijo para comparar cuando el email no existe, así el tiempo de
// respuesta no revela qué correos tienen cuenta.
const DUMMY_HASH = '$2b$12$qNS9FBH3nc6JpDSdAgoGk..o7DMR90YORgTiAlAgwiwmcQ2XraMpC';

export function passwordError(password: string): string | null {
  if (password.length < PASSWORD_MIN) return `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`;
  if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
    return 'La contraseña es demasiado larga (máximo 72 bytes).';
  }
  return null;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, COST);
}

export async function verifyPassword(password: string, hash: string | null | undefined): Promise<boolean> {
  const ok = await bcrypt.compare(password, hash ?? DUMMY_HASH);
  return Boolean(hash) && ok;
}
