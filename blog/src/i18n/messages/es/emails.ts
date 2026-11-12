export const emails = {
  layout: {
    blog: 'Blog',
    fallback: 'Si el botón no funciona, copia este link en tu navegador:',
  },
  verify: {
    subject: 'Verifica tu correo · Blog W',
    title: 'Confirma tu correo',
    body: 'Gracias por crear tu cuenta en el blog de Lúmina W. Confirma que este correo es tuyo para poder iniciar sesión. El link vence en 24 horas.',
    cta: 'Verificar correo',
  },
  reset: {
    subject: 'Restablece tu contraseña · Blog W',
    title: 'Restablece tu contraseña',
    body: 'Alguien pidió restablecer la contraseña de tu cuenta. Si fuiste tú, usa el botón. El link vence en 1 hora. Si no fuiste tú, ignora este correo: tu contraseña no cambia.',
    cta: 'Elegir nueva contraseña',
  },
  code: {
    subject: 'Tu código para crear contraseña · Blog W',
    title: 'Tu código de verificación',
    intro: 'Usa este código para crear la contraseña de tu cuenta. Vence en 10 minutos.',
    outro: 'Si no lo pediste tú, ignora este correo: tu cuenta sigue igual.',
  },
  reply: {
    subject: '{name} respondió en el blog',
    title: 'Tienes una respuesta nueva',
    body: '{name} comentó en “{post}”.',
    cta: 'Ver comentario',
  },
  follow: {
    subject: '{name} empezó a seguirte',
    title: 'Tienes un seguidor nuevo',
    body: '{name} empezó a seguirte en el blog.',
    cta: 'Ver perfil',
  },
  favorite: {
    subject: '{name} guardó tu post',
    title: 'Guardaron tu post',
    body: '{name} guardó “{post}”.',
    cta: 'Ver post',
  },
  newsletter: {
    testPrefix: '[Prueba]',
    cta: 'Leer el artículo',
    footer: 'Recibes este correo porque te suscribiste al blog de {brand}. {brand} · {location}.',
    unsubscribe: 'Cancelar suscripción',
    campaignName: 'Blog W · {title}',
  },
  api: {
    invalidEmail: 'Escribe un correo válido.',
    newsletterUnavailable: 'La newsletter todavía no está disponible.',
    subscribeFailed: 'No pudimos suscribirte. Intenta de nuevo.',
  },
};
