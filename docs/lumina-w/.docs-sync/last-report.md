# Reporte del sync de docs (2026-12-07, incremental)

## Docs
- Actualizados (renombrados a `-2026-12-07`): `context`, `status`, `roadmap`, `git-flow`, `dev-agent`, `secrets-organizacion`.
- Sin cambios: `design` (nada en los repos lo afecta).

## Qué cambió
Los 8 repos de código y `agents` pasaron sus callers a `lumina-w/engineering-standards` (`v1.12.0` y `v1.13.0`) y los de IA a `lumina-w/agents@v5` (hoy `v5.0.5`, `8475acb`). Ya nadie llama `@v4`. `agents` v5.0.1 a v5.0.5: `allowed_bots` en dev y QA agent, fallo explicado si no se abre PR, PR resuelto y marcado listo aunque la corrida termine en rojo, la review de Claude se salta PRs de bots de dependencias. Todos adoptaron el estándar de rutas.

## Desincronizaciones
| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| context, git-flow, dev-agent, status, roadmap, secrets-organizacion | Callers en `agents@v4` o `engineering-standards@v0.12.0`; migración a `@v5` pendiente | Todos en `engineering-standards@v1.12.0/v1.13.0` y `agents@v5` | Corregido |
| context, status | luminaw-page 10 workflows, blog-w 11 | 15 y 16 archivos en `.github/workflows` | Corregido |

## Inconsistencias en los repos
- Los 8 repos mezclan `engineering-standards@v1.12.0` y `@v1.13.0` en los callers.
- La tabla de actividad de `status` y el conteo de otras cifras del producto no se revisaron en este sync incremental.

## Dudas para la usuaria
- `v4` ya no tiene callers: ¿se puede descongelar o retirar? No verificado.
- Los secrets `PROMOTE_TOKEN` y demás no se re-auditaron en este sync.

## Generado por script

- Modo: incremental
- Docs asignados a Claude: context, status, roadmap, design, git-flow, secrets-organizacion, dev-agent
- Docs generados por script: docs/lumina-w/changelog-2026-12-07.md, docs/lumina-w/checkpoint-2026-12-07.md
