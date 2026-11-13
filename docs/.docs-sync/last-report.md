# Reporte de sync (incremental, 2026-11-13)

## Docs
| Doc | Resultado |
|---|---|
| status | Actualizado y renombrado a `status-2026-11-13.md` |
| context, roadmap, product, git-flow, dev-agent | Sin cambios (los commits son contenido de posts en blog-w y código de terracore-back y terracore-front; no tocan estos docs) |
| changelog, checkpoint, business-model | No editados |

## Desincronizaciones
| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| status | Pendiente "reingresar 3 posts" de blog-w | `content/posts` tiene 10 posts por idioma y hay `prisma/import-posts.mjs` | Anotado como "no verificado" si ya se importaron |
| status | Pendiente de stock de lote sin dosis | back#283 y front#250 agregan descuento de dosis por el servidor | Pendientes nuevos agregados |

## Inconsistencias en los repos (solo reporte)
- terracore-front: para el admin de una cuenta cancelada, `BlockedScreen` impide llegar a "Exportar CSV" (decisión de producto abierta según su `CLAUDE.md`).
- blog-w: #88 revierte "cuatro posts sobre el blog" que #85 había agregado, pero los diffs muestran que esos posts siguen en el rango (p. ej. `blog-w-design-system.md`); no se verificó cuáles quedaron.

## Dudas
- ¿Los posts de blog-w ya se importaron a la base de producción?
- ¿Se promovió ya la pareja back/front del descuento de dosis?

## Generado por script

- Modo: incremental
- Docs asignados a Claude: context, status, roadmap, product, git-flow, dev-agent
- Docs generados por script: changelog-2026-11-13.md
