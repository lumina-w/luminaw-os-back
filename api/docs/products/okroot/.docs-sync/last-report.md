# Reporte de sync: OKroot (2026-12-08, incremental)

## Docs
- Actualizados: context, status, roadmap (renombrados a `-2026-12-08`).
- Sin tocar: commercial, product, data-model, design, protegidos, changelog y checkpoint.

## Desincronizaciones corregidas
| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| context | Django 5.1, DRF 3.15 | Django 5.2.20, DRF 3.18.2 (`pyproject.toml`) | Corregido |
| context | engineering-standards hasta v0.29.2 | v1.15.6 en commitlint y gitleaks | Corregido |
| status | HEADs bebc428, d8e6a7d, 1027c04 | 75a90a1, e314375, 30b0d8d | Actualizado |

## Novedades agregadas
- Volcados previos a migrar cifrados con age (`22c9d59`); límite de carga de 8 MB para el escáner (`b1ea21b`).

## Inconsistencias en los repos (solo reportar)
- `CLAUDE.md` de back y front dice estándar `v0.16.1`, el de page `v1.11.1`, mientras los workflows usan `v1.15.6`.
- `dev-standards-ref` de commitlint sigue en `v0.6.0` en back y front.

## Dudas
- Ninguna. Ningún cambio del diff afecta commercial, product ni docs protegidos.

## Generado por script

- Modo: incremental
- Docs asignados a Claude: context, status, roadmap
- Docs generados por script: api/docs/products/okroot/changelog-2026-12-08.md, api/docs/products/okroot/checkpoint-2026-12-08.md
