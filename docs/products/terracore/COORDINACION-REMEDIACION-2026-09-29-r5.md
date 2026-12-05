# Coordinación de la remediación 2026-09-29 (ronda 5)

- Fuente: hallazgos abiertos de las rondas 1 a 4 (sección 7 del reporte final de la ronda 4) y hallazgos nuevos de la ronda 4 (sección 6). Más la auditoría de la landing (`terracore-page`).
- Punto de partida: `dev` de terracore-back @ `bd20a78`, `dev` de terracore-front @ `dbd6df4`, `dev` de terracore-page @ `9d304a3`. Las rondas 1 a 4 (`COORDINACION-REMEDIACION-2026-09-25.md`, `COORDINACION-REMEDIACION-2026-09-26.md`, `COORDINACION-REMEDIACION-2026-09-27.md`, `COORDINACION-REMEDIACION-2026-09-27-r4.md`) son historial cerrado: no se editan.
- Cada agente actualiza su fila con `/home/user/.tc-tools/coord.py "<tarea>" <columna> "<valor>"` (columnas: agente, rama, worktree, archivos, estado, pr). No editar a mano: el script toma un lock.
- Estados: pendiente, en progreso, PR abierto, checks verdes, mergeado, no aplica, bloqueado (motivo).
- Antes de escribir un archivo, revisar esta tabla y la sección "Propiedad de archivos compartidos".
- Orden: las tareas de back, front y landing corren en paralelo (archivos disjuntos). Al cerrar, suite completa de los tres repos sobre `dev` actualizado y promoción `dev -> stg`. No se toca `main`.

## Tareas

| tarea | agente | rama | worktree | archivos | estado | pr |
|---|---|---|---|---|---|---|
| B1 Alcance de sede en escrituras (back) | B1 Alcance de sede en escrituras (back) | fix/sede-escrituras-back-r5-2026-09 | /home/user/wt/fix__sede-escrituras-back-r5-2026-09 | back: core/fields.py, facilities/services.py, serializers de animals, inventory, production, health y crops, facilities/serializers.py, docs/API.md (sección Sedes), CLAUDE.md (regla 6), tests/test_facility_write_scope.py (production/views.py sin cambios: bulk_import ya pasa por el serializer) | mergeado | https://github.com/lumina-w/terracore-back/pull/221 |
| B2 Pull de tools y plan en /sync/ (back) | B2 Pull de tools y plan en /sync/ (back) | fix/sync-plan-back-r5-2026-09 | /home/user/wt/fix__sync-plan-back-r5-2026-09 | back: sync/services.py (build_pull, gating de plan), sync/signals.py + sync/apps.py + sync/views.py (re-entrega de herramientas al subir de plan), tests/test_sync_plan_gating.py (nuevo), tests/test_sync.py (plan en 1 test), docs/API.md (solo seccion Sync) | mergeado | https://github.com/lumina-w/terracore-back/pull/219 |
| B3 Consistencia de stock (back) | B3 Consistencia de stock (back) | fix/stock-consistencia-back-r5-2026-09 | /home/user/wt/fix__stock-consistencia-back-r5-2026-09 | back: inventory/services.py, inventory/views.py, inventory/models.py, health/services.py, health/views.py, tests/test_stock_consistency.py, docs/API.md (Supplies, Health, y 2 frases de 'version y conflictos' en Sync) | mergeado | https://github.com/lumina-w/terracore-back/pull/220 |
| B4 Billing residual y logging (back) | B4 Billing residual y logging (back) | fix/billing-residual-back-r5-2026-09 | /home/user/wt/fix__billing-residual-back-r5-2026-09 | back: billing/views.py, billing/services.py, config/settings/base.py, config/settings/production.py, config/settings/staging.py, docs/DEPLOYMENT.md, docs/API.md (solo sección Billing), tests | mergeado | https://github.com/lumina-w/terracore-back/pull/223 |
| B5 Integridad de datos y finanzas (back) | B5 Integridad de datos y finanzas (back) | fix/datos-finanzas-back-r5-2026-09 | /home/user/wt/fix__datos-finanzas-back-r5-2026-09 | back: finance/models.py, facilities/models.py, migraciones finance y facilities (unica tarea), finance/services.py, finance/views.py, dashboard/services.py, facilities/services.py (save_facility: mensaje de sede eliminada queda obsoleto), docs/API.md (secciones finance/facilities), tests | mergeado | https://github.com/lumina-w/terracore-back/pull/222 |
| F1 Sesión, guards y errores globales (front) | F1 Sesión, guards y errores globales (front) | fix/sesion-guards-front-r5-2026-09 | /home/user/wt/fix__sesion-guards-front-r5-2026-09 | front: App.tsx, services/auth.ts (fetchWithAuth, googleLoginUser), components/layout/SidebarNav.tsx, components/layout/AdminRoute.tsx (nuevo), components/shared/TenantInactiveScreen.tsx (nuevo), lib/tenantInactive.ts (nuevo), hooks/useTenantInactive.ts (nuevo), docs/API_INTEGRATION.md (2 filas), tests (src/test/sidebarNav.test.tsx + nuevos) | mergeado | https://github.com/lumina-w/terracore-front/pull/195 |
| F2 Sync y offline (front) | F2 Sync y offline (front) | fix/sync-offline-front-r5-2026-09 | /home/user/wt/fix__sync-offline-front-r5-2026-09 | front: lib/sync.ts, lib/offlineMutation.ts, lib/db.ts, lib/localData.ts (tabla nueva en clear), features/insumos/insumosService.ts (solo storeServerStock), hooks/useInsumos.ts, hooks/useSyncRejections.ts (nuevo), components/shared/SyncRejections.tsx (nuevo), components/layout/AppLayout.tsx (montar el aviso junto al SyncIndicator), hooks/useFacilityPermissions.ts (pedir pull completo), tests | mergeado | https://github.com/lumina-w/terracore-front/pull/196 |
| F3 Salud Animal (front) | F3 Salud Animal (front) | fix/salud-front-r5-2026-09 | /home/user/wt/fix__salud-front-r5-2026-09 | front: features/salud-animal/salud-animal-page.tsx, hooks/useSaludAnimal.ts, tests | mergeado | https://github.com/lumina-w/terracore-front/pull/194 |
| F4 Animales (front) | F4 Animales (front) | fix/animales-front-r5-2026-09 | /home/user/wt/fix__animales-front-r5-2026-09 | front: components/animals/AnimalsSummaryCards.tsx, features/animales/animales-page.tsx, tests | mergeado | https://github.com/lumina-w/terracore-front/pull/193 |
| F5 Notificaciones y Finanzas (front) | F5 Notificaciones y Finanzas (front) | fix/notif-finanzas-front-r5-2026-09 | /home/user/wt/fix__notif-finanzas-front-r5-2026-09 | front: features/notifications/NotificationsPage.tsx, features/notifications/notificationTypes.ts, components/shared/NotificationBell.tsx, features/finance/SummaryTab.tsx, tests (notificationTypes, notificationIcons, financeTotalExpenses, trial-ui) | mergeado | https://github.com/lumina-w/terracore-front/pull/192 |
| L1 Alineación de la landing (page) | L1 Alineación de la landing (page) | fix/landing-alineacion-page-r5-2026-09 | /home/user/wt/fix__landing-alineacion-page-r5-2026-09 | page: src/utils/constants.ts, src/utils/constants.test.ts, src/utils/landing-alignment.test.ts (nuevo), src/components/organisms/{Header,Modules,SecuritySection,Benefits}.astro, public/llms.txt, SECURITY.md, CLAUDE.md | mergeado | https://github.com/lumina-w/terracore-page/pull/122 |

## Propiedad de archivos compartidos

- Back, migraciones: solo **B5** crea migraciones. Ninguna otra tarea del back genera una: si la necesita, la reporta. Ojo: cambiar `choices` de un campo también genera migración.
- Back, `health/services.py` y `health/views.py`: solo **B3**. B1 toca solo los serializers de health.
- Back, `sync/services.py`: solo **B2**.
- Back, `production/views.py`: **B1** solo `bulk_import`. `production/services.py`: solo **B3**.
- Back, `facilities/serializers.py`: **B1**. `facilities/models.py`: **B5**.
- Back, `inventory/views.py`, `inventory/services.py`, `inventory/models.py`: solo **B3**. B1 toca solo los serializers de inventory.
- Back, `finance/models.py`, `finance/services.py`, `finance/views.py`, `dashboard/services.py`: solo **B5**.
- Back, `billing/*` y `config/settings/*`: solo **B4**.
- Back, `docs/API.md`: cada tarea edita solo la sección de su contrato. `docs/DEPLOYMENT.md`: solo **B4**.
- Front, `lib/sync.ts`, `lib/offlineMutation.ts`, `lib/db.ts`, `hooks/useInsumos.ts`: solo **F2**.
- Front, `hooks/useSaludAnimal.ts` y `features/salud-animal/`: solo **F3**.
- Front, `App.tsx`, `services/auth.ts`, `components/layout/SidebarNav.tsx` y el cliente HTTP compartido (`fetchWithAuth`): solo **F1**.
- Front, `features/animales/`, `components/animals/`: solo **F4**. `features/notifications/`, `components/shared/NotificationBell.tsx`, `features/finance/SummaryTab.tsx`: solo **F5**.
- terracore-docs: `business-model-2026-10-03.md` es protegido (solo lectura). Los `COORDINACION-*` de rondas previas no se tocan.

## Bitácora


- 2026-09-29 17:13 Tabla creada. Las 11 tareas arrancan en paralelo.
- 2026-09-29 17:25 B4: [ALERTA] hallazgo nuevo fuera de alcance (no lo toco): docker-compose.prod.yml/stg.yml/docker-compose.yml lanzan 'celery -A config worker -l info -Q default', pero no hay task_default_queue ni task_routes: las tareas (beat y .delay) van a la cola 'celery' (verificado: app.amqp.router.route -> 'celery'). El worker no consumiría ninguna tarea de billing. Detalle en el reporte final de B4.
- 2026-09-29 17:26 B3: docs/API.md toca 2 frases de la subsección Sync 'version y conflictos' (lista de acciones REST que suben version del insumo + 'sí mueve updated_at' del consumo). B2: si editas esa subsección, ojo al merge. B3 no toca sync/services.py; el borrado de vacuna por push de /sync/ sigue sin devolver stock (propuesta en el reporte de B3: llamar health.services.return_vaccine_supply).
- 2026-09-29 17:30 B5: PR #222 abierto (back). Migraciones finance 0005 y facilities 0004; toca facilities/services.py (save_facility).
- 2026-09-29 17:36 F4 Animales (front): PR #193 pasado a borrador por el orquestador: los tests de F4.2 y F4.3 no ejercían la página (uno afirmaba una constante, otro probaba solo todayInBogota). Reescritos por el orquestador (4d383a9): renderizan AnimalesPage; fallan con el código de dev. Marcado listo.
- 2026-09-29 23:01 Cierre de la ronda 5 (20:58 UTC): los 11 PR mergeados en dev (back #219 a #223, front #192 a #196, page #122) por automerge-dev.yml, sin merge manual. Falta la fase final: suite completa en dev y promoción dev -> stg.