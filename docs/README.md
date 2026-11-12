# luminaw-docs

Documentación oficial del proyecto Lúmina W. Fuente de verdad: la rama indicada por repo (por defecto `dev`) de los repos listados en `docs-sync.config.yml`.

- Un archivo vigente por tipo, nombrado `<tipo>-YYYY-MM-DD.md` (fecha de la última actualización real).
- Se actualiza cada día a las 06:00 (America/Bogota) con `.github/workflows/docs-daily-sync.yml`, que llama al workflow reutilizable `lumina-w/agents/.github/workflows/docs-sync.yml@v4`.
- Config del proyecto: `docs-sync.config.yml`. Estado del último sync: `.docs-sync/state.json`. Último reporte: `.docs-sync/last-report.md`.
- `.docs-sync/state.json` no fija ninguna versión: guarda el último commit leído de cada repo fuente (por ejemplo `agents` en `main`) y el sync lo actualiza en cada corrida. La versión del workflow la fija `@v4` en `docs-daily-sync.yml`.
- `business-model` es protegido: el job nunca lo crea ni lo edita. Se escribe a mano.
- `business-model` es un placeholder desde el 2026-09-24; `context` y `status` también lo fueron hasta el sync completo de ese día (ver abajo).
- Los docs de toda la organización (`git-flow`, `secrets-organizacion`, `dev-agent`) viven en `lumina-w/luminaw-docs`.
- No hay espejo en Google Drive: se retiró el 2026-09-23 y los docs viven solo en GitHub.
- Qué corre solo y qué hace una persona (sync, dev agent, auto-merge, limpieza, promociones): `git-flow-*.md` (sección "Automatizaciones").

## Cómo funciona el sync

| Caso | Qué pasa | Costo |
|---|---|---|
| Sin commits nuevos en los repos fuente | No corre nada | Cero |
| Solo actualizaciones de dependencias | `changelog` y `checkpoint` por script, sin Claude | Cero tokens |
| Commits de código (diario, 06:00 COT) | Script arma `changelog` (desde `git log`) y `checkpoint` (desde `.claude/CHECKPOINT.md` de cada repo). Claude (`sonnet`, máx. 70 turnos desde agents `v4.6.0`; 40 antes) recibe el diff preparado y actualiza solo los docs afectados por los archivos que cambiaron | Bajo |
| Auditoría completa (domingos, primer sync de un repo o `force=true`) | Claude (`opus`, máx. 150 turnos) revisa todos los docs gestionados | Alto, una vez por semana |

Relación archivo cambiado → doc: modelos o migraciones → `data-model`; CSS, specs o `DESIGN.md` → `design`; dependencias, settings, workflows, `CLAUDE.md` → `context`; páginas, features, URLs, planes → `product`; deploy y CD → `rollback-main`; cualquier cambio de código → `status`; `feat`/`fix`/`refactor` → `roadmap`.

## Placeholders

`context` y `status` están en `docs.managed` y `business-model` en `docs.protected`, pero hasta el 2026-09-24 ningún archivo los tenía: el sync completo del 2026-09-23 no creó `context` ni `status`, y `business-model` nunca se escribió. Se decidió crear un placeholder por tipo en vez de sacarlos de la config, porque es menos trabajo y no se pierde nada:

- Sacar `context` y `status` de `docs.managed` haría que el sync dejara de mantener dos docs para los que está diseñado (`status` se actualiza con cualquier cambio de código). Con el placeholder, la próxima corrida que los tenga asignados los reemplaza con contenido verificado, sin tocar la config.
- `business-model` sigue protegido: el sync no lo escribe, y el placeholder marca que falta escribirlo a mano. Sacarlo de `docs.protected` dejaría sin protección al doc cuando se escriba.

El sync completo del 2026-09-24 (`815ccbe`) reemplazó `context` y `status` con contenido verificado. Queda `business-model`, que se escribe a mano.
