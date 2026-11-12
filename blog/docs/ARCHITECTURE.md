# Arquitectura

> Última actualización: 2026-10-01

Cómo está armado el blog y dónde vive cada función. Los modelos de datos están
en [`DATABASE.md`](DATABASE.md), las rutas HTTP en [`API.md`](API.md) y las
reglas de seguridad en [`SECURITY.md`](SECURITY.md).

## Estructura de `src/app`

Las páginas viven en `src/app` con nombres en inglés: la ruta interna. El
middleware traduce lo que escribe el navegador a esa ruta interna (ver
[`I18N.md`](I18N.md)). El mapa de segmentos está en `src/i18n/paths.ts`.

| Ruta interna | URL en español | URL en inglés | Qué es |
|---|---|---|---|
| `/` | `/` | `/en` | Home: destacado, filtro por categoría y feed paginado |
| `/posts/[slug]` | `/articulos/<slug>` | `/en/posts/<slug>` | Artículo |
| `/category/[id]` | `/categoria/<id>` | `/en/category/<slug>` | Categoría |
| `/profile/[username]` | `/perfil/<usuario>` | `/en/profile/<usuario>` | Autora, por `username` |
| `/search` | `/buscar` | `/en/search` | Búsqueda (también ⌘K desde el nav) |
| `/products` | `/productos` | `/en/products` | TerraCore y OKroot |
| `/write`, `/write/[id]` | `/escribir`, `/escribir/<id>` | `/en/write` | Editor |
| `/me` | `/cuenta` | `/en/account` | Cuenta: mis posts, guardados, perfil, contraseña |
| `/notifications` | `/notificaciones` | `/en/notifications` | Notificaciones |
| `/admin`, `/admin/users` | `/admin`, `/admin/usuarios` | `/en/admin`, `/en/admin/users` | Panel de la admin |
| `/auth/*` | `/acceso/*` | `/en/auth/*` | `signin`, `register`, `verify`, `forgot`, `reset`, `invite/[token]` |
| `/privacy`, `/terms` | `/privacidad`, `/terminos` | `/en/privacy`, `/en/terms` | Legales |
| `/feed.xml`, `sitemap.ts`, `robots.ts` | igual | `/en/feed.xml` | Ver [`SEO.md`](SEO.md) |
| `/api/*` | igual | igual | API routes, sin prefijo de idioma |

Las categorías son `ia`, `producto`, `diseno`, `desarrollo` y `seguridad`
(`src/lib/categories.ts`). En español la URL usa el id y en inglés el slug
(`ai`, `product`, `design`, `development`, `security`).

## Capas

- **Páginas: server components.** Consultan Prisma directo con
  `src/lib/db.ts` (cliente) y `src/lib/posts.ts` (consultas de posts).
- **Componentes interactivos: client components.** `Nav`, `PostCard`,
  `PostRow`, `Comments`, `PostEditor` y los formularios. El mapa completo está
  en [`DESIGN.md`](../DESIGN.md#componentes).
- **Layout dinámico.** El nav, el footer y el `ViewerProvider` salen de la base
  en cada request (`export const dynamic = 'force-dynamic'` en `layout.tsx`).
  El `ViewerProvider` entrega al cliente qué posts guardó o dio like la persona.
- **Mutaciones:** API routes en `src/app/api/*/route.ts` para likes, guardados,
  comentarios, posts, follow, subida y newsletter. Registro, verificación,
  perfil y panel de la admin usan server actions (`src/app/**/actions.ts`).
- **Alias `@/`** apunta a `src/`.
- **Nav:** "Lúmina W" lleva a `SITE.mainSite` (luminaw.co) y "Blog" al inicio del
  blog, porque son productos distintos (`src/lib/site.ts`).

## Autenticación

Configurada en `src/lib/auth.ts` con NextAuth v4, `PrismaAdapter` y sesión JWT.
Se sobrescriben `createUser`, `getUserByEmail` y `linkAccount` porque el `User`
exige `username` y usa `avatar` en vez de `image`.

Cuatro formas de entrar, todas sobre la misma cuenta si el correo coincide:

- **Correo y contraseña** (`/auth/register`, `/auth/signin`). Contraseña mínima
  de 10 caracteres y máxima de 72 bytes, hash bcrypt. El registro crea la cuenta
  sin verificar y envía un link por Brevo (vale 24 horas). La cuenta se activa en
  `/auth/verify` con el link más la contraseña: quien abra el link sin conocerla
  no activa una cuenta ajena. "Olvidé mi contraseña" (`/auth/forgot`) manda un
  link que vale 1 hora.
- **Google, GitHub y LinkedIn.** Solo se registran los proveedores con sus
  variables. Si ya existe una cuenta con ese correo, se vincula
  (`allowDangerousEmailAccountLinking`). Si esa cuenta nunca verificó su
  correo, se verifica y se descarta su contraseña, para que nadie pre-registre el
  correo de otra persona. LinkedIn usa OpenID Connect porque el provider por
  defecto de NextAuth v4 llama a una API que LinkedIn ya no habilita para apps
  nuevas. Al entrar con GitHub, su URL se copia a los links del perfil si estaba
  vacía; LinkedIn no la entrega.
- **Invitación.** La admin genera el link en `/admin` (vale 7 días); el link se
  muestra una vez. `/auth/invite/[token]` precarga el correo y lo da por
  verificado. No da permisos extra: los posts pasan por aprobación.

**Bloqueo.** Tras 5 intentos fallidos de contraseña la cuenta se bloquea 15
minutos. Además hay un límite por IP (ver [`SECURITY.md`](SECURITY.md)).

**Sesión y `sv`.** El JWT guarda `sv`, la `User.sessionVersion` al iniciar
sesión. Cambiar o restablecer la contraseña sube ese número y cierra todas las
sesiones abiertas. Crear una contraseña por primera vez (cuentas OAuth) no las
cierra: exige un código de 8 caracteres que llega al correo (`setpw`, vale 10
minutos).

**Cuentas suspendidas.** La admin las suspende desde `/admin/users`. No pueden
entrar (ni con contraseña ni con OAuth), sus sesiones abiertas dejan de valer y
la API las trata como sin sesión. Su contenido sigue publicado.

**Permisos.** Se leen de la base con `getCurrentUser()` (`src/lib/session.ts`),
nunca del JWT. Es admin la cuenta cuyo correo es `ADMIN_EMAIL`.

Callbacks OAuth y cómo obtener las credenciales: [`ENVIRONMENT.md`](ENVIRONMENT.md#autenticación).

## Publicación y aprobación

- Cualquier cuenta escribe en `/write`: Markdown (GFM) con tablas, código,
  imágenes y video embebido. Los encabezados `##` y `###` arman la tabla de
  contenidos (`extractToc`).
- "Enviar a revisión" deja el post en `pending` y notifica a la admin dentro del
  blog (campana del nav). La admin aprueba o devuelve con una nota desde `/admin`
  y el autor recibe una notificación. No hay correos en este flujo.
- Editar un post publicado lo devuelve a `pending`. La admin publica directo y
  elige el destacado del home.
- Estados: `draft`, `pending`, `published`, `rejected`. Solo se listan los
  `published`, por `publishedAt` descendente.
- El slug sale del título (`slugify`, normaliza acentos), es único por idioma y
  se congela al publicarse. El tiempo de lectura se calcula al vuelo
  (`calculateReadTime`, mínimo 3 minutos).
- Al publicarse, el post se traduce solo al otro idioma ([`I18N.md`](I18N.md)).
- La lógica está en `src/lib/post-write.ts`; la validación pura, en
  `src/lib/post-input.ts`.
- Un post también puede vivir como archivo en `content/posts`
  ([`CONTENT.md`](CONTENT.md)).

## Imágenes y Storage

`POST /api/upload` sube a Supabase Storage con la service role key, que solo se
usa en el servidor (`src/lib/storage.ts`). Los archivos quedan en
`<idUsuario>/<cover|avatar|inline>/<uuid>.<ext>`. Al eliminar una cuenta se
borran todos.

- Tipos, tamaños máximos, dimensiones y respuestas: [`API.md`](API.md#imágenes).
  El tipo se verifica por los bytes (`src/lib/image-type.ts`) y la optimización
  vive en `src/lib/image-optimization.ts`.
- `ImageUpload` es el botón que usan el editor y `/me`.
- Para mostrar imágenes remotas, `next.config.ts` permite el host de
  `SUPABASE_URL` y los avatares de GitHub y Google. Las imágenes locales de
  portadas y el logo pasan por `next/image`.

El bucket debe existir y ser público (ver [`ENVIRONMENT.md`](ENVIRONMENT.md)).
Una portada pesada es también la imagen de vista previa al compartir; el peso
recomendado está en [`CONTENT.md`](CONTENT.md#banners-la-imagen-principal-del-post).

## Usuarios y panel de la admin

`/admin` reúne la cola de posts y comentarios, el destacado, las invitaciones,
la newsletter y la retraducción de posts. `/admin/users` lista las cuentas con
búsqueda por nombre, usuario o correo (20 por página) y permite:

- **Suspender**, con un motivo opcional que solo ve la admin, y **reactivar**.
- **Eliminar** la cuenta y todo lo suyo (posts, comentarios, likes, guardados,
  seguidores, notificaciones e imágenes). Exige escribir el usuario y no se puede
  deshacer.

La cuenta de `ADMIN_EMAIL` no se puede suspender ni eliminar desde ahí. Las
acciones están en `src/app/admin/actions.ts` ([`API.md`](API.md#server-actions)).

## Newsletter

Cualquiera se suscribe con el formulario del sitio (`POST /api/newsletter`).
Hay una lista de Brevo por idioma: la suscripción va a la lista del idioma de la
página, y la campaña de un post va a la lista del idioma del post.

La admin envía desde `/admin#newsletter`:

1. Elige un post publicado y, si quiere, escribe una nota de apertura.
2. **Enviarme una prueba** manda el correo solo a su cuenta.
3. **Enviar a la lista** pide confirmación, crea la campaña en Brevo (asunto =
   título, con portada, resumen y botón de lectura) y la envía en el momento. El
   post queda marcado con la fecha y el id de la campaña; para reenviarlo hay que
   marcar "Enviar de nuevo".

El HTML sale de `buildNewsletterHtml` (`src/lib/newsletter.ts`). La newsletter
puede tener su propio remitente, resuelto en `src/lib/senders.ts`
([`ENVIRONMENT.md`](ENVIRONMENT.md)). Los correos del servicio (verificación,
restablecer contraseña y avisos) salen de `src/lib/brevo.ts`. Sin
`BREVO_API_KEY`, en desarrollo el link aparece en la consola del servidor
(`[brevo:dev]`); en producción el registro falla a propósito.

## Comentarios y moderación

- Requieren cuenta. Máximo 2000 caracteres, Markdown ligero
  (`CommentMarkdown`), sin HTML.
- `moderateComment` (`src/lib/moderation.ts`) retiene (`pending`) un comentario
  con un término bloqueado (palabra completa) o con más enlaces de los
  permitidos. Un comentario retenido solo lo ven su autora, con la etiqueta "En
  revisión", y la admin. Los de la admin no se retienen.
- La admin los aprueba o rechaza en `/admin#comentarios`. Retener, aprobar y
  rechazar notifican dentro del blog; al aprobar sale también el aviso de
  respuesta (notificación y correo) que se había pospuesto. Los avisos de un
  comentario publicado salen de `src/lib/comments.ts`.
- No se responde a un comentario retenido. Rechazar conserva el registro pero no
  lo muestra.
- Likes, guardados y comentarios viven en el post original y se comparten entre
  idiomas.

## Paginación

El home y las categorías muestran 12 posts por página, con links Anterior y
Siguiente (`?page=N`, sin JavaScript; `src/lib/pagination.ts` y el componente
`Pagination`). El filtro por categoría del home es `?category=` y el orden de una
categoría es `?sort=popular|long-read` (`recent` por defecto); la paginación
conserva ambos. El destacado encabeza solo la primera página. Una página fuera
de rango responde 404. `GET /api/posts?page=N` usa la misma paginación.

## Analítica y cookies

- **Vercel Web Analytics** (`NEXT_PUBLIC_VERCEL_ANALYTICS=true`): visitas
  básicas, sin cookies ni consentimiento.
- **Google Analytics 4** (`NEXT_PUBLIC_GA_MEASUREMENT_ID`): solo después de que
  la persona acepta el aviso de cookies. `CookieConsent` guarda la decisión en
  `localStorage` (clave `blog_cookies`); el enlace "Cookies" del footer la
  reabre. `src/lib/analytics.ts` carga `gtag.js` y `CookieConsent` manda un
  `page_view` por ruta con el parámetro `content_language`. Sin el id no hay GA4
  ni aviso.
- **Eventos:** `product_cta_click` (botones de `/productos`),
  `product_link_click` (footer), `newsletter_signup` y `language_switch`.
- **Atribución hacia los productos:** los enlaces a luminaw.co, TerraCore y
  OKroot llevan `utm_source=blog`, `utm_medium=referral`, `utm_campaign`
  (`blog_products`, `blog_footer`, `blog_nav`) y `utm_content` (el producto).
- **Entre dominios:** `linker.domains` cubre luminaw.co, terracoreapp.co y
  okroot.co (`CROSS_DOMAINS` en `src/lib/analytics.ts`). Esos sitios deben
  aceptar el parámetro `_gl`, con la misma propiedad, para unir la sesión.
  blog.luminaw.co y luminaw.co ya comparten la cookie `_ga` por ser el mismo
  dominio.
- Para agregar otro script de terceros, ver [`SECURITY.md`](SECURITY.md#agregar-un-script-de-terceros).

## Legal

`/privacy` y `/terms` (política de privacidad bajo la Ley 1581 de 2012 de
Colombia, y términos). Se enlazan desde el footer, el registro y los botones de
OAuth. El texto vive en `src/i18n/messages/{es,en}/legal.ts` y lo muestran
`src/app/privacy/page.tsx` y `src/app/terms/page.tsx` con `LegalPage`. La fecha
`updated` hay que cambiarla en los dos idiomas cuando el texto cambie.

## Tema y estilos

El diseño viene del handoff de Claude Design y se porta al pixel
([`DESIGN.md`](../DESIGN.md)). `src/styles/globals.css` trae los tokens y las
clases del prototipo (`.nav`, `.post-card`, `.prose`...). Las pantallas que el
diseño no cubre usan las mismas primitivas, al final del archivo. Tailwind CSS 4
se importa sin preflight a propósito; `tailwind.config.ts` solo declara
`content`. Las tipografías (Cabinet Grotesk y Switzer) se cargan desde Fontshare
en el `<head>` de `layout.tsx`.
