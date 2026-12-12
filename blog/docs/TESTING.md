# Pruebas

> Última actualización: 2026-12-04

## Verificación obligatoria

Una tarea está terminada cuando estas tres pasan sin errores ni warnings. CI
corre las mismas en cada PR (`.github/workflows/ci.yml`, job `Lint & build`):

```bash
npm run lint
npm test
npm run build
```

`npm run build` no necesita base de datos. Los tests de contenido y de
`llms.txt` leen archivos del repo (`content/posts`, `public/llms.txt`), así que
corren desde la raíz del proyecto.

## Tests unitarios

Con [vitest](https://vitest.dev), en entorno `node`. Viven junto al código, en
`src/**/*.test.ts` (configuración en `vitest.config.ts`, con el alias `@/`).
Cubren funciones puras y la lógica sin red: límites de frecuencia, cabeceras de
seguridad y verificación de origen, moderación, SEO y JSON-LD, feeds, tokens,
contraseñas, tipos de imagen, rutas por idioma, paginación, newsletter, remitentes
y validación de los posts por archivo (`post-file.test.ts`).

`src/lib/openapi/document.test.ts` keeps the OpenAPI document in sync with the
route handlers: it scans `src/app/api/**/route.ts` and fails on any exported
method without its path and method in `src/lib/openapi/document.ts`, and on any
documented operation no handler serves. `src/lib/openapi/access.test.ts` checks
that `/api/docs`, `/api/openapi.json` and the Swagger UI assets answer 404 to
anonymous and non-admin accounts and 200 to the admin.

```bash
npm test               # una pasada
npm run test:watch     # modo watch
npx vitest run src/lib/seo.test.ts   # un archivo
```

## Tests con base de datos

Dos archivos prueban contra Postgres real y solo corren si `TEST_DATABASE_URL`
está definida; sin ella se omiten, y en CI también:

- `src/lib/rate-limit.db.test.ts`: la sentencia SQL del limitador (atomicidad y
  zona horaria).
- `src/lib/translations.db.test.ts`: la traducción automática crea la fila
  enlazada al original (con un doble de la API de Anthropic).

### Levantar una Postgres local

Con Docker:

```bash
docker run --name blog-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=blog_test \
  -p 5432:5432 -d postgres:16
export TEST_URL=postgresql://postgres:postgres@localhost:5432/blog_test
```

Sin Docker, crea una base vacía en tu Postgres local y arma la URL igual.

Aplica las migraciones (la conexión local no lleva pooler) y corre los tests:

```bash
DATABASE_URL=$TEST_URL DIRECT_URL=$TEST_URL npx prisma migrate deploy
TEST_DATABASE_URL=$TEST_URL npm test
```

Usa siempre una base desechable, nunca la de producción: los tests crean y borran
filas.

## Prueba de extremo a extremo

No hay una suite E2E en el repositorio: se corre a mano con
[Playwright](https://playwright.dev) contra el servidor local. Instala Playwright
y Chromium fuera de `package.json` (por ejemplo `npm i --no-save playwright` y
`npx playwright install chromium`).

Preparación:

1. Postgres local con las migraciones aplicadas (arriba), y en `.env.local`
   `DATABASE_URL`, `DIRECT_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL=http://localhost:3000`
   y `ADMIN_EMAIL`. Deja sin definir `BREVO_API_KEY`: en desarrollo los links de
   verificación y restablecimiento salen en la consola del servidor (`[brevo:dev]`).
2. `node prisma/import-posts.mjs` para tener posts en los dos idiomas, y
   `npm run dev`.
3. Los límites de frecuencia pueden estorbar al repetir la prueba: limpia con
   `DELETE FROM "RateLimit";`.

Flujo recomendado:

1. Registrar una cuenta de autora en `/acceso/registro`, tomar el link de la
   consola y activarla en `/acceso/verificar` con el link más la contraseña.
2. Registrar la cuenta de la admin con el correo de `ADMIN_EMAIL`.
3. Con la autora: escribir un post en `/escribir`, guardarlo como borrador y
   "Enviar a revisión". Comprobar que un visitante anónimo no lo ve.
4. Con la admin: abrir `/admin`, ver la notificación, aprobar el post (o
   devolverlo con una nota y comprobar la notificación de la autora).
5. Ver el post publicado en español (`/articulos/<slug>`) y en inglés
   (`/en/posts/<slug>`). Los posts por archivo traen las dos versiones; un post
   escrito en `/escribir` solo se traduce si hay `ANTHROPIC_API_KEY`.
6. Interactuar: like, guardar, comentar, responder, seguir a la autora y buscar
   con ⌘K. Comprobar notificaciones y que un comentario con un término bloqueado
   queda retenido.
7. Revisar `/feed.xml`, `/en/feed.xml`, `/sitemap.xml` y `/robots.txt`.

Qué no se prueba sin credenciales reales: la subida de imágenes (Supabase
Storage; sin las variables responde 503), el envío de correos y de campañas
(Brevo), la traducción automática (Anthropic) y el inicio de sesión con
Google, GitHub y LinkedIn (OAuth). Para esos flujos se puede interceptar `fetch`
con un doble que registre cada llamada, pero no equivale a probar el servicio real.
