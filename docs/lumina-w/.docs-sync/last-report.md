# Reporte del sync de docs (incremental, 2026-12-09)

## Docs actualizados
- `git-flow` (ahora `git-flow-2026-12-09.md`): callers de `engineering-standards` en `v1.15.8` (8 repos y `agents`), `agents` `v5.0.7` y `v6.0.0`, roadmaps movidos a `docs/roadmap.md`.
- `dev-agent` (`dev-agent-2026-12-09.md`): `v6.0.0` (cambio incompatible `0490c17`), nuevo secret `AGENTS_APP_PRIVATE_KEY` y variable `AGENTS_APP_CLIENT_ID`, tabla de tags.
- `secrets-organizacion` (`secrets-organizacion-2026-12-09.md`): fila de `AGENTS_APP_PRIVATE_KEY`; referencia `@v1.15.8`.
- `context` (`context-2026-12-09.md`): rutas de roadmap de luminaw-page y blog-w.
- `status` (`status-2026-12-09.md`): resumen de la actividad del sync.

## Sin cambios
- `product`, `commercial`: ningún cambio de luminaw-page ni de los demás repos los afecta (luminaw-page solo cambió CI y su roadmap). La API comercial/catálogo nueva de terracore-back es documentación de producto en `docs/products/terracore/`, fuera de esta carpeta.

## Desincronizaciones
| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| dev-agent, git-flow | `v5` vigente | `agents` publicó `v6.0.0` el 2026-12-09; los 8 callers de `dev` siguen en `@v5` | Actualizado; migración a `v6` pendiente |
| git-flow | Callers en `v1.15.4`/`v1.15.5` | Todos en `v1.15.8` | Actualizado |
| secrets-organizacion | Sin `AGENTS_APP_PRIVATE_KEY` | `dev-agent.yml` `v6` lo exige | Fila agregada |
| context | `docs/ROADMAP.md` / `ROADMAP.md` | `docs/roadmap.md` | Actualizado |

## Inconsistencias en los repos (solo reportar)
- `docs-sync.config.yml` lista el tipo `roadmap` como gestionado, pero esta corrida no lo incluye y no existe archivo `roadmap-*.md` en la carpeta.
- terracore-front conserva `docs/roadmap-2026-10-19.md` junto a `docs/roadmap.md` (según la lista de cambios).

## Dudas para la usuaria
- ¿Se migran los 8 callers de IA a `agents@v6`? Requiere `AGENTS_APP_PRIVATE_KEY` y `AGENTS_APP_CLIENT_ID` en la organización; no pude verificar que existan.
- No verificado: a qué tag (`v5.0.6` o `v5.0.7`) pertenecen `9653c14` y `7040b67`.

## Generado por script

- Modo: incremental
- Docs asignados a Claude: context, status, product, git-flow, secrets-organizacion, dev-agent, commercial
- Docs generados por script: docs/lumina-w/changelog-2026-12-09.md, docs/lumina-w/checkpoint-2026-12-09.md
