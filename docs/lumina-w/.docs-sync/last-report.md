# Reporte del sync de docs: Lúmina W (2026-12-06, auditoría completa)

Rango: desde los SHA del sync del 2026-12-05 (`_changes.md`) hasta agents `5376cfe`, blog-w `c6853fb`, luminaw-page `aca3860`, terracore-back `ea760d2`, terracore-front `abeda27`, terracore-page `68e01e9`, okroot-back `ed4188a`, okroot-front `e9684b3`, okroot-page `2eb0e65`. La mayoría de los commits son subidas de versión de los callers de `engineering-standards` (`v0.18.1` a `v0.27.0`).

## Docs

| Doc | Resultado |
|---|---|
| git-flow | Actualizado y renombrado a `git-flow-2026-12-06.md` |
| dev-agent | Actualizado y renombrado a `dev-agent-2026-12-06.md` |
| secrets-organizacion | Actualizado y renombrado a `secrets-organizacion-2026-12-06.md` |
| context | Actualizado y renombrado a `context-2026-12-06.md` |
| roadmap | Actualizado y renombrado a `roadmap-2026-12-06.md` (también se cambió la cita al archivo `infrastructure-2026-12-05.md` por el tipo `infrastructure`) |
| status | Actualizado y renombrado a `status-2026-12-06.md` |
| product | Sin cambios: el código de luminaw-page y blog-w no cambió (solo docs y workflows) |
| design | Sin cambios: sin cambios en estilos, `DESIGN.md` ni tokens desde el 2026-11-15 |
| commercial | Sin cambios (doc acotado): nada de lo que depende del código cambió |

## Desincronizaciones

| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| git-flow, dev-agent, context, secrets | 7 repos en `agents@v4` y blog-w en `engineering-standards@v0.12.0`; callers de IA en `@v4` | Los 8 en `engineering-standards@v0.27.0` y `agents@v5`, salvo la review de terracore-page (`@v4`) | Corregido |
| git-flow, dev-agent | `v5` = `v5.0.0` | `v5` = `v5.0.2` (`5376cfe`); `v5.0.1` y `v5.0.2` del 2026-12-06 (`allowed_bots`) | Agregado |
| git-flow, dev-agent | terracore-page en `["self-hosted", "build", "terracore"]`; review en 7 repos | `ubuntu-latest` desde el 2026-12-06; review en los 8 | Corregido |
| git-flow | Sección compartida idéntica en los 8 (`b3a0ebe`); Dependabot como bot | 5 repos con la copia `v0.18.1` (Renovate, scope `release`, promoción solo con todos los checks en verde) y 3 terracore con la vieja | Corregido |
| git-flow, secrets | Deploy de terracore-back por SSH desde `ubuntu-latest` | `deploy` de `cd-staging.yml` y `cd-production.yml` en `[terracore-vps]` con entry point por sudoers; sin job `test` en CD | Corregido |
| dev-agent | okroot-back con `make lint`/`make test` y `requirements/development.txt`; terracore-back con `base.txt` | okroot-back: `uv.lock` y los comandos que envuelve el `Makefile`; terracore-back: `requirements/dev.txt` con hashes | Corregido |
| roadmap, status | `docs/ROADMAP.md` de luminaw-page sin actualizar tras #42 | `fad92c8` lo actualizó (confirmación por Lumina OS, encargados, CSP; quita "guardar repetidos") | Corregido |
| status | Pendiente de mover callers en 7 repos; hallazgos resueltos (README de agents "5 repos", docs de `api/contact.ts`, Dependabot de okroot-page) | Hecho | Movido a "Resuelto" |

## Inconsistencias en los repos (solo reporte)

- `agents` README y `ROADMAP.md`: dicen que terracore-back sigue en `@v4`, pero en `dev` ya llama a `@v5`. No listan a terracore-page como caller de la review, aunque la llama en `@v4`.
- terracore-back y terracore-page siguen con `.github/dependabot.yml`, aunque la dueña decidió el 2026-12-06 que ningún repo lo use (`17c33a3` de okroot-page).
- terracore-back `docs/DEPLOYMENT.md`: la allowlist del grupo `terracore-deploy` solo nombra `cd-staging.yml` y `cd-production.yml`, pero `deploy-on-dispatch.yml` también corre en `[terracore-vps]`.
- terracore-back `CLAUDE.md` cita `engineering-standards@v0.14.0`; los callers están en `v0.27.0`.
- Los 3 terracore tienen la sección compartida vieja (`b3a0ebe`) y no tienen `.agents/agent-standard.md`.
- Siguen distintos entre repos: `commit-lint.yml` y `pr-title.yml` de terracore-back, y `delete-merged-branches.yml` de okroot-page (solo comillas).
- luminaw-page: `README.md` y `docs/ROADMAP.md` dicen que fuera de producción el formulario "shows its error on submit"; el código deshabilita el botón y muestra "El formulario no está disponible en este entorno.". La cabecera de `docs/ROADMAP.md` sigue en 2026-11-08.
- Siguen abiertos los hallazgos anteriores: `OS_API_URL`/`OS_CATALOG_TOKEN` sin uso, `--bg-page #fafafa` en `CLAUDE.md`/`README.md` de luminaw-page, "Cero sombras" en blog-w, `claude.yml` de blog-w sin `npm test`, `docs_repo: <proyecto>-docs` en los 8 callers.

## Dudas para la usuaria

1. Renovate: solo okroot-back tiene `renovate.json`. ¿Hay una config de organización que lo active en los demás, o falta agregarlo repo por repo?
2. La sección compartida `v0.18.1` suma el scope `release`, pero los callers usan `dev-standards-ref: v0.6.0`. ¿Ya lo acepta commitlint?
3. ¿Son públicos terracore-back, terracore-front, okroot-back y okroot-front? Corren en `ubuntu-latest`, y el README de `agents` dice que un repo privado necesita un runner self-hosted.
4. ¿La allowlist del grupo `terracore-deploy` sigue admitiendo `deploy-on-dispatch.yml`?

## Generado por script

- Modo: full
- Docs asignados a Claude: context, status, roadmap, product, design, git-flow, secrets-organizacion, dev-agent, commercial
- Docs generados por script: docs/lumina-w/changelog-2026-12-06.md
