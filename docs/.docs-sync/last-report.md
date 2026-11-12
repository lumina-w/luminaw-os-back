# Reporte de sync incremental 2026-11-12

## Docs
| Doc | Resultado |
|---|---|
| status | Actualizado y renombrado a `status-2026-11-12.md` (actividad de terracore-back #281/#282 y terracore-front #249, 3 pendientes nuevos, 5 ítems resueltos) |
| context, roadmap, product, git-flow, dev-agent | Sin cambios: los commits solo tocan código y docs de terracore, fuera de su alcance |

## Desincronizaciones
| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| status | Sin registro de estos cambios | Seguridad, billing Wompi y stock de lote en terracore | Actualizado |

## Inconsistencias en los repos (solo reporte)
- `_changes.md` fecha ad21fe2 el 2026-11-12; `git log` dice 2026-11-11. Se usó la de git.
- terracore-back: el flujo de cobro Wompi se construyó con HTTP simulado y no se ha probado contra Wompi (lo declara el propio commit). Requiere `WOMPI_INTEGRITY_SECRET`.
- terracore-front: `docs/roadmap-2026-10-19.md` cambió en el rango; no se leyó su diff, así que los pendientes de status que lo citan siguen sin re-verificar.

## Dudas para la usuaria
- El roadmap solo cubre blog-w, luminaw-page y agents; no se añadieron ítems de terracore. ¿Quieres incluirlos?
- No se verificó si #282 ya se promovió a stg/main.

## Generado por script

- Modo: incremental
- Docs asignados a Claude: context, status, roadmap, product, git-flow, dev-agent
- Docs generados por script: changelog-2026-11-12.md
