# Coordinación de la remediación 2026-09-27 (ronda 4)

- Fuente: sección 6 ("Hallazgos nuevos no corregidos") y sección 5 (decisión pendiente de Salud Animal) del reporte final de la ronda 3.
- Punto de partida: `dev` de terracore-back @ `dcec8f9`, `dev` de terracore-front @ `474253b`. Las rondas 1, 2 y 3 (`COORDINACION-REMEDIACION-2026-09-25.md`, `COORDINACION-REMEDIACION-2026-09-26.md`, `COORDINACION-REMEDIACION-2026-09-27.md`) son historial cerrado: no se editan.
- Cada agente actualiza su fila con `/home/user/.tc-tools/coord.py "<tarea>" <columna> "<valor>"` (columnas: agente, rama, worktree, archivos, estado, pr). No editar a mano: el script toma un lock.
- Estados: pendiente, en progreso, PR abierto, checks verdes, mergeado, no aplica, bloqueado (motivo).
- Antes de escribir un archivo, revisar esta tabla y la sección "Propiedad de archivos compartidos".
- Orden: la Fase 0 se mergea a `dev` antes de que arranque la Fase 1. Al cerrar, suite completa de ambos repos sobre `dev` actualizado.

## Tareas

| tarea | agente | rama | worktree | archivos | estado | pr |
|---|---|---|---|---|---|---|
| F0 Billing ronda 4 (back) | F0 Billing ronda 4 (back) | fix/billing-ronda4-back-2026-09 | /home/user/wt/fix__billing-ronda4-back-2026-09 | back: billing/services.py, billing/tasks.py, accounts/serializers.py, inventory/views.py, docs/API.md (Caso 3, movements reverse, secciones de billing), docs/DEPLOYMENT.md (Troubleshooting: doble cobro), tests (test_billing.py, test_billing_reactivation.py, test_insufficient_stock_contract.py) | mergeado | https://github.com/lumina-w/terracore-back/pull/215 |
| Insumos repetidos (back) | Insumos repetidos (back) | fix/insumos-repetidos-back-r4-2026-09 | /home/user/wt/fix__insumos-repetidos-back-r4-2026-09 | back: production/views.py (create), production/services.py, sync/services.py, docs/API.md, tests | mergeado | https://github.com/lumina-w/terracore-back/pull/216 |
| Version REST (back) | Version REST (back) | fix/version-rest-back-r4-2026-09 | /home/user/wt/fix__version-rest-back-r4-2026-09 | back: core/mixins.py, ViewSets de los 10 modelos (solo camino de update: animals, crops, facilities, finance, inventory, health, production (declaración + update)), inventory/views.py (adjust-stock, decrease-stock, movements DELETE/reverse), serializers REST de los 10 modelos (campo version de solo lectura), docs/API.md (Sync: semántica de version), tests (test_version_rest.py nuevo, test_sync_offline_stock_delta.py) | mergeado | https://github.com/lumina-w/terracore-back/pull/217 |
| Sync R4 (front) | Sync R4 (front) | fix/sync-front-r4-2026-09 | /home/user/wt/fix__sync-front-r4-2026-09 | front: lib/sync.ts, test/sync.test.ts | mergeado | https://github.com/lumina-w/terracore-front/pull/189 |
| Producción R4 orden (front) | Producción R4 orden (front) | fix/produccion-orden-front-r4-2026-09 | /home/user/wt/fix__produccion-orden-front-r4-2026-09 | front: features/produccion/produccion-page.tsx, test/produccionResponsableSort.test.tsx | mergeado | https://github.com/lumina-w/terracore-front/pull/187 |
| Salud Animal export (front) | Salud Animal export (front) | fix/salud-export-front-r4-2026-09 | /home/user/wt/fix__salud-export-front-r4-2026-09 | front: features/salud-animal/, tests | mergeado | https://github.com/lumina-w/terracore-front/pull/188 |

## Propiedad de archivos compartidos

- Back, `sync/services.py`: dueño **Insumos repetidos (back)**. Version REST no lo edita; si su diseño lo exige, lo reporta en vez de editarlo.
- Back, `production/views.py`: la acción `create` es de **Insumos repetidos (back)**. Version REST solo puede tocar la declaración del ViewSet o el camino de update.
- Back, `docs/API.md`: F0 edita Caso 3 y billing; Insumos repetidos, el rechazo del push de `/sync/` y la creación de lotes; Version REST, la semántica de `version` y conflictos de `/sync/`. Cada uno solo su sección.
- Front, `lib/sync.ts`, `lib/outbox.ts`, `lib/db.ts`: dueño **Sync R4 (front)**. Nadie más los edita.
- Front, flujo de exportación (`components/ExportRequestModal.tsx`, `services/exportRequest.ts`): nadie lo edita. Ya declaran el módulo `salud`; Salud Animal export lo reutiliza tal cual.
- Front, `hooks/useInsumos.ts`, `components/layout/`, `App.tsx`, `lib/offlineMutation.ts`, `lib/apiError.ts`: nadie los edita. Si hace falta, se reporta.

## Bitácora


- 2026-09-27 00:31 Tabla creada. Fase 0 arranca.
- 2026-09-27 00:46 F0 Billing ronda 4 (back): PR #215 abierto (0525e64), auto-merge armado. Esperando CI.
- 2026-09-27 00:56 F0 mergeada (back #215, merged_at 2026-09-27T00:56:09Z verificado por API, squash). Arranca Fase 1 (5 tareas en paralelo).
- 2026-09-27 01:05 Producción R4 orden (front): #187. El test del agente no ejercía el orden; el orquestador lo reemplazó por uno que hace clic en el encabezado y verifica el orden en ambos sentidos (falla con dev). Commit 47bf34a.
- 2026-09-27 01:05 Insumos repetidos (back): #216 pasado a borrador por el orquestador: en el rechazo de /sync/ available/requested salen como texto ("12.0"), contra el Caso 3. El agente lo corrige en la misma rama; luego se marca listo y automerge-dev.yml lo re-arma.
- 2026-09-27 01:08 Insumos repetidos (back): corrección solicitada aplicada en PR #216 (available/requested como números en el rechazo de /sync/push/, no strings). Nuevo SHA 2f7a15d.
- 2026-09-27 01:09 Insumos repetidos (back): #216 corregido (2f7a15d, available/requested numéricos en el rechazo de /sync/ vía BatchInsufficientSuppliesError). Marcado listo; automerge-dev.yml lo re-arma.
- 2026-09-27 01:09 Salud Animal export (front): PR #188 abierto (e55aeb6), local checks ALL GREEN. Esperando CI.
- 2026-09-27 01:10 Sync R4 (front): PR #189 abierto (582a9c1). Solo lib/sync.ts y test/sync.test.ts. Residual informado: useInsumos.adjust copia la fila entera (sobrescritura de campos editados por REST hasta que entre Version REST).
- 2026-09-27 01:11 Version REST (back): PR #217 abierto (8bad3ae). REST serializers de los 10 modelos exponen version (solo lectura); PATCH/PUT la suben y la devuelven.
- 2026-09-27 01:14 Fase 1: 5 PRs abiertos (back #216, #217; front #187, #188, #189). Suite completa sobre la combinación de ramas por repo: back 1159 passed, front 711 passed, ALL GREEN. Tren serial por repo.
- 2026-09-27 01:27 Producción R4 orden (front): #187 mergeado 2026-09-27T01:27:14Z (squash). Tren: update_pull_request_branch en #188.
- 2026-09-27 01:34 Insumos repetidos (back): #216 mergeado (squash). Tren: update_pull_request_branch en #217.
- 2026-09-27 01:49 Salud Animal export (front): #188 mergeado (squash). Tren: update_pull_request_branch en #189 (último del front).
- 2026-09-27 01:59 Version REST (back): #217 mergeado (squash). Back cerrado: #215, #216, #217.
- 2026-09-27 02:10 Sync R4 (front): #189 mergeado 2026-09-27T02:08:11Z (squash).
- 2026-09-27 02:10 Cierre ronda 4: merge verificado con la API de GitHub (merged_at presente) en back #215 (00:56:09Z), #216 (01:33:50Z), #217 (01:59:36Z) y front #187 (01:27:14Z), #188 (01:48:53Z), #189 (02:08:11Z); todos squash. Sin PRs ajenos en dev durante la ronda. Suite completa sobre dev actualizado: back @ bd20a78 1159 passed, 32 skipped (subsistema deprecado de salud animal), ruff/black/check/makemigrations limpios; front @ dbd6df4 61 archivos, 711 passed, format/lint/build/type-check limpios. Quedan hallazgos abiertos de las rondas 1 a 4 fuera del alcance de esta ronda: ver reporte final.