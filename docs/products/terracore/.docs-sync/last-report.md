# Reporte de sync (incremental) 2026-12-11

Commits revisados: terracore-back cca3bb1, terracore-front 6f28bab, terracore-page f72a3b3.

## Docs actualizados
- `context`: API comercial interna, catálogo de producto, webhook de Wompi con registro de eventos, borrado de datos de un cliente, MRR, dos tareas programadas nuevas, filas de módulos, rutas `/internal/` ya montadas, `engineering-standards` en `@v1.15.8`.
- `data-model`: `Tenant.erased_at`, `custom_price_cents`, `updated_at`; `Payment.currency` y `tenant` en `PROTECT`; `WompiEvent`; modelos de `commercial` y `catalog`; migraciones del 2026-12-09.
- `status`: sección "Integrado en `dev` del 2026-12-07 al 2026-12-09".
- `product`: cobros y eventos de Wompi, precio acordado de Enterprise.
- `rollback-main`: versión de `engineering-standards` a `@v1.15.8`.
- `commercial`: solo la nota de evidencia en el `[PENDIENTE]` del precio de Enterprise.

## Sin cambios
- Front y page: solo CI, dependencias y roadmap; no afectan a ningún doc de la lista.
- `changelog`, `checkpoint` y docs protegidos (business-model, brand): no se tocaron.

## Desincronizaciones
| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| context | "en `dev` todavía no hay rutas `/internal/`" | `config/urls.py` monta `/internal/commercial/v1/` y `/internal/catalog/v1/` | Corregido |
| rollback-main, context | `engineering-standards` `@v1.15.7` | 38 llamadores en `@v1.15.8` | Corregido |
| commercial | Enterprise se cobra a COP 10.000.000 | Es el precio de lista; un tenant puede tener precio acordado propio | Evidencia añadida al `[PENDIENTE]`, sin tocar la decisión |

## Inconsistencias en los repos (solo reportar)
- El catálogo anuncia precios de `PLAN_AMOUNTS_CENTS`; cambiar un precio en el catálogo no cambia lo que cobra billing (lo dice `docs/API.md` del back).
- Los conteos del resumen de `status` (commits, migraciones, pruebas) siguen siendo los de la auditoría del 2026-12-06; se recalculan en el próximo sync completo.

## Dudas para la usuaria
- ¿Cuándo se activan `INTERNAL_COMMERCIAL_API_ENABLED` e `INTERNAL_CATALOG_API_ENABLED` en `stg` y producción? Por defecto están apagadas; el estado real es No verificado.
- ¿Las migraciones del 2026-12-09 ya están en `stg` o `main`? No verificado (solo se lee `dev`).

## Generado por script

- Modo: incremental
- Docs asignados a Claude: context, status, data-model, product, rollback-main, commercial
- Docs generados por script: docs/products/terracore/changelog-2026-12-11.md, docs/products/terracore/checkpoint-2026-12-11.md
