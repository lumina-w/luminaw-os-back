# Reporte del sync: 2026-11-15 (auditoría completa)

Sin commits nuevos en los 9 repos fuente. La auditoría encontró que varios docs llevaban semanas desactualizados: el sync completo del 2026-11-08 los renombró sin cambiar el contenido (R100), así que `context`, `product`, `design` y `secrets-organizacion` seguían describiendo el estado del 2026-09-24/26.

## Docs

| Doc | Resultado |
|---|---|
| context | Actualizado (`context-2026-11-15.md`) |
| status | Actualizado |
| roadmap | Actualizado |
| product | Actualizado |
| design | Actualizado |
| git-flow | Actualizado |
| secrets-organizacion | Actualizado |
| dev-agent | Actualizado |
| business-model | Protegido, sin tocar. Sigue como placeholder; ningún código lo contradice |

## Desincronizaciones corregidas

| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| context, product | luminaw-page notifica por Resend (`RESEND_API_KEY`) | Brevo desde #22 (`3ba75da`, 2026-09-29), `BREVO_API_KEY` | Corregido |
| product | Producto "Root", `soon`, `wavival.dev/root`; 6 rutas | OKroot `live` en `okroot.co`; páginas nuevas `/contacto` y `/en/contact` con Calendly (#21) | Corregido |
| context, product, design, status | blog-w: login solo OAuth e invitación, 6 páginas, 6 API, 10 modelos y 2 migraciones, 8 componentes, sin tests, Poppins y Raleway | Correo y contraseña más Google, GitHub y LinkedIn; es/en; 20 páginas, 12 API, 12 modelos y 7 migraciones, 48 componentes, 28 tests con Vitest; Cabinet Grotesk y Switzer, radios 0/2/4 | Reescrito |
| status, roadmap | Pendientes de blog-w tomados de `.claude/CHECKPOINT.md` | El checkpoint se borró el 2026-10-01 (`ee1f6b5`); los pendientes están en `docs/DEPLOY.md` y `ROADMAP.md` | Reemplazado |
| roadmap | Fases de blog-w "en progreso" y "planeada"; README de luminaw-page con "Roadmap / known gaps" | Fases 1 y 2 hechas; luminaw-page tiene `docs/ROADMAP.md` | Reescrito |
| git-flow | 7 repos con copia local de commitlint y 14 scopes | Los 8 extienden `@lumina-w/dev-standards/commitlint` (7 con `dev-standards-ref: v0.6.0`); 15 scopes con `billing` | Corregido |
| git-flow, secrets | gitleaks y `GITLEAKS_LICENSE` solo en terracore-back y terracore-front; `DEV_STANDARDS_DEPLOY_KEY` solo en terracore-back | Los 8 los referencian | Corregido |
| git-flow | okroot publica con `shared-cd-docker-publish.yml`; `shared-ci-*` sin callers | okroot usa jobs propios; ese workflow solo lo llama `cd-production.yml` de terracore-front; terracore llama `shared-ci-django`, `shared-ci-vite-react`, `shared-ci-astro` y lighthouse; blog-w llama `shared-release` | Corregido |
| git-flow, dev-agent, status | `v4` = `v4.11.0` o `v4.14.0` | `v4` = `v4.14.1` (`d52d885`) | Corregido |
| dev-agent, git-flow | Los 8 callers pasan `runner-label` | okroot-front no lo pasa: `claude.yml` y `claude-code-review.yml` corren en `ubuntu-latest` | Corregido |
| secrets-organizacion | Sin `BRANCH_PROTECTION_TOKEN`, `HOSTINGER_SSH_KEY` de okroot-back ni `OKROOT_BACK_DISPATCH_TOKEN` | Están referenciados (el primero aún no se ha creado, según el README de `agents`) | Agregados |
| status | Hallazgos abiertos: `.commitlintrc` distinto, scope `billing` en terracore-front, README de blog-w con agents v4.3.0 | Ya resueltos en `dev` | Pasados a resueltos |

## Inconsistencias en los repos (solo reporte)

- blog-w: `claude.yml` no tiene `npm test` en `verify_commands`, aunque `CLAUDE.md` y CI lo exigen.
- blog-w: `DESIGN.md` dice "Cero sombras", pero `globals.css` tiene sombras de elevación (líneas 831 y 1677).
- luminaw-page: `/contacto` incrusta Calendly, pero las páginas de privacidad y cookies no lo nombran.
- luminaw-page: `CLAUDE.md` y `README.md` siguen con `--bg-page #fafafa`; `DESIGN.md` sigue con tres tokens viejos y el video de TerraCore.
- agents: el README sigue en `v4.7.0` y su tabla "Who calls what" es del 2026-09-25 (gitleaks, docker publish, `shared-ci-*`, release).
- 8 repos: la sección compartida dice que `commit-lint.yml` y `pr-title.yml` son idénticos byte a byte; los de terracore-back difieren.

## Dudas para la usuaria

1. ¿La política de acceso de `GITLEAKS_LICENSE` y `DEV_STANDARDS_DEPLOY_KEY` ya cubre los 8 repos? El último registro (2026-09-23) cubría 2 para gitleaks.
2. ¿blog.luminaw.co ya funciona en producción (variables, OAuth, Brevo) y se lanzó el release 1.0.0? No se puede verificar desde los repos.
3. ¿Ya se creó `BRANCH_PROTECTION_TOKEN`?

## Generado por script

- Modo: full
- Docs asignados a Claude: context, status, roadmap, product, design, git-flow, secrets-organizacion, dev-agent
- Docs generados por script: ninguno
