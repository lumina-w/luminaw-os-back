# Despliegue

> Última actualización: 2026-10-01

El blog se despliega en [Vercel](https://vercel.com), con la base en Supabase y
el correo en Brevo. Las reglas que debe respetar un agente (rama de cada
entorno, proceso de PR) están en la sección *Git* de [`CLAUDE.md`](../CLAUDE.md#git).

## Ramas y entornos

Flujo `dev -> stg -> main`. `main` es producción: cada push ahí despliega, y el
PR `stg -> main` lo mergea solo Valentina. La tabla de rama a destino está en
[`CLAUDE.md`](../CLAUDE.md#deploy). Vercel genera además un preview automático
por cada PR abierto; no hace falta configurarlo a mano salvo que cambie la
integración del repo.

## `vercel-build`

`package.json` tiene un script `vercel-build` que Vercel usa automáticamente en
lugar de `build`, sin configurar nada en el dashboard:

```
if [ "$VERCEL_ENV" = production ]; then prisma migrate deploy && node prisma/import-posts.mjs; fi && next build
```

- **En producción** (`VERCEL_ENV=production`, el deploy de `main`) corre
  `prisma migrate deploy` contra `DIRECT_URL`, después el importador de posts y
  por último `next build`. Así producción nunca queda con el schema
  desactualizado. El importador sincroniza `content/posts/<idioma>/*.md` con la
  tabla `Post` ([`CONTENT.md`](CONTENT.md), [`DATABASE.md`](DATABASE.md)).
- **En previews** (PRs, `dev`, `stg`) solo compila. Una migración de un PR sin
  mergear no toca ninguna base, y el preview no necesita `DIRECT_URL` para
  compilar.
- **Sin `DATABASE_URL`/`DIRECT_URL`, el deploy de producción falla a propósito**,
  y también falla si el importador encuentra un archivo de post inválido (los
  tests de CI lo evitan).
- `npm run build` (el que corre CI) no toca la base: no tiene esas variables
  como secret y no debe necesitarlas para verificar que el código compila. Por
  eso el layout es `force-dynamic`.

## Variables en Vercel

Todas las variables y su origen están en [`ENVIRONMENT.md`](ENVIRONMENT.md).
Para Vercel:

- Cárgalas en Settings, Environment Variables, para el entorno que corresponda.
- `NEXTAUTH_URL` debe ser `https://blog.luminaw.co` en producción. Junto con
  `SITE_URL` (que sale de ella) se evalúa al compilar y al arrancar, así que
  cambiarla exige un nuevo deploy.
- **Integración nativa de Supabase.** Si conectas Supabase desde el marketplace de
  Vercel, la integración arma sus propias variables (`POSTGRES_URL`,
  `POSTGRES_PRISMA_URL`, etc.), con nombres que Prisma no lee. Agrega
  `DATABASE_URL` (pooled, puerto 6543, con `?pgbouncer=true`) y `DIRECT_URL`
  (directa, puerto 5432) a mano, con los valores copiados del connection string
  real.
- Para Vercel Web Analytics, además de `NEXT_PUBLIC_VERCEL_ANALYTICS=true`,
  actívalo en la configuración del proyecto.

## Caché de estáticos

`next.config.ts` pone `Cache-Control: public, max-age=86400,
stale-while-revalidate=604800` a `/images`, `/videos`, `/brand` y `/icons`: un día
en el navegador y una semana revalidando en la CDN. No son `immutable` porque los
nombres de `public/` no llevan hash. Las rutas `/api/*` llevan
`private, no-store` ([`SECURITY.md`](SECURITY.md)).

## Runners de CI

Los jobs corren en runners efímeros `[self-hosted, build, lumina-w]`. Qué
workflow usa cada uno y las restricciones del runner están en
[`CLAUDE.md`](../CLAUDE.md#runner-de-ci). Cómo se mergea, promueve y limpia
ramas: [`.claude/shared-git-flow.md`](../.claude/shared-git-flow.md). Los
secretos de Actions que usan los workflows se listan en
[`ENVIRONMENT.md`](ENVIRONMENT.md#secretos-de-github-actions).

## Checklist de producción

Para la primera puesta en producción de `blog.luminaw.co`, o al configurar un
entorno nuevo. Quien lo ejecuta es Valentina.

- [ ] Respaldar la base antes de promover `stg -> main` una migración que borre o
      recree datos. Revisa el SQL de cada migración nueva en `prisma/migrations/`.
- [ ] Variables obligatorias en Vercel, con estos nombres exactos: `DATABASE_URL`,
      `DIRECT_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL` y `ADMIN_EMAIL`.
- [ ] Registrar las apps OAuth de Google, GitHub y LinkedIn con su callback de
      producción ([`ENVIRONMENT.md`](ENVIRONMENT.md#autenticación)). Un proveedor
      sin sus dos variables simplemente no aparece.
- [ ] Brevo: `BREVO_API_KEY`, dominio del remitente verificado y, para la
      newsletter, una lista por idioma (`BREVO_NEWSLETTER_LIST_ID` y
      `BREVO_NEWSLETTER_LIST_ID_EN`). Sin la clave, el registro con contraseña falla
      en producción a propósito. Envía la primera newsletter como prueba antes de
      un envío real.
- [ ] Supabase Storage: crear el bucket público (`blog-lumina`, o el nombre de
      `SUPABASE_STORAGE_BUCKET`) y definir `SUPABASE_URL` y
      `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] Opcional: `ANTHROPIC_API_KEY` (traducción automática) y los ids de analítica.
- [ ] Que alguien con conocimiento legal lea `/privacidad` y `/terminos`.
- [ ] Entrar a la cuenta admin: el importador la crea (sin contraseña, verificada)
      para `ADMIN_EMAIL`. Entra con Google, GitHub o LinkedIn usando ese correo, o
      con "Olvidé mi contraseña".
- [ ] Desplegar: `vercel-build` aplica las migraciones y importa los posts.
- [ ] Recorrer una vez los flujos en el sitio real: registro con correo de
      verificación, inicio de sesión con cada proveedor, escribir, aprobar y
      publicar, y ver el post en español e inglés.
