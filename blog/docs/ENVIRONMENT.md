# Variables de entorno

> Última actualización: 2026-12-07

Todas las variables que lee el código. En local van en `.env.local` (copia de
`.env.local.example`, no se versiona); en producción, en las variables de entorno
de Vercel ([`DEPLOY.md`](DEPLOY.md)). Nunca pongas valores reales en el repo.

Las variables `NEXT_PUBLIC_*` terminan en el navegador: solo las que son
públicas. Los secretos de servidor nunca llevan ese prefijo.

## Base de datos

| Variable | Obligatoria | Para qué y de dónde sale | Si falta |
|---|---|---|---|
| `DATABASE_URL` | Sí | Conexión pooled (pgbouncer, puerto 6543), con `?pgbouncer=true`. La usa la app. Supabase: Dashboard, Settings, Database, Connection Pooling | El sitio responde 500: todas las páginas consultan la base |
| `DIRECT_URL` | Sí para migrar | Conexión directa (puerto 5432). La usan `prisma migrate` y el importador. Supabase: Dashboard, Settings, Database, Connection String (URI, sin pooler) | `prisma migrate deploy` falla y con él el deploy de producción |

Detalle de las dos conexiones: [`DATABASE.md`](DATABASE.md).

## Autenticación

| Variable | Obligatoria | Para qué y de dónde sale | Si falta |
|---|---|---|---|
| `NEXTAUTH_SECRET` | Sí | Firma el JWT de sesión. Genera uno con `openssl rand -base64 32` | NextAuth no puede firmar sesiones y no se puede iniciar sesión |
| `NEXTAUTH_URL` | Sí en producción | URL pública del sitio. Arma los links de los correos y es la base de las URLs absolutas (`SITE_URL`: canonical, sitemap, robots, feeds). En local, `http://localhost:3000` | Las URLs absolutas y los links de los correos caen a `https://blog.luminaw.co` |
| `ADMIN_EMAIL` | Sí | Correo de la admin: aprueba posts y comentarios, genera invitaciones y es la autora de los posts importados. Regístrate con ese correo exacto para tener acceso | Nadie es admin y el importador no importa nada (lo avisa en el log) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | No | OAuth de Google. Google Cloud Console, Credentials, OAuth 2.0 Client IDs | El botón de Google no aparece |
| `GITHUB_ID`, `GITHUB_SECRET` | No | OAuth de GitHub. GitHub, Settings, Developer settings, OAuth Apps | El botón de GitHub no aparece |
| `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | No | OAuth de LinkedIn (ver abajo) | El botón de LinkedIn no aparece |

Un proveedor solo se activa si tiene sus dos variables. Los callbacks que debes
registrar en cada proveedor son `{NEXTAUTH_URL}/api/auth/callback/google`,
`/github` y `/linkedin`.

### LinkedIn

1. En [LinkedIn Developers](https://www.linkedin.com/developers/apps) crea una app
   ("Create app"). Pide una página de LinkedIn de empresa: usa la de Lúmina W.
2. En la pestaña **Products**, agrega **Sign In with LinkedIn using OpenID
   Connect**. Se aprueba al instante y habilita los scopes `openid`, `profile` y
   `email`.
3. En la pestaña **Auth**, en *Authorized redirect URLs for your app*, agrega
   `https://blog.luminaw.co/api/auth/callback/linkedin` (y
   `http://localhost:3000/api/auth/callback/linkedin` para desarrollo).
4. Copia **Client ID** y **Primary Client Secret** a `LINKEDIN_CLIENT_ID` y
   `LINKEDIN_CLIENT_SECRET`, en `.env.local` y en Vercel.
5. Vuelve a desplegar. El botón aparece solo cuando las dos variables existen.

## Correo (Brevo)

| Variable | Obligatoria | Para qué y de dónde sale | Si falta |
|---|---|---|---|
| `BREVO_API_KEY` | Sí en producción | Correos del servicio y newsletter. Brevo, SMTP & API, API Keys | En desarrollo no se envía nada y el link de verificación o restablecimiento sale en la consola del servidor (`[brevo:dev]`). En producción el registro con contraseña falla a propósito |
| `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | No | Remitente de verificación, restablecer contraseña y avisos. El dominio debe estar verificado en Brevo (Senders, Domains & Dedicated IPs) | `no-reply@luminaw.co` y `Blog W · Lúmina W` |
| `BREVO_NEWSLETTER_SENDER_EMAIL`, `BREVO_NEWSLETTER_SENDER_NAME` | No | Remitente propio de la newsletter (la prueba y la campaña). La dirección debe estar en la lista de Senders de Brevo | Cada uno cae al remitente general |
| `BREVO_NEWSLETTER_LIST_ID` | No | Lista de Brevo en español: donde caen las suscripciones desde la versión en español y a la que se envía un post en español. Brevo, Contacts, Lists (el número junto a la lista) | La newsletter en español responde "todavía no está disponible" y `/admin` avisa que falta configurarla |
| `BREVO_NEWSLETTER_LIST_ID_EN` | No | Lo mismo para inglés | Ídem para inglés |

## Traducción automática (Anthropic)

| Variable | Obligatoria | Para qué y de dónde sale | Si falta |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | No | Traduce un post publicado al otro idioma. [console.anthropic.com](https://console.anthropic.com), API Keys. Secreto de servidor | La traducción se omite (los posts por archivo traen sus dos idiomas y no la necesitan) |
| `TRANSLATION_MODEL` | No | Modelo usado para traducir | `claude-sonnet-5-5` |

## Imágenes (Supabase Storage)

| Variable | Obligatoria | Para qué y de dónde sale | Si falta |
|---|---|---|---|
| `SUPABASE_URL` | No | Project URL. Supabase, Project Settings, API | La subida responde "no disponible todavía" y el editor sigue aceptando URLs de imagen |
| `SUPABASE_SERVICE_ROLE_KEY` | No | Clave `service_role` (pestaña Legacy API keys) o una secret key (`sb_secret_...`). Secreto de servidor | Ídem |
| `SUPABASE_STORAGE_BUCKET` | No | Nombre del bucket | `blog-lumina` |

El bucket debe existir y ser público (Storage, New bucket, Public bucket); si no,
la subida falla o la imagen se sube pero no se ve.

## Moderación y analítica

| Variable | Obligatoria | Para qué | Si falta |
|---|---|---|---|
| `MODERATION_BLOCKED_TERMS` | No | Términos (palabra completa, separados por coma) que retienen un comentario, en cualquier idioma | `spam,scam,estafa` |
| `MODERATION_MAX_LINKS` | No | Máximo de enlaces en un comentario antes de retenerlo | `2` |
| `NEXT_PUBLIC_VERCEL_ANALYTICS` | No | `true` carga Vercel Web Analytics (sin cookies). Actívalo también en el proyecto de Vercel | No se carga |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | No | Id de medición de Google Analytics 4 (`G-...`). Usa la misma propiedad que luminaw.co. Solo se carga si la persona acepta las cookies | No hay GA4 ni aviso de cookies |

## Las pone la plataforma

- `NODE_ENV`: lo fija Next. Fuera de producción, el middleware agrega
  `'unsafe-eval'` a la CSP y Brevo no envía sin clave.
- `VERCEL_ENV` (`production`, `preview` o `development`): lo fija Vercel.
  `vercel-build` migra e importa solo en `production`, y la CSP de los previews
  admite `vercel.live` ([`DEPLOY.md`](DEPLOY.md)).

## Herramientas y pruebas

| Variable | Para qué |
|---|---|
| `TEST_DATABASE_URL` | Activa los tests que usan Postgres (`*.db.test.ts`): una base con las migraciones aplicadas. Sin ella se omiten ([`TESTING.md`](TESTING.md)) |
| `CHROME_PATH` | Ruta de Chromium para `scripts/banners/generate.mjs` |
| `PLAYWRIGHT_BROWSERS_PATH` | Carpeta de navegadores de Playwright donde ese script busca Chromium (por defecto `/opt/pw-browsers`) |

## Secretos de GitHub Actions

No son variables del código: se configuran en el repositorio y los usan los
workflows. `GITLEAKS_LICENSE` (escaneo de secretos en `ci.yml`),
`AUTOMERGE_APP_PRIVATE_KEY` (secreto de la organización: clave de la GitHub App
`lumina-w-automerge`, para el automerge y la promoción `dev -> stg`) y
`CLAUDE_CODE_OAUTH_TOKEN` (`claude-code-review.yml`). Cómo se usan:
[`.claude/shared-git-flow.md`](../.claude/shared-git-flow.md) y
[`DEPLOY.md`](DEPLOY.md).

## Problemas frecuentes

| Problema | Causa probable |
|---|---|
| `npm run dev` levanta pero todo da 500 | No hay `DATABASE_URL` válida en `.env.local`, o la base no es alcanzable |
| En Vercel, "Application error" al abrir el sitio | Faltan `DATABASE_URL` o `DIRECT_URL` con esos nombres exactos, o no corrieron las migraciones: revisa el log del deploy |
| El registro dice "No pudimos enviar el correo de verificación" | Falta `BREVO_API_KEY` o el remitente no está verificado en Brevo |
| "Tu cuenta de ese proveedor no tiene el correo verificado" | El proveedor OAuth devolvió un correo sin verificar; se rechaza a propósito |
| No aparece el botón de un proveedor | Faltan sus dos variables de entorno |
| "Demasiados intentos" | Se alcanzó un límite de frecuencia ([`SECURITY.md`](SECURITY.md#límites-de-frecuencia)) |
| Un comentario no aparece | Quedó retenido por la moderación: está en `/admin#comentarios` |
| "La subida de imágenes no está disponible todavía" | Faltan `SUPABASE_URL` o `SUPABASE_SERVICE_ROLE_KEY` |
| La subida falla con "No pudimos guardar la imagen" | El bucket no existe, no se llama como `SUPABASE_STORAGE_BUCKET` o la key no es la `service_role`; el detalle sale en el log del servidor |
| La imagen se sube pero no se ve | El bucket no es público |
| "Brevo no aceptó el envío" al mandar la newsletter | API key o lista incorrectas, el remitente no está aceptado en Brevo o la lista no tiene contactos; revisa el log del servidor |
| Alguien dice que no puede entrar y su cuenta existe | Puede estar suspendida (`/admin/users`); el login lo dice solo si la contraseña es correcta |
| `/admin` redirige a `/` | El correo de la sesión no coincide con `ADMIN_EMAIL` |
| Cambié `schema.prisma` y no se refleja | Falta `npx prisma generate` y `npx prisma migrate dev` |
