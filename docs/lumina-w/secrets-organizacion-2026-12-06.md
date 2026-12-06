# Secrets de GitHub a nivel de organización

> Vive en `luminaw-os-back` (`docs/lumina-w/`) desde el 2026-12-04; antes en `lumina-w/luminaw-docs`. Aplica a toda la organización.

> Última actualización: 2026-12-06. Niveles (organización o repositorio) verificados el 2026-09-18 con `gh secret list` y la visibilidad de los de organización tomada de la configuración el 2026-09-23. En este sync solo se verificó qué workflows los **referencian** (`grep secrets.` sobre la rama `dev` de cada repo y `main` de `agents`), no su nivel, su visibilidad actual ni su existencia.

Registro de los secrets de GitHub Actions que viven en la organización
`lumina-w` y no en cada repo. Aquí solo van **nombres y ubicación**, nunca
valores.

## Secrets de organización

| Secret | Visibilidad (2026-09-23) | Lo referencian hoy | Notas |
|---|---|---|---|
| `CLAUDE_CODE_OAUTH_TOKEN` | Todos los repos | `agents/dev-agent.yml` (los 8 `claude.yml`, `secrets: inherit`), `agents/shared-claude-code-review.yml` (los 8 repos de código; terracore-back, terracore-front y terracore-page lo agregaron el 2026-12-04), `agents/qa-agent.yml` (obligatorio; ningún repo fuente lo llama) y `agents/docs-sync.yml` (caller en `luminaw-os-back`) | Token de la suscripción de Claude |
| `DOCS_SOURCES_READ_TOKEN` | 11 repos (8 de código + 3 `*-docs`) en 2026-09-23; si ya incluye `luminaw-os-back`, que hoy llama a `docs-sync.yml`: no verificado | `agents/docs-sync.yml` (obligatorio, lee los repos fuente), `agents/dev-agent.yml` y `agents/qa-agent.yml` (opcional: clonan `<proyecto>-docs` y `engineering-standards` en solo lectura; sin él, `engineering-standards` se intenta clonar de forma anónima) | Fine-grained PAT, Contents: Read-only, sobre los repos de código, `agents` y los `*-docs` (README de `agents`). Si cubre `engineering-standards`: no verificado. Rotar antes de que expire |
| `PROMOTE_TOKEN` | 8 repos de código | `automerge-dev.yml` y `shared-promote-dev-to-stg.yml` (obligatorio; desde `engineering-standards@v0.27.0` en los 8), `agents/dev-agent.yml` (opcional: commitea el checkpoint y marca el PR como listo), `agents/qa-agent.yml` (recomendado: abre el issue de bug como persona), `agents/docs-sync.yml` (necesario en la práctica: abre el PR del sync) y `automerge.yml`/`release.yml` de `agents` (mergea y publica en `main`) | PAT o App token: con el `GITHUB_TOKEN` el push a `dev` no dispararía workflows. Sin él, los PRs del dev agent quedan en draft. Al 2026-12-06 es el PAT de la usuaria; moverlo fuera de él está pendiente (`ROADMAP` de `engineering-standards`, ver `git-flow`, "Identidad de GitHub y merges") |
| `GITLEAKS_LICENSE` | 2 repos (terracore-back, terracore-front) | `ci.yml` de los 8 repos de código, que lo pasan a `shared-gitleaks.yml` (`engineering-standards@v0.27.0` en los 8). Los otros 6 lo agregaron entre el 2026-09-29 y el 2026-09-30 (por ejemplo luminaw-page #23, blog-w #42, okroot-back #53) | La visibilidad registrada cubre solo 2 repos: si ya se amplió a los 8, no verificado. Ver sección abajo |
| `BRANCH_PROTECTION_TOKEN` | No verificado | `repo-sync.yml`, que el 2026-12-05 se movió de `agents` a `engineering-standards` (no es fuente de este sync) | Según el README de `agents` del 2026-11-28: fine-grained PAT con Administration: write y Contents: read sobre los repos de `repo-sync.config.yml`, más Contents: read sobre `dev-standards`; nadie lo había creado. El README actual de `agents` ya no lo menciona. Al 2026-12-06 es el PAT de la usuaria (según luminaw-a7); moverlo fuera de él está pendiente (`ROADMAP` de `engineering-standards`) |
| `GOOGLE_SERVICE_ACCOUNT_KEY` | 3 repos `*-docs` | Ningún workflow | Lo usaba el espejo a Drive de `docs-sync.yml`, retirado el 2026-09-23 (agents `b849a61`, tag `v4.2.0`). No verificado si el secret sigue existiendo |

Eliminado el 2026-09-23: `GH_READ_TOKEN` (solo lo usaba el sync viejo a Drive de terracore-back, retirado en el PR #170).

Incidente 2026-09-23: `GOOGLE_SERVICE_ACCOUNT_KEY` de organización se borró por una indicación errónea y se recreó el mismo día con la cuenta de servicio `projects-docs-sync@lumina-w.iam.gserviceaccount.com` (proyecto de GCP `lumina-w`). El mismo día se retiró el espejo a Drive, así que hoy no lo consume nada.

## Secrets y variables de nivel no verificado

| Secret | Lo referencian | Uso |
|---|---|---|
| `NPM_PACKAGES_TOKEN` | `agents/dev-agent.yml` (desde `v4.16.0`) y `agents/qa-agent.yml`, ambos opcionales; ningún caller de los 8 lo pasa por nombre, pero todos usan `secrets: inherit` | Autentica la instalación de paquetes privados `@lumina-w` en GitHub Packages; sin él, los agentes usan el `GITHUB_TOKEN` del workflow (`packages: read`). Si existe y a qué nivel: no verificado |
| `DEV_STANDARDS_DEPLOY_KEY` | `commit-lint.yml` y `pr-title.yml` de los 8 repos de código, que lo pasan a `shared-commitlint.yml` y `shared-pr-title.yml` | Deploy key de solo lectura del repo privado `@lumina-w/dev-standards`. terracore-back la usa con `install-dependencies: true` (`npm ci` por `git+ssh`); los otros 7, con `dev-standards-ref: v0.6.0` (clon aparte). Como la usan los 8, lo probable es que viva en la organización, pero no verificado |

Variable de organización (no es secret): `AGENT_TRUSTED_BOTS`, logins de bots separados por coma que `dev-agent.yml` y `qa-agent.yml` aceptan como disparadores (README de `agents`: la GitHub App de Lumina OS); desde `v5.0.2` también se pasa a `claude-code-action` como `allowed_bots`. Si está cargada: no verificado.

## GITLEAKS_LICENSE

| Campo | Valor |
|---|---|
| Nivel | Organización `lumina-w` (no repositorio) |
| Repos que lo heredan | `terracore-back`, `terracore-front` (2026-09-18). Los otros 6 lo referencian desde el 2026-09-29/30: si la política de acceso los incluye, no verificado |
| Lo consume | Job `gitleaks` de `.github/workflows/ci.yml` en los 8 repos de código, que llama a `shared-gitleaks.yml` (`lumina-w/engineering-standards@v0.27.0` en los 8) y le pasa `secrets.GITLEAKS_LICENSE` |
| Estado | **Confirmado** para terracore-back y terracore-front, 2026-09-18 |

### Por qué existe

`gitleaks/gitleaks-action@v3` exige una licencia cuando el repo pertenece a
una organización. Sin ella el job `Secret scan (gitleaks)` falla en cada PR.
Al definirlo una sola vez en la organización, los repos lo reciben sin
duplicarlo y rotarlo es un único cambio.

Según el README de `agents`,
también tiene que existir en el almacén de secrets de **Dependabot**: los
workflows disparados por Dependabot no reciben los secrets de Actions. No
verificado si ya existe ahí. Desde la decisión del 2026-12-06 (ningún repo usa
Dependabot, ver `git-flow`) solo aplica mientras terracore-back y
terracore-page conserven su `.github/dependabot.yml`.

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

Viven a nivel de repositorio (nivel verificado 2026-09-18 con `gh secret list` para los de terracore; referencias verificadas en `dev` el 2026-12-05).

| Repo | Secret | Uso |
|---|---|---|
| terracore-front | `TERRACORE_BACK_DISPATCH_TOKEN` | `repository_dispatch` hacia terracore-back tras publicar imagen (`cd-staging.yml`; en `cd-production.yml` como `DISPATCH_TOKEN` de `shared-cd-docker-publish.yml`) |
| terracore-front | `VITE_API_URL`, `VITE_GOOGLE_OAUTH_CLIENT_ID`, `VITE_WOMPI_PUBLIC_KEY`, `VITE_WOMPI_BASE_URL` | Build args de la imagen en GHCR (`cd-staging.yml`, y en `cd-production.yml` como `BUILD_ARGS` de `shared-cd-docker-publish.yml`) |
| okroot-back | Ninguno propio de despliegue | Desde el 2026-11-17/18 ya no referencia `HOSTINGER_SSH_KEY`: `cd-production.yml` y `deploy-on-dispatch.yml` despliegan en el propio VPS desde el runner `[okroot-vps]`, sin salto SSH. Desde #81 (2026-12-02) la imagen se construye en `ubuntu-latest` y el deploy entra a GHCR solo con el `GITHUB_TOKEN` del job (`packages: read`), sin credencial persistente en el VPS. The repo holds no `HOSTINGER_SSH_KEY` (checked 2026-12-06) |
| terracore-back | Ninguno propio de despliegue por SSH | Desde `0810fb4` (2026-12-05) el `deploy` de `cd-staging.yml` y `cd-production.yml` corre en el runner `[terracore-vps]` y ya no referencia `HOSTINGER_SSH_KEY_STG` ni la llave de producción (`appleboy/ssh-action` retirado). El `GITHUB_TOKEN` del job es el que sube la imagen a GHCR (job `image`) y el que usa `deploy-on-dispatch.yml` para bajarla |
| okroot-front | `OKROOT_BACK_DISPATCH_TOKEN` | `repository_dispatch` hacia okroot-back tras publicar imagen (`cd-production.yml`); el job `verify` falla si `DEPLOY_ENABLED` es `true` y el secret está vacío. Nivel no verificado |

`shared-cd-docker-publish.yml` (hoy en `engineering-standards`; terracore-front lo llama en `@v0.27.0`) acepta los secrets opcionales `BUILD_ARGS` y `DISPATCH_TOKEN`; solo lo llama `cd-production.yml` de terracore-front. okroot-back y okroot-front publican con jobs propios desde el 2026-09-29 (#50 y #51).
Variables de repositorio (no son secrets): okroot-back y okroot-front leen la configuración de despliegue de variables con sufijo `_PROD` o `_STG` según la rama (`main` o `stg`), en vez de entornos de GitHub, porque los entornos y los secrets de organización no llegan a repos privados en el plan Free (comentario en `cd-production.yml`). Nombres: okroot-back `DEPLOY_ENABLED_*`, `OKROOT_REPO_PATH_*`, `OKROOT_ENV_FILE_*`, `COMPOSE_PROJECT_NAME_*`; okroot-front `VITE_API_BASE_URL_*`, `VITE_GOOGLE_CLIENT_ID_*`, `DEPLOY_ENABLED_*`. Si están cargadas: no verificado.

Referencias en `dev` el 2026-12-06 (`grep secrets.`): blog-w, luminaw-page, terracore-page y okroot-page: `CLAUDE_CODE_OAUTH_TOKEN`, `DEV_STANDARDS_DEPLOY_KEY`, `GITLEAKS_LICENSE`, `PROMOTE_TOKEN`; terracore-back y okroot-back, lo mismo más `GITHUB_TOKEN`; terracore-front y okroot-front, además sus secrets de despliegue de la tabla anterior. En `agents`: `CLAUDE_CODE_OAUTH_TOKEN`, `DOCS_SOURCES_READ_TOKEN`, `NPM_PACKAGES_TOKEN`, `PROMOTE_TOKEN` y la variable `AGENT_TRUSTED_BOTS`. terracore-page no pasa ningún secret por nombre a su dev agent: usa `secrets: inherit`.

blog-w y luminaw-page no referencian secrets propios en sus workflows: sus variables de aplicación viven en Vercel (ver `context`). Desde el 2026-12-05 luminaw-page ya no usa `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `BREVO_API_KEY`, `CONTACT_TO` ni `CONTACT_FROM`, y okroot-page ya no usa `SUPABASE_URL` ni `SUPABASE_SERVICE_ROLE_KEY`: sus formularios mandan los leads a Lumina OS (ver `product`). Si esas variables siguen cargadas en Vercel: no verificado (candidatas a retirar).

---
*Sincronizado: 2026-12-06 | Commits revisados: agents 5376cfe, blog-w c6853fb, luminaw-page aca3860, terracore-back ea760d2, terracore-front abeda27, terracore-page 68e01e9, okroot-back ed4188a, okroot-front e9684b3, okroot-page 2eb0e65*
