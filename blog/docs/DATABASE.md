# Base de datos

> Última actualización: 2026-10-01

PostgreSQL (Supabase) con Prisma como ORM. El schema vive en
`prisma/schema.prisma`; si esta página y el schema difieren, manda el schema.

## Conexiones

El datasource usa dos variables ([`ENVIRONMENT.md`](ENVIRONMENT.md)):

- `DATABASE_URL`: conexión pooled (pgbouncer, puerto 6543 en Supabase). La usa
  la app en runtime. Lleva `pgbouncer=true`: el pooler trabaja en modo
  transacción y Prisma necesita esa bandera para no fallar con prepared
  statements. En un Postgres local sin pooler, quítala.
- `DIRECT_URL`: conexión directa (puerto 5432). La usan `prisma migrate`, el
  importador de posts y `vercel-build`. pgbouncer en modo transacción no
  soporta los prepared statements que necesitan las migraciones.

El cliente se crea en `src/lib/db.ts`. Para los modelos que llegan al navegador,
nunca incluyas `author: true` a secas: usa `publicAuthorSelect`
([`SECURITY.md`](SECURITY.md)).

## Modelos

### User

Cuenta de una persona. Campos principales:

- `email` (único), `username` (único), `name`, `avatar`, `headline`, `bio`,
  `links` (JSON con `website`, `linkedin`, `github`, `x`).
- `emailVerified`: fecha de verificación del correo.
- `passwordHash`: bcrypt; null si la cuenta solo entra por OAuth.
- `failedLoginCount` y `lockedUntil`: bloqueo temporal tras intentos fallidos.
- `suspendedAt` y `suspendedReason`: suspensión desde `/admin` (el motivo es
  interno).
- `sessionVersion`: sube al cambiar o restablecer la contraseña e invalida los
  JWT anteriores (`sv`).
- `locale` (`es` o `en`): idioma de sus correos y notificaciones.
- `inviteToken` e `inviteExpires`: campos del flujo de invitación anterior, sin
  uso; el token vive en `Invitation`.

Relaciones: `accounts`, `sessions`, `posts`, `comments`, `favorites`, `likes`,
`followers`, `following` y `notifications`.

### Post

- `slug`, `title`, `description`, `body` (Markdown).
- `lang` (`es` o `en`). El slug es único por idioma: `@@unique([lang, slug])`.
- `translationOfId`: apunta al post original si esta fila es una traducción
  (`translationOf` y `translations`). `@@unique([translationOfId, lang])`. Al
  borrar el original se borran sus traducciones (cascada).
- `category`: un id de `CATEGORIES` (`src/lib/categories.ts`). `tags`: lista.
- `cover`, `coverTranslated` (banner de la versión en el otro idioma) y
  `coverHasText` (la portada lleva texto, así que el banner del otro idioma es
  obligatorio al enviar o publicar).
- `status`: `draft` (solo el autor), `pending` (espera aprobación), `published`
  o `rejected` (devuelto con `reviewNote`).
- `featured`, `submittedAt`, `reviewedAt`, `publishedAt`.
- `newsletterSentAt` y `newsletterCampaignId`: cuándo se envió a la lista de
  Brevo y con qué campaña.
- Relaciones: `author` (cascada), `comments`, `favorites` y `likes`.
- Índices por `authorId`, `status`, `publishedAt` y `translationOfId`.

Likes, guardados y comentarios viven siempre en el post original.

### Comment

`body`, `post` y `author` (cascada), `parent` y `replies` (hilos por `parentId`,
cascada). `status`: `published`, `pending` (retenido por la moderación) o
`rejected` (se conserva como registro). `moderationReason` guarda un código
(`blocked_term:<término>` o `too_many_links`) y `moderatedAt` la fecha.

### Favorite y Like

`Favorite` es el "Guardar" y `Like` el "Me gusta". Los dos unen `User` y `Post`
(cascada) con `@@unique([userId, postId])`.

### Follow

`follower` y `following`, ambos `User`, con `@@unique([followerId, followingId])`.

### Notification

`user`, `type` (`reply`, `follow`, `favorite`, `like`, `post_pending`,
`post_approved`, `post_rejected`, `comment_pending`, `comment_approved`,
`comment_rejected`), `referenceId`, `message` y `link` (ya resueltos al crearla,
en el idioma de quien la recibe), `read`.

### Invitation

`email` (único), `token` (hash SHA-256, nunca el plano), `used`, `userId`,
`createdBy` y `expiresAt` (7 días).

### Account, Session y VerificationToken

Tablas de NextAuth. `Account` une un `User` con un proveedor OAuth
(`@@unique([provider, providerAccountId])`). `VerificationToken` guarda también
los tokens de verificación, restablecimiento y de crear contraseña, con
`identifier` `verify:<email>`, `reset:<email>` o `setpw:<email>`, y el hash del
token.

### RateLimit

Contadores del limitador (`src/lib/rate-limit.ts`): `key` (acción más usuario,
correo o IP), `count` y `resetAt`. Los límites están en
[`SECURITY.md`](SECURITY.md#límites-de-frecuencia).

## Migraciones

Viven en `prisma/migrations/` y no se editan a mano una vez mergeadas.

Para crear una:

1. Edita `prisma/schema.prisma`.
2. Corre `npx prisma migrate dev --name <descripcion>`. Genera el SQL, lo aplica
   a tu base local y regenera el cliente.
3. Revisa el SQL generado (sobre todo si borra o recrea datos).
4. Commitea el schema y la carpeta de la migración juntos.

Si solo regeneras el cliente, usa `npx prisma generate`.

En producción, `vercel-build` aplica las migraciones pendientes con
`prisma migrate deploy` ([`DEPLOY.md`](DEPLOY.md)). Los previews no tocan ninguna
base. Antes de promover a `main` una migración que borre o recree datos, respalda
la base.

## Importador de posts

`node prisma/import-posts.mjs` sincroniza `content/posts/<idioma>/*.md` con la
tabla `Post`: crea los posts nuevos y actualiza los que cambiaron, por (idioma,
slug). Necesita `DATABASE_URL` y `ADMIN_EMAIL`. La autora es la cuenta de
`ADMIN_EMAIL`; si no existe, la crea sin contraseña. El formato de los archivos
está en [`CONTENT.md`](CONTENT.md). El parseo y la validación viven en
`prisma/post-file.mjs`.

## Probar contra Postgres

Los tests que usan la base (`*.db.test.ts`) solo corren con `TEST_DATABASE_URL`,
una base con las migraciones aplicadas. Cómo levantar una y correrlos:
[`TESTING.md`](TESTING.md).
