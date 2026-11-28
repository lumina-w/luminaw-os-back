# Secrets de GitHub a nivel de organización

> Vive en `lumina-w/luminaw-docs` (aplica a toda la organización).

> Última actualización: 2026-11-28. Niveles (organización o repositorio) verificados el 2026-09-18 con `gh secret list` y la visibilidad de los de organización tomada de la configuración el 2026-09-23. En este sync solo se verificó qué workflows los **referencian** (`grep secrets.` sobre la rama `dev` de cada repo y `main` de `agents`), no su nivel, su visibilidad actual ni su existencia.

Registro de los secrets de GitHub Actions que viven en la organización
`lumina-w` y no en cada repo. Aquí solo van **nombres y ubicación**, nunca
valores.

## Secrets de organización

| Secret | Visibilidad (2026-09-23) | Lo referencian hoy | Notas |
|---|---|---|---|
| `CLAUDE_CODE_OAUTH_TOKEN` | Todos los repos | `agents/dev-agent.yml` (los 8 `claude.yml`, `secrets: inherit`), `agents/shared-claude-code-review.yml` (5 callers: okroot-back, okroot-front, okroot-page, blog-w, luminaw-page) y `agents/docs-sync.yml` | Token de la suscripción de Claude |
| `DOCS_SOURCES_READ_TOKEN` | 11 repos (8 de código + 3 `*-docs`) | `agents/docs-sync.yml` (obligatorio, lee los repos fuente) y `agents/dev-agent.yml` (opcional, clona `<proyecto>-docs` en solo lectura) | Fine-grained PAT, Contents: Read-only, sobre los repos de código, `agents` y los 3 `*-docs` (README de `agents`). Rotar antes de que expire |
| `PROMOTE_TOKEN` | 8 repos de código | `agents/automerge-dev.yml` (obligatorio), `agents/shared-promote-dev-to-stg.yml` (obligatorio) y `agents/dev-agent.yml` (opcional: commitea el checkpoint y marca el PR como listo) | PAT o App token: con el `GITHUB_TOKEN` el push a `dev` no dispararía workflows. Sin él, los PRs del dev agent quedan en draft |
| `GITLEAKS_LICENSE` | 2 repos (terracore-back, terracore-front) | `ci.yml` de los 8 repos de código, que lo pasan a `agents/shared-gitleaks.yml`. Los otros 6 lo agregaron entre el 2026-09-29 y el 2026-09-30 (por ejemplo luminaw-page #23, blog-w #42, okroot-back #53) | La visibilidad registrada cubre solo 2 repos: si ya se amplió a los 8, no verificado. Ver sección abajo |
| `BRANCH_PROTECTION_TOKEN` | No verificado (no existe aún) | `agents/repo-sync.yml` (obligatorio) | Según el README de `agents`: secret de organización, fine-grained PAT con Administration: write y Contents: read sobre los 12 repos de `.github/repo-sync.config.yml` (8 de producto y 4 Kairo), más Contents: read sobre `dev-standards`. Nadie lo ha creado; `repo-sync.yml` falla en su primer paso hasta que exista |
| `GOOGLE_SERVICE_ACCOUNT_KEY` | 3 repos `*-docs` | Ningún workflow | Lo usaba el espejo a Drive de `docs-sync.yml`, retirado el 2026-09-23 (agents `b849a61`, tag `v4.2.0`). No verificado si el secret sigue existiendo |

Eliminado el 2026-09-23: `GH_READ_TOKEN` (solo lo usaba el sync viejo a Drive de terracore-back, retirado en el PR #170).

Incidente 2026-09-23: `GOOGLE_SERVICE_ACCOUNT_KEY` de organización se borró por una indicación errónea y se recreó el mismo día con la cuenta de servicio `projects-docs-sync@lumina-w.iam.gserviceaccount.com` (proyecto de GCP `lumina-w`). El mismo día se retiró el espejo a Drive, así que hoy no lo consume nada.

## Secret de nivel no verificado

| Secret | Lo referencian | Uso |
|---|---|---|
| `DEV_STANDARDS_DEPLOY_KEY` | `commit-lint.yml` y `pr-title.yml` de los 8 repos de código, que lo pasan a `agents/shared-commitlint.yml` y `agents/shared-pr-title.yml` | Deploy key de solo lectura del repo privado `@lumina-w/dev-standards`. terracore-back la usa con `install-dependencies: true` (`npm ci` por `git+ssh`); los otros 7, con `dev-standards-ref: v0.6.0` (clon aparte). Como la usan los 8, lo probable es que viva en la organización, pero no verificado |

## GITLEAKS_LICENSE

| Campo | Valor |
|---|---|
| Nivel | Organización `lumina-w` (no repositorio) |
| Repos que lo heredan | `terracore-back`, `terracore-front` (2026-09-18). Los otros 6 lo referencian desde el 2026-09-29/30: si la política de acceso los incluye, no verificado |
| Lo consume | Job `gitleaks` de `.github/workflows/ci.yml` en los 8 repos de código, que llama a `agents/shared-gitleaks.yml@v4` y le pasa `secrets.GITLEAKS_LICENSE` |
| Estado | **Confirmado** para terracore-back y terracore-front, 2026-09-18 |

### Por qué existe

`gitleaks/gitleaks-action@v3` exige una licencia cuando el repo pertenece a
una organización. Sin ella el job `Secret scan (gitleaks)` falla en cada PR.
Al definirlo una sola vez en la organización, los repos lo reciben sin
duplicarlo y rotarlo es un único cambio.

Según el README de `agents`,
también tiene que existir en el almacén de secrets de **Dependabot**: los
workflows disparados por Dependabot no reciben los secrets de Actions. No
verificado si ya existe ahí.

### Cómo se confirmó (2026-09-18)

1. `gh secret list -R lumina-w/terracore-back` y
   `gh secret list -R lumina-w/terracore-front`: `GITLEAKS_LICENSE` **no**
   aparece como secret de repositorio en ninguno de los dos.
2. El job `Secret scan (gitleaks)` terminó en `success` en la última
   ejecución verde de `CI` de ambos repos.
3. Ningún job de gitleaks declara `environment:`, así que tampoco puede venir
   de un secret de entorno. La única fuente restante es la organización.

`gh secret list --org lumina-w` devuelve 403 con el token local (requiere
rol de org admin o el scope `admin:org`), así que la verificación directa en
la organización se hace desde la UI:
`github.com/organizations/lumina-w/settings/secrets/actions`.

### Reglas

- No crear un `GITLEAKS_LICENSE` a nivel de repo: taparía el de la
  organización y habría dos valores que rotar.
- Si se crea un repo nuevo en la organización que corra gitleaks, revisar que
  la política de acceso del secret (all repositories o selected
  repositories) lo incluya.
- Si el job de gitleaks empieza a fallar por licencia, revisar primero la
  política de acceso del secret en la organización, después su vigencia, y
  en PRs de Dependabot, el almacén de secrets de Dependabot.

## Secrets que NO son de organización (referencia)

Viven a nivel de repositorio (nivel verificado 2026-09-18 con `gh secret list` para los de terracore; referencias verificadas en `dev` el 2026-11-28).

| Repo | Secret | Uso |
|---|---|---|
| terracore-back | `HOSTINGER_SSH_KEY` | Deploy SSH a producción (`cd-production.yml`). `deploy-on-dispatch.yml` corre en runners self-hosted y no usa secrets |
| terracore-back | `HOSTINGER_SSH_KEY_STG` | Deploy SSH a staging (`cd-staging.yml`) |
| terracore-front | `TERRACORE_BACK_DISPATCH_TOKEN` | `repository_dispatch` hacia terracore-back tras publicar imagen (`cd-staging.yml`; en `cd-production.yml` como `DISPATCH_TOKEN` de `shared-cd-docker-publish.yml`) |
| terracore-front | `VITE_API_URL`, `VITE_GOOGLE_OAUTH_CLIENT_ID`, `VITE_WOMPI_PUBLIC_KEY`, `VITE_WOMPI_BASE_URL` | Build args de la imagen en GHCR (`cd-staging.yml`, y en `cd-production.yml` como `BUILD_ARGS` de `shared-cd-docker-publish.yml`) |
| okroot-back | Ninguno propio de despliegue | Desde el 2026-11-17/18 ya no referencia `HOSTINGER_SSH_KEY`: `cd-production.yml` y `deploy-on-dispatch.yml` despliegan en el propio VPS desde el runner `[self-hosted, okroot-vps]`, sin salto SSH. Si el secret `HOSTINGER_SSH_KEY` sigue existiendo en el repo: no verificado (candidato a retirar) |
| okroot-front | `OKROOT_BACK_DISPATCH_TOKEN` | `repository_dispatch` hacia okroot-back tras publicar imagen (`cd-production.yml`); el job `verify` falla si `DEPLOY_ENABLED` es `true` y el secret está vacío. Nivel no verificado |

`agents/shared-cd-docker-publish.yml` acepta los secrets opcionales `BUILD_ARGS` y `DISPATCH_TOKEN`; hoy solo lo llama `cd-production.yml` de terracore-front. okroot-back y okroot-front publican con jobs propios desde el 2026-09-29 (#50 y #51). 
Variables de repositorio (no son secrets): okroot-back y okroot-front leen la configuración de despliegue de variables con sufijo `_PROD` o `_STG` según la rama (`main` o `stg`), en vez de entornos de GitHub, porque los entornos y los secrets de organización no llegan a repos privados en el plan Free (comentario en `cd-production.yml`). Nombres: okroot-back `DEPLOY_ENABLED_*`, `OKROOT_REPO_PATH_*`, `OKROOT_ENV_FILE_*`, `COMPOSE_PROJECT_NAME_*`; okroot-front `VITE_API_BASE_URL_*`, `VITE_GOOGLE_CLIENT_ID_*`, `DEPLOY_ENABLED_*`. Si están cargadas: no verificado.

Referencias en `dev` el 2026-11-28 sin cambios de secrets en terracore-back, terracore-front, terracore-page, okroot-page, luminaw-page ni blog-w.

blog-w y luminaw-page no referencian secrets propios en sus workflows: sus variables de aplicación viven en Vercel (ver `context`).

---
*Sincronizado: 2026-11-28 | Commits revisados: agents 0ededba, blog-w 40ec424, luminaw-page 552aafe, terracore-back c117868, terracore-front 447d3fe, terracore-page 3091ba0, okroot-back a4d0070, okroot-front 28918c7, okroot-page 6e567d2*
