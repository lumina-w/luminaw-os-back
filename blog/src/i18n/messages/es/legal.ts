/**
 * Textos legales. Los párrafos y elementos de lista admiten `**negrita**`,
 * `[texto](destino)` (un destino que empieza por `/` es una ruta interna que se
 * localiza) y los marcadores `{brand}`, `{email}`, `{location}`, `{city}` y
 * `{whatsapp}`. Los ids de sección son iguales en todos los idiomas (anclas).
 */
export type LegalBlock = { p: string } | { ul: string[] };
export type LegalSection = { id: string; h: string; blocks: LegalBlock[] };
export type LegalDoc = {
  title: { before: string; em: string; after: string };
  metaTitle: string;
  metaDescription: string;
  intro: string;
  sections: LegalSection[];
};

const privacy: LegalDoc = {
  title: { before: 'Política de ', em: 'privacidad', after: '.' },
  metaTitle: 'Política de privacidad',
  metaDescription: 'Qué datos guarda el blog de Lúmina W, para qué los usa y cómo puedes ejercer tus derechos.',
  intro:
    'Esta política explica qué datos personales trata el blog de {brand} (blog.luminaw.co), para qué los usa y cómo puedes ejercer tus derechos. Se rige por la Ley 1581 de 2012 y sus decretos reglamentarios, de Colombia.',
  sections: [
    {
      id: 'responsable',
      h: 'Quién es el responsable',
      blocks: [
        {
          p: '{brand}, con sede en {location}. Puedes escribirnos a [{email}](mailto:{email}) o por [WhatsApp]({whatsapp}).',
        },
      ],
    },
    {
      id: 'datos',
      h: 'Qué datos tratamos y para qué',
      blocks: [
        {
          ul: [
            '**Tu cuenta:** nombre, usuario y correo. Con contraseña, guardamos solo un hash (bcrypt), nunca la contraseña. Opcionalmente, foto, rol, bio y enlaces. Los usamos para crear y mantener tu cuenta, dejarte iniciar sesión y mostrar tu perfil.',
            '**Si entras con Google, GitHub o LinkedIn:** recibimos tu nombre, tu correo (ya verificado por el proveedor) y tu foto. No publicamos nada en esos servicios.',
            '**Lo que publicas:** posts, comentarios, likes, guardados y a quién sigues. Los posts y comentarios publicados son públicos y se muestran con tu nombre y usuario. Los borradores y los guardados no.',
            '**Imágenes que subes:** portadas, fotos de perfil e imágenes dentro de tus posts.',
            '**Newsletter:** el correo que dejas en el formulario, para enviarte los posts nuevos. Puedes darte de baja desde el enlace de cada correo.',
            '**Correos del servicio:** verificación de la cuenta, restablecimiento de contraseña y avisos de respuestas, seguidores y guardados.',
            '**Datos técnicos:** tu dirección IP, que usamos de forma temporal para limitar la frecuencia de acciones (registro, inicio de sesión, comentarios) y frenar abusos.',
          ],
        },
      ],
    },
    {
      id: 'cookies',
      h: 'Cookies',
      blocks: [
        {
          p: 'Usamos las cookies necesarias para que funcione tu sesión y para proteger el inicio de sesión. No usamos cookies de publicidad. El blog puede medir visitas con Vercel Web Analytics, que no usa cookies ni te identifica.',
        },
        {
          p: 'Si aceptas las cookies de analítica, también usamos Google Analytics para entender qué se lee, de dónde llegan las visitas y cuántas pasan del blog a nuestros productos. Google Analytics solo se carga si lo aceptas: con "Solo esenciales" no se carga nada. Tu decisión se guarda en tu navegador y puedes cambiarla cuando quieras con el enlace "Cookies" del pie de página.',
        },
      ],
    },
    {
      id: 'proveedores',
      h: 'Con quién compartimos datos',
      blocks: [
        { p: 'No vendemos tus datos. Usamos proveedores que los tratan por nuestra cuenta para que el blog funcione:' },
        {
          ul: [
            '**Vercel:** hosting del sitio.',
            '**Supabase:** base de datos y almacenamiento de imágenes.',
            '**Brevo:** envío de correos y de la newsletter.',
            '**Google (Google Analytics):** medición de visitas y de clics hacia nuestros productos, solo si aceptas las cookies de analítica.',
            '**Anthropic:** traducción automática de los posts publicados. Recibe solo el texto del post, no tus datos de cuenta.',
            '**Google, GitHub y LinkedIn:** solo si eliges entrar con ellos.',
            '**Fontshare:** tipografías; su servidor recibe tu IP cuando se cargan.',
          ],
        },
        {
          p: 'Algunos de estos proveedores procesan datos fuera de Colombia. Al crear tu cuenta o suscribirte autorizas esa transferencia.',
        },
      ],
    },
    {
      id: 'derechos',
      h: 'Tus derechos',
      blocks: [
        { p: 'Como titular de los datos puedes, en cualquier momento:' },
        {
          ul: [
            'Conocer, actualizar y rectificar tus datos.',
            'Pedir prueba de la autorización que nos diste.',
            'Saber cómo usamos tus datos.',
            'Revocar la autorización y pedir que eliminemos tus datos.',
            'Presentar quejas ante la Superintendencia de Industria y Comercio (SIC) si crees que incumplimos la ley.',
          ],
        },
        {
          p: 'Edita tu perfil y tu contraseña desde [tu cuenta](/me). Para lo demás, escríbenos a [{email}](mailto:{email}) desde el correo de tu cuenta. Respondemos las consultas en máximo 10 días hábiles y los reclamos en máximo 15 días hábiles.',
        },
      ],
    },
    {
      id: 'conservacion',
      h: 'Cuánto tiempo los guardamos',
      blocks: [
        {
          p: 'Mientras tengas cuenta o estés suscrito. Si nos pides eliminarla, borramos tu cuenta y todo lo que hay en ella: posts, comentarios, likes, guardados e imágenes. Las copias de seguridad de nuestros proveedores pueden conservar esos datos por un tiempo limitado.',
        },
      ],
    },
    {
      id: 'seguridad',
      h: 'Seguridad',
      blocks: [
        {
          p: 'Guardamos las contraseñas con hash, limitamos los intentos de acceso, bloqueamos la cuenta tras varios intentos fallidos y cerramos tus sesiones abiertas cuando cambias o restableces la contraseña. Ningún sistema es infalible; si detectas un problema de seguridad, escríbenos.',
        },
      ],
    },
    {
      id: 'menores',
      h: 'Menores de edad',
      blocks: [
        {
          p: 'El blog no está dirigido a menores de edad. Si crees que un menor creó una cuenta, escríbenos y la eliminamos.',
        },
      ],
    },
    {
      id: 'cambios',
      h: 'Cambios',
      blocks: [
        {
          p: 'Si esta política cambia, publicaremos la nueva versión aquí con su fecha de actualización. Los términos de uso del blog están en [Términos y condiciones](/terms).',
        },
      ],
    },
  ],
};

const terms: LegalDoc = {
  title: { before: 'Términos y ', em: 'condiciones', after: '.' },
  metaTitle: 'Términos y condiciones',
  metaDescription: 'Reglas para usar el blog de Lúmina W: cuentas, publicación de posts, comentarios y moderación.',
  intro:
    'Estos términos regulan el uso del blog de {brand} (blog.luminaw.co). Al crear una cuenta o usar el blog aceptas estas reglas y la [Política de privacidad](/privacy).',
  sections: [
    {
      id: 'cuentas',
      h: 'Tu cuenta',
      blocks: [
        {
          ul: [
            'Da datos verdaderos y mantén tu correo al día.',
            'Cuida tu contraseña. Lo que se haga con tu cuenta lo hiciste tú, salvo que nos avises de un acceso ajeno.',
            'Puedes pedir que eliminemos tu cuenta cuando quieras, escribiendo a {email}.',
          ],
        },
      ],
    },
    {
      id: 'posts',
      h: 'Publicar posts',
      blocks: [
        {
          p: 'Cualquier cuenta puede escribir posts, pero ninguno se publica sin aprobación de la administración. Puede aprobarlo, devolverlo con una nota para que lo ajustes o no publicarlo. Si editas un post ya publicado, vuelve a revisión y sale del aire hasta que se apruebe de nuevo. Al publicarse, el post se traduce automáticamente al otro idioma del blog (español o inglés) y esa versión se publica con él.',
        },
      ],
    },
    {
      id: 'comentarios',
      h: 'Comentarios',
      blocks: [
        {
          p: 'Los comentarios pasan por una revisión automática: los que contienen ciertos términos o demasiados enlaces quedan retenidos hasta que la administración los aprueba o los rechaza. La administración puede eliminar cualquier comentario.',
        },
      ],
    },
    {
      id: 'contenido',
      h: 'Tu contenido',
      blocks: [
        {
          p: 'Lo que escribes sigue siendo tuyo. Al publicarlo nos das una licencia gratuita y no exclusiva para mostrarlo en el blog, en su feed RSS y en las vistas previas al compartirlo, mientras esté publicado. Declaras que eres el autor o tienes permiso para publicarlo y que no infringe derechos de nadie.',
        },
      ],
    },
    {
      id: 'reglas',
      h: 'Reglas de uso',
      blocks: [
        { p: 'No publiques ni hagas lo siguiente:' },
        {
          ul: [
            'Contenido ilegal, engañoso, discriminatorio, de acoso o sexualmente explícito.',
            'Spam, publicidad no autorizada o enlaces con fines engañosos.',
            'Datos privados de otras personas o suplantación de identidad.',
            'Instrucciones o material para atacar sistemas ajenos sin autorización. El contenido de seguridad con fines educativos y defensivos es bienvenido.',
            'Intentos de vulnerar el sitio, saltarte los límites de uso o extraer datos de forma abusiva.',
          ],
        },
      ],
    },
    {
      id: 'suspension',
      h: 'Suspensión y eliminación',
      blocks: [
        {
          p: 'Podemos retirar contenido, suspender o eliminar cuentas que incumplan estos términos. Una cuenta suspendida no puede iniciar sesión ni actuar en el blog. Eliminar una cuenta borra también su contenido.',
        },
      ],
    },
    {
      id: 'propiedad',
      h: 'Propiedad del sitio',
      blocks: [
        {
          p: 'La marca {brand}, el diseño y el código del sitio son de {brand}. Los posts y comentarios son de sus autores.',
        },
      ],
    },
    {
      id: 'garantias',
      h: 'Sin garantías',
      blocks: [
        {
          p: 'El blog se ofrece tal cual. Los contenidos técnicos son informativos y no reemplazan asesoría profesional. En lo que la ley permita, {brand} no responde por daños derivados del uso del blog ni de los enlaces a sitios de terceros.',
        },
      ],
    },
    {
      id: 'cambios',
      h: 'Cambios',
      blocks: [{ p: 'Si estos términos cambian, publicaremos la nueva versión aquí con su fecha de actualización.' }],
    },
    {
      id: 'ley',
      h: 'Ley aplicable',
      blocks: [
        {
          p: 'Estos términos se rigen por las leyes de la República de Colombia. Cualquier controversia se somete a los jueces competentes de {city}.',
        },
      ],
    },
    {
      id: 'contacto',
      h: 'Contacto',
      blocks: [{ p: '[{email}](mailto:{email}) · [WhatsApp]({whatsapp}) · {location}.' }],
    },
  ],
};

export const legal = {
  kicker: 'Legal',
  updatedLabel: 'Última actualización',
  updated: '1 de octubre de 2026',
  privacy,
  terms,
};
