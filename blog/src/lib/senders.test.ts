import { describe, expect, it } from 'vitest';

import { defaultSender, newsletterSender } from '@/lib/senders';

describe('defaultSender', () => {
  it('usa los valores por defecto sin variables', () => {
    expect(defaultSender({})).toEqual({ name: 'Blog W · Lúmina W', email: 'no-reply@luminaw.co' });
  });

  it('respeta las variables y descarta las vacías', () => {
    expect(defaultSender({ BREVO_SENDER_NAME: 'Lúmina', BREVO_SENDER_EMAIL: 'hola@luminaw.co' })).toEqual({
      name: 'Lúmina',
      email: 'hola@luminaw.co',
    });
    expect(defaultSender({ BREVO_SENDER_EMAIL: '  ', BREVO_SENDER_NAME: '' }).email).toBe('no-reply@luminaw.co');
  });
});

describe('newsletterSender', () => {
  it('sin variables propias sale con el remitente general', () => {
    const env = { BREVO_SENDER_NAME: 'Blog W', BREVO_SENDER_EMAIL: 'no-reply@luminaw.co' };
    expect(newsletterSender(env)).toEqual(defaultSender(env));
    expect(newsletterSender({})).toEqual(defaultSender({}));
  });

  it('usa el correo y el nombre propios de la newsletter', () => {
    const env = {
      BREVO_SENDER_EMAIL: 'no-reply@luminaw.co',
      BREVO_NEWSLETTER_SENDER_EMAIL: 'newsletter@luminaw.co',
      BREVO_NEWSLETTER_SENDER_NAME: 'Blog W Newsletter',
    };
    expect(newsletterSender(env)).toEqual({ name: 'Blog W Newsletter', email: 'newsletter@luminaw.co' });
    expect(defaultSender(env).email).toBe('no-reply@luminaw.co');
  });

  it('cada dato cae al general por separado', () => {
    expect(
      newsletterSender({ BREVO_SENDER_NAME: 'General', BREVO_NEWSLETTER_SENDER_EMAIL: 'news@luminaw.co' }),
    ).toEqual({
      name: 'General',
      email: 'news@luminaw.co',
    });
    expect(newsletterSender({ BREVO_NEWSLETTER_SENDER_EMAIL: '   ' }).email).toBe('no-reply@luminaw.co');
  });
});
