# CLAUDE.md

> Última actualización: 2026-10-02

Guía para agentes que trabajan en este repo. Para humanos, empieza por
[`README.md`](README.md).

## Qué es

Blog oficial de Lúmina W (studio de software en Medellín), en
`blog.luminaw.co`. IA, diseño y desarrollo de producto, en español e inglés, con
comunidad: cuentas, likes, guardados, comentarios, perfiles y follow. Cualquier
cuenta escribe posts y la admin (`ADMIN_EMAIL`) los aprueba antes de publicarlos.
Next.js 15 + Prisma + Supabase + NextAuth, desplegado en Vercel. Arquitectura,
base de datos y rutas están en [`docs/`](#documentación); no se repiten aquí.

Si encuentras una referencia al stack anterior (Astro + Decap CMS) o una
inconsistencia entre un `.md` y el código, señálala en vez de asumir.

## Comandos

| Comando | Acción |
|---|---|
| `npm run dev` | Servidor de desarrollo en `localhost:3000` |
| `npm run build` | Build de producción |
| `npm run start` | Sirve el build de producción |
| `npm run lint` | ESLint |
| `npm test` | Tests unitarios (vitest) |
| `npx prisma generate` | Regenera el cliente de Prisma tras tocar `schema.prisma` |
| `npx prisma migrate dev --name <descripcion>` | Crea y aplica una migración local |

Una tarea está terminada cuando `npm run build`, `npm run lint` y `npm test`
pasan sin errores ni warnings. Córrelas siempre antes de dar algo por bueno. Los
tests viven junto al código (`src/**/*.test.ts`); los que necesitan Postgres
solo corren con `TEST_DATABASE_URL` (ver [`docs/TESTING.md`](docs/TESTING.md)).
Node 20+.

Sin confirmación puedes correr `dev`, `build`, `lint`, `prisma generate` y los de
solo lectura (`git status`, `git log`, `git diff`, `ls`, `find`, `grep`, `cat`).

## Git

<!-- shared-git-flow:start -->

### Shared git flow

@.claude/shared-git-flow.md

<!-- shared-git-flow:end -->

### Notas de este repo

- **`main` es producción.** Vercel despliega en cada push a `main`, así que el PR
  `stg -> main` es el gate final y lo mergea solo Valentina.
- **CI en cada PR** (`.github/workflows/ci.yml`): job `Lint & build` (`npm ci`,
  lint, test, build) y job `gitleaks` (escaneo de secretos).
- **Los commits `[ADDING] --slug` / `[UPDATING] --slug`** del log viejo eran de
  Decap CMS (sitio Astro). Ya no aplican: no los imites.
- **`npm run build` no toca la base** (sin `DATABASE_URL` en CI): por eso el
  layout es `force-dynamic`. No agregues nada al build que la necesite.
- **Vercel usa `vercel-build`**, no `build`: en producción corre
  `prisma migrate deploy` y `node prisma/import-posts.mjs`, y en los previews
  solo compila. Detalle en [`docs/DEPLOY.md`](docs/DEPLOY.md).

### Proceso de PR

Todo PR contra `dev` (o contra `stg`/`main` en una promoción) debe tener, antes
de pedir merge:

- [ ] `npm run build` pasa sin errores
- [ ] `npm run lint` pasa sin errores ni warnings
- [ ] `npm test` pasa sin errores
- [ ] Si toca `schema.prisma`, la migración está generada y corrida
      (`npx prisma migrate dev --name <descripcion>`)
- [ ] Los `.md` afectados están actualizados, con su fecha (ver
      [Documentación](#documentación))
- [ ] Claude Code Review (u otro review automático) sin hallazgos bloqueantes

El merge a `dev` lo hace `automerge-dev.yml` cuando los checks requeridos pasan;
`stg -> main` lo mergea Valentina a mano.

### Deploy

| Rama | Destino |
|---|---|
| `main` | Producción en Vercel (`blog.luminaw.co`) |
| `stg` | Preview de staging en Vercel, si está configurado como entorno |
| `dev` | Preview de integración en Vercel por cada push, si está configurado |

Vercel genera además un preview por cada PR abierto.

### Runner de CI

Los jobs de CI y automatización corren en runners efímeros JIT de la org
`lumina-w` sobre el build VPS, con la etiqueta `[self-hosted, build, lumina-w]`:
un runner de un solo uso por job, en un contenedor sin el socket de Docker del
host, y un job a la vez para toda la org. Los workflows compartidos de
`lumina-w/agents` lo reciben por su input `runner-label`.

| Workflow | Job | Runner |
|---|---|---|
| `ci.yml` | `build` (Lint & build) | `[self-hosted, build, lumina-w]` |
| `ci.yml` | `gitleaks` | `[self-hosted, build, lumina-w]` |
| `pr-title.yml`, `validate-pr-base.yml`, `commit-lint.yml` | los tres | `[self-hosted, build, lumina-w]` |
| `promote-dev-to-stg.yml`, `automerge-dev.yml`, `delete-merged-branches.yml` | los tres | `[self-hosted, build, lumina-w]` |
| `claude.yml`, `claude-code-review.yml` | los dos | `[self-hosted, build, lumina-w]` |
| `release.yml` | `release` (manual, ver [`docs/RELEASING.md`](docs/RELEASING.md)) | `[self-hosted, build, lumina-w]` |

Ningún job sigue en `ubuntu-latest`. Un job solo puede ir al runner efímero si
no necesita daemon Docker (`services:`, `container:`, `docker run`, builds de
imagen) ni `sudo`/`apt-get`.

## Seguridad

Reglas que no se rompen al tocar auth, contenido o rutas. El porqué y el
mecanismo de cada una están en [`docs/SECURITY.md`](docs/SECURITY.md).

- Lee permisos (admin, autoría) con `getCurrentUser()`, nunca del JWT.
- No agregues `dangerouslySetInnerHTML` ni amplíes el schema de `rehype-sanitize`; la única excepción es `JsonLd`.
- Guarda tokens de verificación, reset e invitación hasheados; el plano solo viaja en el link.
- Acepta un OAuth solo si el proveedor confirma el correo como verificado.
- Nunca incluyas `author: true` a secas en una consulta que llegue al cliente: usa `publicAuthorSelect`.
- Toda ruta o server action que envíe correo, acepte credenciales o escriba contenido pasa por el limitador.
- Toda ruta de `/api` que mute (POST, PATCH, DELETE) llama a `rejectCrossOrigin`, salvo `/api/auth/*`.
- Pasa los comentarios por `moderateComment`; no se responde a uno retenido.
- Sube imágenes solo por `POST /api/upload`; la service role key vive solo en `src/lib/storage.ts`.
- Escapa todo texto de usuario en el HTML de la newsletter y mantén `{{ unsubscribe }}`.
- Manda a Anthropic solo contenido ya publicado, como datos, y valida la respuesta.
- No cargues scripts de terceros fuera del flujo de consentimiento ni sin ajustar la CSP.
- Llama a `requireAdminAction()` en cada acción de la admin y nunca actúes sobre la cuenta de `ADMIN_EMAIL`.
- Nunca pongas secretos en el código ni en los `.md`: van en `.env.local` y se documentan sin valor en `.env.local.example`.

## Restricciones

- El tema vive en `src/styles/globals.css`. `tailwind.config.ts` solo declara
  `content`: no metas ahí la paleta ni las fuentes.
- No cambies el diseño por tu cuenta: los estilos del prototipo se portan tal
  cual. Si algo no encaja, señálalo ([`DESIGN.md`](DESIGN.md)).
- Todo texto nuevo del sitio va en español e inglés, en los dos diccionarios
  ([`docs/I18N.md`](docs/I18N.md)). Las rutas se escriben en su forma interna.
- Usa el alias `@/` (apunta a `src/`) en vez de rutas relativas.
- No hagas push ni merge directo a `main`, `stg` ni `dev`.
- No corras comandos destructivos (`rm -rf`, `git reset --hard`, `git push
  --force`) sin confirmación explícita.

## Documentación

Cada PR actualiza los `.md` que su cambio toque y la línea
`> Última actualización: AAAA-MM-DD` de cada uno. No repitas un dato entre
archivos: vive en uno solo y los demás lo enlazan.

| Si tu cambio toca | Actualiza |
|---|---|
| Rutas de `src/app`, capas, auth, publicación, newsletter, analítica | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) |
| `prisma/schema.prisma`, migraciones, importador | [`docs/DATABASE.md`](docs/DATABASE.md) |
| `src/app/api/**`, `actions.ts` | [`docs/API.md`](docs/API.md) |
| Límites, cabeceras, CSP, permisos, dependencias | [`docs/SECURITY.md`](docs/SECURITY.md) |
| Una variable de entorno (y `.env.local.example`) | [`docs/ENVIRONMENT.md`](docs/ENVIRONMENT.md) |
| Workflows, ramas, `vercel-build`, checklist de producción | [`docs/DEPLOY.md`](docs/DEPLOY.md) |
| Tests o forma de probar | [`docs/TESTING.md`](docs/TESTING.md) |
| Versionado o proceso de release | [`docs/RELEASING.md`](docs/RELEASING.md) |
| Cualquier cambio visible para quien usa el blog | [`docs/CHANGELOG.md`](docs/CHANGELOG.md) |
| Metadata, sitemap, robots, `llms.txt`, feeds, JSON-LD | [`docs/SEO.md`](docs/SEO.md) |
| Componentes interactivos, colores, foco | [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md) |
| Idiomas, rutas traducidas, textos | [`docs/I18N.md`](docs/I18N.md) |
| `content/posts`, banners, imágenes de posts | [`docs/CONTENT.md`](docs/CONTENT.md) |
| Tokens, componentes del design system | [`DESIGN.md`](DESIGN.md) |
| Prioridades, lo hecho o lo pendiente | [`ROADMAP.md`](ROADMAP.md) |
| Comandos, estructura, requisitos | [`README.md`](README.md) |

## Reparto con Codex

Claude se queda con entender el problema, planear, decidir la arquitectura y revisar lo que vuelve.

La construcción repetitiva, los refactors grandes y los errores atorados pasan a Codex. Claude hace ese pase con el subagente `codex-rescue`, por su cuenta, sin esperar a que Valentina lo pida.

Nada de lo que vuelve de Codex se da por bueno sin la revisión de Claude. Claude le cuenta a Valentina qué le pidió a Codex y qué volvió.

Si Codex falla dos veces en la misma tarea, la tarea regresa a Claude. No se insiste una tercera vez.
