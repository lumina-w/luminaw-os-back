# API de Blog W

> Última actualización: 2026-12-04

Referencia de las rutas de `src/app/api/*/route.ts` y de las server actions.
Si agregas o cambias una ruta, actualiza este archivo (lo pide `CLAUDE.md`).

## Convenciones

- **Base:** `https://blog.luminaw.co` (en local, `http://localhost:3000`).
- **Formato:** JSON en el cuerpo y en la respuesta, salvo `POST /api/upload`
  (multipart) y `GET /feed.xml` (XML).
- **Idioma:** las rutas `/api/*` no llevan prefijo de idioma ni se traducen. Los
  mensajes de error salen en el idioma de la persona: el de la cookie `lang` o,
  sin ella, el de `Accept-Language` (español por defecto). Las páginas, en
  cambio, van en `/...` (español, rutas en español) y `/en/...` (inglés); ver
  [I18N](I18N.md).
- **Sesión:** cookie de NextAuth (JWT). Las rutas marcadas *sesión* responden
  `401 {"error":"Inicia sesión para continuar."}` (en inglés, `"Sign in to continue."`) sin ella. Una cuenta suspendida
  o con una sesión revocada cuenta como sin sesión.
- **Origen:** todo `POST`, `PATCH` y `DELETE` de `/api`, salvo `/api/auth/*`,
  rechaza las peticiones que vienen de otro sitio con `403 {"error":"Solicitud
  bloqueada: el origen no está permitido."}` (en inglés, la misma frase
  traducida). Ver [SECURITY](SECURITY.md#verificación-de-origen).
- **Caché:** las respuestas de `/api/*` llevan `Cache-Control: private, no-store`
  y una CSP cerrada.
- **Errores:** `{"error": "<mensaje en el idioma de la persona>"}` con el código HTTP que
  corresponda (400 datos no válidos, 401 sin sesión, 403 sin permiso u origen no
  permitido, 404 no
  existe, 413 archivo muy pesado, 415 tipo no permitido, 429 límite de
  frecuencia, 502/503 servicio externo).
- **Límite de frecuencia:** al pasarse responde `429` con la cabecera
  `Retry-After` (segundos) y `{"error":"Demasiados intentos. Vuelve a intentarlo
  en N minutos."}` (o `"Too many attempts. Try again in N minutes."`). La tabla completa está en [SECURITY](SECURITY.md#límites-de-frecuencia).
- **Permisos** se leen de la base en cada request (`getCurrentUser()`), no del
  token. La admin es la cuenta con el correo de `ADMIN_EMAIL`.

## OpenAPI reference (developers only)

The machine-readable reference of every route handler is an OpenAPI 3.1
document maintained in `src/lib/openapi/document.ts`. Any route change updates
it in the same PR: `src/lib/openapi/document.test.ts` fails when a
`src/app/api/**/route.ts` exports a method that the document lacks, or when the
document lists a path or method no handler serves.

| Route | What |
|---|---|
| `GET /api/docs` | Swagger UI, self-hosted from `swagger-ui-dist` (no CDN). "Try it out" only runs GET requests |
| `GET /api/openapi.json` | The OpenAPI 3.1 document |
| `GET /api/docs/assets/{file}` | The Swagger UI files the page loads (`swagger-ui.css`, `swagger-ui-bundle.js`, `init.js`) |

All three are for the admin only (the account with `ADMIN_EMAIL`, checked with
`getCurrentUser()` inside each handler) and answer `404` to everyone else,
signed in or not, so they do not reveal that they exist. They are served on the
app domain in every environment.

## Posts

### `GET /api/posts`

Posts publicados en el idioma de la persona (cookie `lang` o `Accept-Language`),
del más reciente al más antiguo, 12 por página. Público.

| Query | Descripción |
|---|---|
| `page` | Número de página (entero >= 1; un valor no válido cae a 1, uno mayor que la última devuelve la última) |

**200** `PostSummary[]`: `id`, `slug`, `title`, `excerpt`, `category`,
`categoryName` (en el idioma del post), `tags`, `cover`, `date` (ISO), `readMinutes`, `likes`,
`comments` (solo publicados), `featured` y `author` (`id`, `username`, `name`,
`avatar`, `headline`, `initials`). `id` es el id del post original: las dos
versiones de un post (español e inglés) comparten likes, guardados y
comentarios. Cabecera `X-Total-Count`: total de posts publicados en ese idioma.

### `POST /api/posts`

*Sesión.* Crea un post. Límite: 20 por hora por cuenta (compartido con `PATCH`).

```json
{
  "action": "draft | submit | publish",
  "title": "3 a 160 caracteres",
  "description": "10 a 300 caracteres",
  "body": "Markdown, hasta 100 000 caracteres",
  "lang": "es | en (opcional, por defecto el idioma de la persona)",
  "category": "ia | producto | diseno | desarrollo | seguridad",
  "tags": ["hasta 8", "30 caracteres cada uno"],
  "cover": "https://... o /ruta (opcional)",
  "coverTranslated": "https://... o /ruta: banner de la versión en el otro idioma",
  "coverHasText": "true si la portada lleva texto: al usar submit o publish exige cover y coverTranslated"
}
```

- `draft` guarda sin enviar. `submit` lo envía a revisión (`pending`) y notifica
  a la admin. `publish` solo lo puede usar la admin; para el resto es `400`.
- **201** `{ "id", "slug", "status" }`. El slug sale del título, es único por
  idioma y se congela al publicarse.
- Al publicarse, el post se traduce solo al otro idioma y esa versión se publica
  con él (ver [I18N](I18N.md#posts)).

### `PATCH /api/posts/{id}`

*Sesión, solo el autor.* Mismo cuerpo que `POST`. Editar un post publicado lo
devuelve a revisión (la admin puede seguir publicando directo). **200**
`{ "id", "slug", "status", "lang" }`. `403` si no es el autor, `404` si no
existe. Un id de traducción se resuelve a su original; una vez publicado, el
`lang` no cambia.

### `DELETE /api/posts/{id}`

*Sesión, autor o admin.* Borra el post con sus comentarios, likes y guardados,
y su traducción. Límite `remove`: 60 por hora por cuenta (compartido con los
demás `DELETE`). **200** `{ "ok": true }`.

## Comentarios

### `POST /api/comments`

*Sesión.* Límite: 10 por hora por cuenta.

`postId` puede ser el id de cualquiera de las dos versiones del post: el
comentario vive en el original y se ve en las dos.

```json
{ "postId": "…", "parentId": "… (opcional, para responder)", "body": "hasta 2000 caracteres, Markdown ligero" }
```

- Solo se comenta un post publicado y solo se responde a un comentario
  publicado del mismo post.
- La moderación automática retiene el comentario si tiene un término bloqueado
  (palabra completa) o más de 2 enlaces (`MODERATION_BLOCKED_TERMS`,
  `MODERATION_MAX_LINKS`). Los de la admin nunca se retienen.
- **201** comentario publicado, **202** retenido (`pending: true`). Cuerpo:
  `id`, `body`, `createdAt`, `parentId`, `pending`, `author`, `replies: []`.

### `DELETE /api/comments/{id}`

*Sesión, autor o admin.* Borra el comentario y sus respuestas. Límite `remove`:
60 por hora por cuenta. **200** `{ "ok": true }`.

## Reacciones y seguimiento

Todas *sesión*. Son idempotentes: repetir un `POST` responde `200 {"ok":true}`
sin duplicar, y un `DELETE` de algo que no existe también. Todos los `DELETE`
comparten el límite `remove`: 60 por hora por cuenta (`429` al pasarse).

| Ruta | Cuerpo | Límite | Respuesta |
|---|---|---|---|
| `POST /api/likes` | `{ "postId" }` | 60 por hora | 201 al crear, 200 si ya existía; 404 si el post no está publicado |
| `DELETE /api/likes` | `{ "postId" }` | 60 por hora (`remove`) | 200 |
| `POST /api/favorites` | `{ "postId" }` | 30 por hora | ídem. Es el "Guardar". Notifica a la autora dentro del blog y por correo |
| `DELETE /api/favorites` | `{ "postId" }` | 60 por hora (`remove`) | 200 |
| `POST /api/follow/{userId}` | sin cuerpo | 30 por hora | 201/200; 400 si es la propia cuenta; 404 si no existe |
| `DELETE /api/follow/{userId}` | sin cuerpo | 60 por hora (`remove`) | 200 |

## Búsqueda

### `GET /api/search`

Público. 120 por minuto por IP.

| Query | Descripción |
|---|---|
| `q` | Texto (máx. 100 caracteres) contra título, descripción, contenido, tags y autor. Vacío devuelve los 6 más recientes |
| `limit` | Máximo de resultados (por defecto 8, tope 20) |

**200** `[{ "slug", "title", "categoryName" }]`.

## Newsletter

### `POST /api/newsletter`

Pública (no pide sesión). 5 por hora por IP. Cuerpo `{ "email" }`. Agrega el
contacto a la lista de Brevo del idioma de la persona: `BREVO_NEWSLETTER_LIST_ID`
(español) o `BREVO_NEWSLETTER_LIST_ID_EN` (inglés). **200** `{ "ok": true }`;
**400** correo no válido; **503** si la lista de ese idioma no está
configurada; **502** si Brevo falla.

El envío de posts a la lista lo hace la admin desde `/admin#newsletter` (server
action, ver abajo): cada post va a la lista de su propio idioma.

## Idioma

### `GET /api/locale`

Público. Lo usa el middleware, no la UI: lleva a un post a su versión en otro
idioma, porque el slug cambia con el idioma y el middleware no toca la base.

| Query | Descripción |
|---|---|
| `to` | Idioma destino (`es` o `en`) |
| `from` | Idioma del slug actual (`es` o `en`) |
| `slug` | Slug del post en el idioma `from` (letras, números y guiones, hasta 120) |

**307** a la versión publicada en `to` o, si no existe, al post actual, y guarda
`to` en la cookie `lang` en los dos casos. **400** `{"error":"Invalid parameters"}`
si falta un parámetro o no es válido.

## Imágenes

### `POST /api/upload`

*Sesión.* `multipart/form-data`. Límite: 30 por hora por cuenta.

| Campo | Descripción |
|---|---|
| `kind` | `cover` (portada), `inline` (imagen dentro de un post) o `avatar` (foto de perfil) |
| `file` | La imagen |

- Solo JPG, PNG, WebP y GIF; el tipo se comprueba por los primeros bytes.
- Máximo 4 MB (`cover`, `inline`) o 2 MB (`avatar`).
- JPG, PNG y WebP se corrigen por orientación, se limitan a 1920 px (`cover`),
  1600 px (`inline`) o 512 px (`avatar`) y se guardan como WebP. Los GIF se
  conservan para mantener su animación.
- **201** `{ "url": "https://<proyecto>.supabase.co/storage/v1/object/public/<bucket>/<idUsuario>/<kind>/<uuid>.<ext>", "contentType" }`.
- **400** falta el archivo o `kind` no válido; **413** muy pesada; **415** no es
  una imagen permitida; **503** Storage sin configurar; **502** Storage falló.

La URL devuelta se pone en el campo `cover` de un post, en el `avatar` del perfil
o en el Markdown del cuerpo (`![texto](url)`).

## Autenticación

### `/api/auth/[...nextauth]`

NextAuth v4: `GET/POST /api/auth/session`, `/csrf`, `/providers`, `/signin/*`,
`/callback/{credentials,google,github,linkedin}`, `/signout`. Los proveedores
OAuth solo aparecen si tienen sus variables. Un inicio de sesión rechazado
devuelve el código de error en `?error=` de `/auth/signin`:

| Código | Significa |
|---|---|
| `CredentialsSignin` | Correo o contraseña incorrectos |
| `LOCKED` | 5 fallos seguidos: bloqueada 15 minutos |
| `RATE_LIMITED` | Más de 30 intentos en 15 minutos desde la misma IP |
| `EMAIL_NOT_VERIFIED` | Falta verificar el correo (solo se dice con la contraseña correcta) |
| `SUSPENDED` | Cuenta suspendida (solo con la contraseña correcta, o al entrar por OAuth) |
| `AccessDenied` | El proveedor OAuth no tiene el correo verificado |

## Server actions

No son rutas HTTP públicas: las invoca la UI (`src/app/**/actions.ts`). Se
listan por qué hacen y quién puede.

| Acción | Quién | Qué hace |
|---|---|---|
| `registerAction` | Público | Crea la cuenta (sin verificar, con correo por Brevo; con invitación, ya verificada) |
| `verifyEmailAction` | Público | Activa la cuenta con el token del correo más la contraseña |
| `resendVerificationAction`, `forgotPasswordAction` | Público | Reenvían la verificación / mandan el link de restablecimiento; siempre responden lo mismo |
| `resetPasswordAction` | Token del correo | Cambia la contraseña y **cierra todas las sesiones abiertas** |
| `updateProfileAction` | Sesión | Nombre, usuario, rol, bio, foto y links. La foto solo puede ser una imagen que la cuenta subió por `/api/upload` (`kind=avatar`), la que ya tenía o ninguna; cualquier otra URL se rechaza |
| `sendPasswordCodeAction` | Sesión | Solo cuentas sin contraseña (OAuth): manda al correo de la cuenta un código de 8 caracteres alfanuméricos, válido 10 minutos. 3 por hora |
| `changePasswordAction` | Sesión | Con contraseña: pide la actual, cambia y cierra todas las sesiones, incluida esta. Sin contraseña: pide el código del correo y crea la primera contraseña, sin cerrar sesiones |
| `approvePost`, `rejectPost`, `toggleFeatured` | Admin | Aprobar, devolver con nota y destacar posts |
| `retranslatePostAction` | Admin | Traduce de nuevo un post original publicado (crea o actualiza su versión en el otro idioma) y espera el resultado. Necesita `ANTHROPIC_API_KEY`. 10 por hora |
| `approveComment`, `rejectComment` | Admin | Resolver comentarios retenidos |
| `createInvitationAction`, `revokeInvitation` | Admin | Invitaciones de 7 días (el link se muestra una vez) |
| `suspendUser`, `reactivateUser` | Admin | Suspender (con motivo interno) o reactivar una cuenta; nunca la de `ADMIN_EMAIL` |
| `deleteUser` | Admin | Elimina la cuenta, su contenido y sus archivos de Storage; exige escribir el usuario |
| `sendNewsletterAction` | Admin | `intent=test`: prueba al correo de la admin. `intent=send`: campaña de Brevo a la lista; un post ya enviado pide `resend=on`. Ambos salen con el remitente de la newsletter (`BREVO_NEWSLETTER_SENDER_*`, o el general). 5 por hora |

## Rutas de contenido

Cómo se arman el sitemap, el robots, el `llms.txt` y los feeds:
[SEO](SEO.md).

| Ruta | Descripción |
|---|---|
| `GET /feed.xml`, `GET /en/feed.xml` | RSS con los 30 posts más recientes en ese idioma |
| `GET /sitemap.xml` | Home, categorías, páginas legales, productos, posts y autores, una entrada por idioma con sus `hreflang` |
| `GET /robots.txt` | Bloquea `/api/` y las rutas privadas, en español y en inglés, con reglas explícitas para crawlers de IA |
| `GET /llms.txt` | Guía estática para modelos de lenguaje (`public/llms.txt`) |
| `GET /productos`, `GET /en/products` | TerraCore y OKroot a nivel de producto |
| `GET /?page=N&category=SLUG` | Home paginado y filtrado; 404 si `page` no existe |
| `GET /categoria/{id}`, `GET /en/category/{slug}` (`?page=N&sort=recent\|popular\|long-read`) | Categoría paginada y ordenada; 404 si `page` no existe |
| `GET /articulos/{slug}`, `GET /en/posts/{slug}` | Un post; cada idioma tiene su slug. 404 si no está publicado (la autora y la admin ven su borrador) |
| `GET /perfil/{username}`, `GET /en/profile/{username}` | Perfil de una autora, con sus posts en ese idioma |
