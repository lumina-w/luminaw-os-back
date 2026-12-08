# Reporte de sincronización 2026-12-07 (incremental)

## Docs actualizados
- `context` (antes `context-2026-12-06`): Django 6.0.11, DRF 3.18.3, Celery 5.7.0 (`backend/requirements/base.txt`); workflows compartidos en `engineering-standards@v1.14.1`.
- `status`: versión de `engineering-standards` de los workflows compartidos.
- `rollback-main`: versión de `engineering-standards` citada (`@v1.14.1` en back y front).

## Sin cambios
`roadmap`, `data-model`, `product`, `design`, `commercial`: el diff son bumps de dependencias, adopción de `engineering-standards` y el estándar de rutas (imports absolutos, sin cambio de modelos ni migraciones).

## Desincronizaciones
| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| context | Django 6.0.8, DRF 3.18.2, Celery 5.6.3 | 6.0.11, 3.18.3, 5.7.0 | Corregido |
| context, status, rollback-main | `@v0.32.0` back, `@v0.33.0` front/page | `@v1.14.1` en los tres `ci.yml` | Corregido |

## Inconsistencias en los repos
- Ninguna nueva verificada.

## Dudas
- El texto de `rollback-main` sobre los nombres de checks requeridos puede haber cambiado con las versiones nuevas de los workflows compartidos: No verificado.

## Generado por script

- Modo: incremental
- Docs asignados a Claude: context, status, roadmap, data-model, product, design, rollback-main, commercial
- Docs generados por script: docs/products/terracore/changelog-2026-12-07.md, docs/products/terracore/checkpoint-2026-12-07.md
