# Coordinación de la remediación 2026-09-27 (ronda 3)

- Fuente: sección 4 ("Hallazgos nuevos no corregidos") del reporte final de la ronda 2.
- Punto de partida: `dev` de terracore-back @ `a51ef5e`, `dev` de terracore-front @ `1171c65`. Las rondas 1 y 2 (`COORDINACION-REMEDIACION-2026-09-25.md`, `COORDINACION-REMEDIACION-2026-09-26.md`) son historial cerrado: no se editan.
- Cada agente actualiza su fila con `/home/user/.tc-tools/coord.py "<tarea>" <columna> "<valor>"` (columnas: agente, rama, worktree, archivos, estado, pr). No editar a mano: el script toma un lock.
- Estados: pendiente, en progreso, PR abierto, checks verdes, mergeado, no aplica, bloqueado (motivo).
- Antes de escribir un archivo, revisar esta tabla y la sección "Propiedad de archivos compartidos".
- Orden: la Fase 0 se mergea a `dev` antes de que arranque la Fase 1.

## Tareas

| tarea | agente | rama | worktree | archivos | estado | pr |
|---|---|---|---|---|---|---|
| F0 Billing riesgos (back) | F0 Billing riesgos (back) | fix/billing-riesgos-ronda3-back-2026-09 | /home/user/wt/fix__billing-riesgos-ronda3-back-2026-09 | back: billing/services.py, billing/tasks.py, billing/views.py, core/middleware.py, inventory/services.py, tests (test_billing, test_billing_reactivation, test_tenant_token_claims, test_insufficient_stock_contract), docs/API.md. Sin migración. | mergeado | https://github.com/lumina-w/terracore-back/pull/213 |
| Cultivos R3 export admin (front) | Cultivos R3 export admin (front) | fix/cultivos-export-front-r3-2026-09 | /home/user/wt/fix__cultivos-export-front-r3-2026-09 | front: features/cultivos/cultivos-page.tsx, tests | mergeado | https://github.com/lumina-w/terracore-front/pull/182 |
| Sync R3 conflicto (front) | Sync R3 conflicto (front) | fix/sync-conflicto-front-r3-2026-09 | /home/user/wt/fix__sync-conflicto-front-r3-2026-09 | front: lib/sync.ts, test/sync.test.ts (outbox.ts y db.ts sin cambios) | mergeado | https://github.com/lumina-w/terracore-front/pull/184 |
| Inventario R3 (front) | Inventario R3 (front) | fix/inventario-front-r3-2026-09 | /home/user/wt/fix__inventario-front-r3-2026-09 | front: features/insumos/insumos-page.tsx, features/herramientas/herramientas-page.tsx, tests | mergeado | https://github.com/lumina-w/terracore-front/pull/186 |
| Producción R3 (front) | Producción R3 (front) | fix/produccion-front-r3-2026-09 | /home/user/wt/fix__produccion-front-r3-2026-09 | front: features/produccion/, hooks/useProduccion.ts, tests | mergeado | https://github.com/lumina-w/terracore-front/pull/185 |
| Producción R3 (back) | Producción R3 (front) | (no se creó) | (no se creó) | backend/production/serializers.py:20-24 (facility TenantScopedPrimaryKeyRelatedField), backend/production/views.py bulk_import usa self.get_serializer(data=record) -> misma validación tenant-scoped que create | no aplica |  |
| Animales R3 (front) | subagente-animales-r3 | fix/animales-front-r3-2026-09 | /home/user/wt/fix__animales-front-r3-2026-09 | front: features/animales/animales-page.tsx, features/animales/types.ts, tests | mergeado | https://github.com/lumina-w/terracore-front/pull/183 |

## Propiedad de archivos compartidos

- `lib/sync.ts`, `lib/outbox.ts`, `lib/db.ts`: dueño **Sync R3 conflicto (front)**. Nadie más los edita.
- Flujo de exportación (`components/ExportRequestModal.tsx`, `services/exportRequest.ts`): nadie lo edita en esta ronda. Cultivos R3 lo reutiliza tal cual (patrón de Animales R2, #178).
- `resolveFacilityIdCSV` (`features/animales/animalesService.ts`): Inventario R3 y Producción R3 pueden importarlo sin editarlo, para tener el mismo comportamiento que Animales (nombre sin distinguir mayúsculas, `null` si no coincide). Animales R3 no lo modifica. No se crean helpers compartidos nuevos en `components/` ni `lib/`.
- `components/layout/`, `App.tsx`, `lib/offlineMutation.ts`, `lib/apiError.ts`: nadie los edita. Si hace falta, se reporta.
- Backend: la Fase 0 es la única tarea de back salvo Producción R3 (back), que solo toca `production/` y solo si el import CSV no acepta `facility`.

## Decisiones pendientes (no se implementan en esta ronda)

- Salud Animal no tiene exportación CSV, a diferencia de los demás módulos. Es una asimetría, no un bug. A decidir con Valentina.

## Bitácora

- 2026-09-26 21:52 Tabla creada. Fase 0 arranca.

- 2026-09-26 22:09 F0 Billing riesgos (back): PR #213 abierto (756c374). Punto 1: guard sobre Payment PENDING (sin estado nuevo ni migración), plazo 3 días y luego ERROR + past_due. Punto 2: política (a) pago tardío anula la cancelación aplicada; la cancelación no se borra, su fecha efectiva pasa al final del período pagado ((b) no implementable: no hay integración de reembolso/anulación Wompi). Punto 5: sin excepción staff (ningún staff sin tenant obtiene JWT utilizable). Esperando CI.
- 2026-09-26 22:18 F0 mergeada (back #213, merged_at 2026-09-26T22:18:12Z verificado por API). Arranca Fase 1.
- 2026-09-26 22:19 Producción R3 (back): no aplica. El import CSV (production/views.py bulk_import) ya usa ProductionBatchSerializer, que ya declara facility = TenantScopedPrimaryKeyRelatedField (production/serializers.py:20-24), validado contra el tenant del request via get_serializer_context. No se abre rama de back.
- 2026-09-26 22:23 Cultivos R3 export admin (front): PR #182 abierto (6f8450e). Se quitó el branch isAdmin de cultivos-page.tsx, mismo flujo check/modal/consume que produccion (#179). Backend ya acepta 'cultivos' en _VALID_MODULES (verificado en origin/dev de terracore-back), sin cambio de back necesario.
- 2026-09-26 22:30 Sync R3 conflicto (front): PR #184 abierto (91f0f01). Conflicto con edicion en vuelo: se conservan solo los campos cambiados en vuelo, rebasados sobre la version del servidor; stock reencuadrado sobre la cantidad del servidor; borrado en vuelo se conserva. Incluye fix del pull (descartaba la entrada pendiente con version igual a la del servidor, lo que anulaba tambien el rebase de pushes aceptados).
- 2026-09-26 22:31 Producción R3 (front): PR #185 abierto (067d20f). Punto 1: Sede opcional en import CSV via resolveFacilityIdCSV (sin editarlo), facility solo enviado si está definido en toBackend, page estampa facilityId activo. Punto 2: filtro Responsable (chips, columna, búsqueda) ahora resuelve UUID->nombre antes de comparar. back no aplica (ya lo comprobamos: production/serializers.py ya declara facility tenant-scoped).
- 2026-09-26 22:36 Inventario R3 (front): PR #186 abierto (acf4717). Punto 1: filtros de rango con sanitizeDecimalTyping de cada numbers.ts (insumos y herramientas, mismo bug). Punto 2: columna Sede opcional en CSV de insumos y herramientas, mismo patron que Animales R2 (resolveFacilityIdCSV sin editar); back ya acepta facility en bulk_import (confirmado en serializers.py/views.py de dev). Esperando CI.
- 2026-09-26 22:50 Cultivos R3 export admin (front): #182 mergeado 2026-09-26T22:50Z. Tren serial: update_pull_request_branch en #183.
- 2026-09-26 23:48 Animales R3 (front): #183 mergeado 2026-09-26T23:48Z, tras actualizar con dev e136cb2 (#181, ajeno a la ronda, renombró los checks de CI; el merge confirma que la protección de rama acepta los nombres nuevos). Tren: update_pull_request_branch en #184.
- 2026-09-26 23:59 Sync R3 conflicto (front): #184 mergeado 2026-09-26T23:59Z. Tren: update_pull_request_branch en #185.
- 2026-09-27 00:10 Producción R3 (front): #185 mergeado 2026-09-27T00:10Z. Tren: update_pull_request_branch en #186 (último).
- 2026-09-27 00:21 Cierre ronda 3: merge verificado con la API de GitHub (merged_at presente) en back #213 y front #182, #183, #184, #185, #186. Producción R3 (back) sin PR (el import ya aceptaba facility). Durante la ronda entraron a dev dos PRs ajenos: front #181 y back #214 (CI compartido, renombran checks). #183 entró como merge commit, no squash.