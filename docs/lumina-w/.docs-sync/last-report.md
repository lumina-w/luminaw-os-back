# Reporte de sync (incremental, 2026-12-11)

## Docs actualizados
- `status`: actividad del sync (catálogo e API comercial de terracore-back, `engineering-standards` `v1.15.8`, roadmaps movidos a `docs/roadmap.md`); el pendiente del catálogo central pasa a "en avance".
- `dev-agent`: `agents` `v5.0.6`, `v5.0.7`, `v6.0.0` (token de la App `luminaw-agents`) y `v6.1.0` (`docs_path`).
- `git-flow`: callers de flujo en `v1.15.8`, releases de `agents`.

## Sin cambios
`context`, `product`, `secrets-organizacion`, `commercial`: ningún cambio del sync los afecta de forma verificable.

## Desincronizaciones
| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| `status` | Catálogo central "planeado, sin fecha" | terracore-back ya sirve `/internal/catalog/v1/` y `/internal/commercial/v1/` | Actualizado |
| `status` | Referencias a `docs/ROADMAP.md` | Todos los repos usan `docs/roadmap.md` | Nota añadida en la actividad |
| `dev-agent` | Vigente `v5` | `agents` publicó `v6.1.0` | Actualizado; callers siguen en `v5` |

## Inconsistencias en los repos (solo reportar)
- `agents` v6 exige `AGENTS_APP_PRIVATE_KEY` y `AGENTS_APP_CLIENT_ID`; los callers siguen en `@v5`.
- `okroot-front` y `okroot-page`: no se verificó su avance del catálogo central.

## Dudas para la usuaria
- Existen ya el secreto y la variable de la App `luminaw-agents` en la organización? Sin eso no se puede migrar a `agents@v6`.
- `secrets-organizacion` no menciona `AGENTS_APP_PRIVATE_KEY`; no lo edité por no poder verificar el secreto en la organización.

## Generado por script

- Modo: incremental
- Docs asignados a Claude: context, status, product, git-flow, secrets-organizacion, dev-agent, commercial
- Docs generados por script: docs/lumina-w/changelog-2026-12-11.md, docs/lumina-w/checkpoint-2026-12-11.md
