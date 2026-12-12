type Env = Record<string, string | undefined>;

export type Sender = { name: string; email: string };

/** Remitente de los correos del servicio: verificación, restablecer contraseña y avisos. */
export function defaultSender(env: Env = process.env): Sender {
  return {
    name: env.BREVO_SENDER_NAME?.trim() || 'Blog W · Lúmina W',
    email: env.BREVO_SENDER_EMAIL?.trim() || 'no-reply@luminaw.co',
  };
}

/**
 * Remitente de la newsletter (la prueba y la campaña). Cada dato cae al del
 * remitente general si no se define el suyo, así que sin variables propias la
 * newsletter sale igual que el resto.
 */
export function newsletterSender(env: Env = process.env): Sender {
  const base = defaultSender(env);
  return {
    name: env.BREVO_NEWSLETTER_SENDER_NAME?.trim() || base.name,
    email: env.BREVO_NEWSLETTER_SENDER_EMAIL?.trim() || base.email,
  };
}
