# Reporte de sync de docs de TerraCore (2026-12-12, incremental)

Rangos: back `ac9157e..bbd7d7d`, front `413d810..27fff86`, page `0d20e4b..f72a3b3`.

## Docs

| Doc | Estado |
|---|---|
| context | Actualizado: apps `commercial` y `catalog` (módulos), tareas de Celery beat nuevas, `WompiEvent`, precio acordado y borrado de datos, `engineering-standards` `v1.15.8` |
| status | Actualizado: sección "Integrado en `dev` del 2026-12-07 al 2026-12-11" y tres pendientes nuevos. Conteos del resumen no recalculados (modo incremental) |
| data-model | Actualizado: campos nuevos de `Tenant`, `Payment.currency` y `PROTECT`, `WompiEvent`, entidades de `catalog` y `commercial`, migraciones del 2026-12-09 |
| product | Actualizado: Cobro (precio acordado de Enterprise, eventos de Wompi, borrado de datos de un cliente que pagó) |
| rollback-main | Actualizado: `v1.15.8` y las migraciones del 2026-12-09 en la sección de base de datos |
| commercial | Sin cambios: nada del código contradice la oferta ni cambia funcionalidades por plan |

## Desincronizaciones

| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| context, rollback-main | `engineering-standards` `@v1.15.7` | `@v1.15.8` en los tres repos | Corregido |
| rollback-main | Las migraciones no usan `db_default` | `core/0016_tenant_updated_at` lo usa | Corregido |
| roadmap del back (referenciado) | `docs/ROADMAP.md` | `docs/roadmap.md` en los tres repos | Sin efecto en estos docs (citan `roadmap` por tipo) |

## Inconsistencias en los repos (solo reporte)

- `docs/API.md` del back (sección "Internal commercial API") cita `commercial-model.md` para la fórmula del MRR; no está en los repos leídos.
- Los consumidores del catálogo (landing, guía, app) siguen con su copia de planes, precios y preguntas frecuentes según el `roadmap` del back; los precios publicados pueden divergir de `PLAN_AMOUNTS_CENTS` hasta que lean `/api/v1/public/*`.
- El front y la landing no cambiaron en funcionalidad (solo CI, dependencias y roadmap).

## Dudas para la usuaria

- ¿Cuándo se activan `INTERNAL_COMMERCIAL_API_ENABLED` y `INTERNAL_CATALOG_API_ENABLED` en stg y producción? El estado real del VPS es No verificado.
- ¿Se cargó ya el precio acordado (`custom_price_cents`) de algún cliente Enterprise?
- Los conteos del resumen de `status` (commits, migraciones, tests) quedan de la auditoría del 2026-12-06; se recalculan en el próximo sync completo.

## Generado por script

- Modo: incremental
- Docs asignados a Claude: context, status, data-model, product, rollback-main, commercial
- Docs generados por script: docs/products/terracore/changelog-2026-12-12.md, docs/products/terracore/checkpoint-2026-12-12.md
