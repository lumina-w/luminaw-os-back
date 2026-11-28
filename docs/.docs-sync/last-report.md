# Reporte del sync incremental 2026-11-28

## Docs
| Doc | Resultado |
|---|---|
| status | Actualizado (`status-2026-11-28.md`): actividad de 7 repos, pendientes nuevos y cerrados, hallazgos, tag de agents |
| git-flow | Actualizado: runner persistente `okroot-vps`, despliegue de okroot sin SSH, okroot-front ya en el runner `lumina-w`, `v4` = `v4.14.2` |
| secrets-organizacion | Actualizado: okroot-back ya no referencia `HOSTINGER_SSH_KEY`; variables de repo `_PROD`/`_STG` |
| dev-agent | Actualizado: tag `v4.14.2` y `runner-label` de okroot-front |
| roadmap | Actualizado: fila de agents `v4.14.2` |
| context | Solo enlaces y fecha (renombrado por los enlaces a git-flow); contenido igual |
| product, design | Sin cambios (luminaw-page y blog-w no tuvieron commits) |
| business-model | Protegido, no tocado |

## Desincronizaciones
| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| secrets-organizacion | okroot-back usa `HOSTINGER_SSH_KEY` | Sus workflows ya no la referencian (despliegue en el VPS, sin SSH) | Corregido; falta confirmar si el secret sigue en el repo |
| git-flow, dev-agent | okroot-front sin `runner-label` | Sus `claude.yml` y `claude-code-review.yml` lo pasan | Corregido |
| git-flow, dev-agent | `v4` = `v4.14.1` | `v4` = `v4.14.2` (`0ededba`) | Corregido |
| status | Pendiente de `leads.sql` en terracore-page | terracore-page ya no tiene `api/` ni `supabase/` | Corregido |
| status | Docstring de reintentos y `supply_id` en la importación de lotes pendientes | El roadmap del repo los da por resueltos | Movidos a resueltos (docstring no releído en código) |

## Inconsistencias en los repos (solo reporte)
- agents: el README sigue sin listar `v4.8.0` a `v4.14.2` (dato del sync anterior, no releído).
- terracore-front: su roadmap (2026-11-15) aún dice que `Animal` no tiene sexo ni madre; terracore-back ya los tiene (`animals 0016`, `0018`).
- okroot-page: pide `GET /api/recipes/public/` y okroot-back no tiene esa ruta en `apps/recipes/urls.py`.
- okroot-back: `ops/deploy-front.sh` existe pero no estaba en la lista de archivos cambiados; no revisado su contenido.

## Dudas para la usuaria
1. Si el secret `HOSTINGER_SSH_KEY` de okroot-back sigue en el repo, ¿se puede retirar?
2. Si las variables de repo `_PROD`/`_STG` de okroot ya están cargadas (no verificable desde el código).
3. Estado de promoción a `stg`/`main` del descuento de dosis y del stock del lote (no verificable aquí).
4. No se verificó el contenido de los diffs de terracore-back y terracore-front más allá de los mensajes de commit, migraciones y roadmaps; el detalle de funciones queda en sus `docs/API.md`.

## Generado por script

- Modo: incremental
- Docs asignados a Claude: context, status, roadmap, product, design, git-flow, secrets-organizacion, dev-agent
- Docs generados por script: changelog-2026-11-28.md
