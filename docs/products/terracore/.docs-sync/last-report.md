# Reporte de sync 2026-12-09 (incremental)

Rango: terracore-back `ac9157e..cca3bb1`, terracore-front `413d810..e47590a`, terracore-page `0d20e4b..f72a3b3`. Front y page solo traen CI, roadmap y dependencias: sin efecto en los docs.

## Docs actualizados
- `context`: módulos nuevos (API comercial interna y catálogo) y dos tareas programadas.
- `data-model`: campos de `Tenant` y `Payment`, `WompiEvent`, tablas de `commercial` y `catalog`, migraciones del 2026-12-09.
- `status`: bloque "Integrado en `dev` el 2026-12-09" y pendiente de verificar el estado de las APIs internas en stg y main.
- `product`: precio acordado de Enterprise y validación de eventos Wompi.
- `rollback-main`: corregida la nota "estas migraciones no usan `db_default`" (`core` `0016` sí lo usa) y notas de las migraciones nuevas.
- `commercial`: solo la nota del `[PENDIENTE]` de precio de Enterprise (precio acordado por tenant) y pie de sync.

## Desincronizaciones
| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| rollback-main | Las migraciones no usan `db_default` | `core/0016_tenant_updated_at` usa `db_default=Now()` | Corregido |
| commercial | Enterprise se cobra a COP $10.000.000 | Igual de lista, pero `Tenant.custom_price_cents` permite precio acordado | `[PENDIENTE]` ampliado, precio no tocado |

## Inconsistencias en los repos
- Ninguna nueva detectada. Nota: otros docs de la carpeta (changelog, checkpoint, README) citan archivos por nombre con fecha anterior; no se tocaron.

## Dudas para la usuaria
- ¿Se activarán `INTERNAL_COMMERCIAL_API_ENABLED` e `INTERNAL_CATALOG_API_ENABLED` en stg y producción? No verificado en los repos.
- El precio de Enterprise sigue pendiente de decisión (`[PENDIENTE]` en `commercial`).
- Limitación: `_changes.md` trae solo lista de archivos y commits, sin diff; leí los fuentes de back directamente. No auditué los endpoints de `catalog` y `commercial` línea por línea.

## Generado por script

- Modo: incremental
- Docs asignados a Claude: context, status, data-model, product, rollback-main, commercial
- Docs generados por script: docs/products/terracore/changelog-2026-12-09.md, docs/products/terracore/checkpoint-2026-12-09.md
