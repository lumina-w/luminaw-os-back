# Secrets de GitHub a nivel de organización

> Vive en `lumina-w/luminaw-docs` (aplica a toda la organización).

> Última actualización: 2026-09-24. Niveles (organización o repositorio) verificados el 2026-09-18 con `gh secret list` y la visibilidad de los de organización tomada de la configuración el 2026-09-23. En este sync solo se verificó qué workflows los **referencian** (rama `dev` de cada repo y `main` de `agents`), no su nivel ni su existencia.

Registro de los secrets de GitHub Actions que viven en la organización
`lumina-w` y no en cada repo. Aquí solo van **nombres y ubicación**, nunca
valores.

## Secrets de organización

| Secret | Visibilidad (2026-09-23) | Lo referencian hoy | Notas |
|---|---|---|---|
| `CLAUDE_CODE_OAUTH_TOKEN` | Todos los repos | `agents/dev-agent.yml` (los 8 `claude.yml`, `secrets: inherit`), `agents/shared-claude-code-review.yml` (5 callers: okroot-back, okroot-front, okroot-page, blog-w, luminaw-page) y `agents/docs-sync.yml` | Token de la suscripción de Claude |
| `DOCS_SOURCES_READ_TOKEN` | 11 repos (8 de código + 3 `*-docs`) | `agents/docs-sync.yml` (obligatorio, lee los repos fuente) y `agents/dev-agent.yml` (opcional, clona `<proyecto>-docs` en solo lectura) | Fine-grained PAT, Contents: Read-only, sobre los repos de código, `agents` y los 3 `*-docs` (README de `agents`). Rotar antes de que expire |
| `PROMOTE_TOKEN` | 8 repos de código | `agents/automerge-dev.yml` (obligatorio), `agents/shared-promote-dev-to-stg.yml` (obligatorio) y `agents/dev-agent.yml` (opcional: commitea el checkpoint y marca el PR como listo) | PAT o App token: con el `GITHUB_TOKEN` el push a `dev` no dispararía workflows. Sin él, los PRs del dev agent quedan en draft |
| `GITLEAKS_LICENSE` | 2 repos (terracore-back, terracore-front) | `ci.yml` de terracore-back y terracore-front, que lo pasan a `agents/shared-gitleaks.yml` | Ver sección abajo |
| `GOOGLE_SERVICE_ACCOUNT_KEY` | 3 repos `*-docs` | Ningún workflow | Lo usaba el espejo a Drive de `docs-sync.yml`, retirado el 2026-09-23 (agents `b849a61`, tag `v4.2.0`). No verificado si el secret sigue existiendo |

Eliminado el 2026-09-23: `GH_READ_TOKEN` (solo lo usaba el sync viejo a Drive de terracore-back, retirado en el PR #170).

Incidente 2026-09-23: `GOOGLE_SERVICE_ACCOUNT_KEY` de organización se borró por una indicación errónea y se recreó el mismo día con la cuenta de servicio `projects-docs-sync@lumina-w.iam.gserviceaccount.com` (proyecto de GCP `lumina-w`). El mismo día se retiró el espejo a Drive, así que hoy no lo consume nada.

## Secret de nivel no verificado

| Secret | Lo referencian | Uso |
|---|---|---|
| `DEV_STANDARDS_DEPLOY_KEY` | `commit-lint.yml` y `pr-title.yml` de terracore-back (PR #184), que lo pasan a `agents/shared-commitlint.yml` y `agents/shared-pr-title.yml` | Deploy key de solo lectura para instalar el paquete privado `@lumina-w/dev-standards` por `git+ssh` (solo con `install-dependencies: true`). No verificado si vive en la organización o en el repo |

## GITLEAKS_LICENSE

| Campo | Valor |
|---|---|
| Nivel | Organización `lumina-w` (no repositorio) |
| Repos que lo heredan | `terracore-back`, `terracore-front` |
| Lo consume | Job `gitleaks` de `.github/workflows/ci.yml` en ambos repos, que llama a `agents/shared-gitleaks.yml@v4` y le pasa `secrets.GITLEAKS_LICENSE` |
| Estado | **Confirmado**, 2026-09-18 |

### Por qué existe

`gitleaks/gitleaks-action@v3` exige una licencia cuando el repo pertenece a
una organización. Sin ella el job `Secret scan (gitleaks)` falla en cada PR.
Al definirlo una sola vez en la organización, los dos repos lo reciben sin
duplicarlo y rotarlo es un único cambio.

Según el README de `agents` y el comentario en `terracore-front/.github/workflows/ci.yml`,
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

Viven a nivel de repositorio (nivel verificado 2026-09-18 con `gh secret list`; referencias verificadas en `dev` el 2026-09-24).

| Repo | Secret | Uso |
|---|---|---|
| terracore-back | `HOSTINGER_SSH_KEY` | Deploy SSH a producción (`cd-production.yml`). `deploy-on-dispatch.yml` corre en runners self-hosted y no usa secrets |
| terracore-back | `HOSTINGER_SSH_KEY_STG` | Deploy SSH a staging (`cd-staging.yml`) |
| terracore-front | `TERRACORE_BACK_DISPATCH_TOKEN` | `repository_dispatch` hacia terracore-back tras publicar imagen (`cd-staging.yml`, `cd-production.yml`) |
| terracore-front | `VITE_API_URL`, `VITE_GOOGLE_OAUTH_CLIENT_ID`, `VITE_WOMPI_PUBLIC_KEY`, `VITE_WOMPI_BASE_URL` | Build args de la imagen en GHCR (`cd-staging.yml`, `cd-production.yml`) |

okroot-back y okroot-front publican sus imágenes con `agents/shared-cd-docker-publish.yml`, que acepta los secrets opcionales `BUILD_ARGS` y `DISPATCH_TOKEN`. Sus callers en `dev` no le pasan ninguno.

---
*Sincronizado: 2026-09-24 | Commits revisados: agents ff97ba2, blog-w 789d0d5, luminaw-page 0557a99, terracore-back b683d41, terracore-front 34fc9a5, terracore-page dffd129, okroot-back ee73ae0, okroot-front 677e2d6, okroot-page f304686*
