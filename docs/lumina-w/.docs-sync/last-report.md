# Reporte del sync 2026-12-10 (incremental)

## Docs actualizados
- `dev-agent`: nuevas versiones `v5.0.6`, `v5.0.7` y `v6.0.0` (cambio incompatible: exige `AGENTS_APP_PRIVATE_KEY` y `AGENTS_APP_CLIENT_ID`).
- `secrets-organizacion`: nueva fila `AGENTS_APP_PRIVATE_KEY` (+ variable `AGENTS_APP_CLIENT_ID`).
- `git-flow`: callers de `engineering-standards` en `v1.15.8` en los 8 repos.
- `status`: actividad del sync.

## Sin cambios
`context`, `product`, `commercial` (ningún cambio verificado les afecta; no se revisó a fondo la API comercial/catálogo de `terracore-back`).

## Desincronizaciones
| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| dev-agent | vigente `v5.0.5` | tag `v5.0.7`; existe `v6.0.0` | Actualizado |
| git-flow | `v1.15.4`/`v1.15.5` | `v1.15.8` | Actualizado |

## Inconsistencias en los repos
- Ninguno de los 8 repos llama `agents@v6`; siguen en `@v5`.

## Dudas para la usuaria
- ¿Existen ya `AGENTS_APP_PRIVATE_KEY` y `AGENTS_APP_CLIENT_ID` en la organización? No verificable desde los repos.
- ¿Cuándo se migran los callers a `agents@v6`?
- `terracore-back` agregó la API comercial interna y el catálogo para Lúmina OS: `product` podría necesitar una revisión de detalle en un sync completo.

## Generado por script

- Modo: incremental
- Docs asignados a Claude: context, status, product, git-flow, secrets-organizacion, dev-agent, commercial
- Docs generados por script: docs/lumina-w/changelog-2026-12-10.md, docs/lumina-w/checkpoint-2026-12-10.md
