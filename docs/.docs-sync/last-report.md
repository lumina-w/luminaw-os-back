# Reporte de sync 2026-11-14 (incremental)

## Docs
| Doc | Resultado |
|---|---|
| status | Actualizado, renombrado a `status-2026-11-14.md` (actividad de terracore-page #151, pendiente nuevo, pie) |
| context, roadmap, product, git-flow | Sin cambios: el único commit nuevo (terracore-page b69799f, página `/soporte/`) no los afecta |

## Desincronizaciones
| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| Ninguna | | | |

## Inconsistencias en los repos (solo reporte)
- terracore-page: el commit dice que la página usa los datos de las constantes compartidas, pero `soporte.astro` define el correo (`contact@luminaw.co`) como constante local; solo WhatsApp y teléfono salen de `src/utils/constants.ts`.

## Dudas
- La promesa de soporte prioritario Enterprise (24 h) en `/soporte/`: no pude verificarla contra un documento comercial. Se anotó como pendiente en status.

## Generado por script

- Modo: incremental
- Docs asignados a Claude: context, status, roadmap, product, git-flow
- Docs generados por script: changelog-2026-11-14.md
