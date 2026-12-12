# Coordinación de la remediación 2026-09-26 (ronda 2)

- Fuente: `terracore-auditoria-endpoints-2026-09-25.md` (back @ `d2056df`, front @ `2fc9c65`) más los hallazgos nuevos del reporte final de la ronda 1.
- Punto de partida: `dev` de terracore-back @ `c71b810`, `dev` de terracore-front @ `7d9ce9b`. La ronda 1 (`COORDINACION-REMEDIACION-2026-09-25.md`) es historial cerrado: no se edita.
- Cada agente actualiza su fila con `/home/user/.tc-tools/coord.py "<tarea>" <columna> "<valor>"` (columnas: agente, rama, worktree, archivos, estado, pr). No editar a mano: el script toma un lock.
- Estados: pendiente, en progreso, PR abierto, checks verdes, mergeado, no aplica, bloqueado (motivo).
- Antes de escribir un archivo, revisar esta tabla y la sección "Propiedad de archivos compartidos".
- Orden: la Fase 0 se mergea a `dev` antes de que arranque la Fase 1.

## Tareas

| tarea | agente | rama | worktree | archivos | estado | pr |
|---|---|---|---|---|---|---|
| F0 Seguridad post-ronda1 (back) | F0 Seguridad post-ronda1 | fix/seguridad-post-ronda1-back-2026-09 | /home/user/wt/fix__seguridad-post-ronda1-back-2026-09 | back: core/middleware.py, accounts/views.py (logout), config/settings/base.py (throttle auth_logout), billing/services.py + billing/views.py, sync/services.py, tests nuevos, docs/API.md (secciones logout/billing/sync), CLAUDE.md (lista AllowAny) | mergeado | https://github.com/lumina-w/terracore-back/pull/209 |
| F0 Seguridad post-ronda1 (front) | F0 Seguridad post-ronda1 | fix/seguridad-post-ronda1-back-2026-09 | /home/user/wt/fix__seguridad-post-ronda1-back-2026-09-front | front: src/hooks/useInsumos.ts (adjust offline manda quantity_base + adjustment_id), src/lib/outbox.ts (conserva quantity_base al fusionar), src/lib/sync.ts (rebase tras push en vuelo), tests | mergeado | https://github.com/lumina-w/terracore-front/pull/171 |
| Animales R2 (front) | Animales R2 (front) | fix/animales-front-r2-2026-09 | /home/user/wt/fix__animales-front-r2-2026-09 | front: features/animales/, hooks/useAnimales.ts | mergeado | https://github.com/lumina-w/terracore-front/pull/178 |
| Cultivos R2 (front) | cultivos-r2-front | fix/cultivos-front-r2-2026-09 | /home/user/wt/fix__cultivos-front-r2-2026-09 | front: features/cultivos/, hooks/useCultivos.ts | mergeado | https://github.com/lumina-w/terracore-front/pull/173 |
| Cultivos R2 (back) | cultivos-r2-back | fix/cultivos-back-r2-2026-09 | /home/user/wt/fix__cultivos-back-r2-2026-09 | backend/tests/test_crops.py | mergeado | https://github.com/lumina-w/terracore-back/pull/211 |
| Producción R2 (front) | Producción R2 (front) | fix/produccion-front-r2-2026-09 | /home/user/wt/fix__produccion-front-r2-2026-09 | front: features/produccion/, hooks/useProduccion.ts | mergeado | https://github.com/lumina-w/terracore-front/pull/172 |
| Inventario R2 (front) | alineación export admin | fix/inventario-front-r2-2026-09 | /home/user/wt/fix__inventario-front-r2-2026-09 | front: features/insumos/, features/herramientas/, components/Insumos/, components/supplies/, MovimientosTable.tsx, hooks/useInsumos.ts, hooks/useHerramientas.ts | mergeado | https://github.com/lumina-w/terracore-front/pull/177 |
| Inventario R2 (back) | Inventario R2 | fix/inventario-back-r2-2026-09 | /home/user/wt/fix__inventario-back-r2-2026-09 | back: inventory/ (solo si se decide validar autoría y ventana de movimientos) | no aplica (2.8 ya resuelto en R1, back #200) |  |
| Salud Animal R2 (front) | Salud Animal R2 (front) | fix/salud-animal-front-r2-2026-09 | /home/user/wt/fix__salud-animal-front-r2-2026-09 | front: features/salud-animal/salud-animal-page.tsx, features/salud-animal/saludService.ts, test/saludAnimal.test.tsx | mergeado | https://github.com/lumina-w/terracore-front/pull/176 |
| Billing R2 (front) | Billing R2 (front) | fix/billing-front-r2-2026-09 | /home/user/wt/fix__billing-front-r2-2026-09 | front: features/billing/billingService.ts, features/billing/billing-page.tsx, components/billing/PaymentMethodSection.tsx, components/billing/PaymentHistorySection.tsx (nuevo), components/billing/RemovePaymentMethodModal.tsx (nuevo), tests | mergeado | https://github.com/lumina-w/terracore-front/pull/174 |
| Notificaciones R2 (front) | Notificaciones R2 (front) | fix/notificaciones-front-r2-2026-09 | /home/user/wt/fix__notificaciones-front-r2-2026-09 | front: components/Notificacion*, components/NotificationDetailModal.tsx, features/notifications/, hooks/useNotifications.ts | mergeado | https://github.com/lumina-w/terracore-front/pull/175 |
| Producción R2b export admin (front) | Alineación export admin | fix/produccion-front-r2b-2026-09 | /home/user/wt/fix__produccion-front-r2b-2026-09 | front: features/produccion/produccion-page.tsx, src/test/produccionExportR2.test.tsx | mergeado | https://github.com/lumina-w/terracore-front/pull/179 |
| Exports R2 (back) | exports-r2-back | fix/exports-back-r2-2026-09 | /home/user/wt/fix__exports-back-r2-2026-09 | back: exports/ | mergeado | https://github.com/lumina-w/terracore-back/pull/210 |

## Propiedad de archivos compartidos

- Flujo de exportación del front (`components/ExportRequestModal.tsx`, y el servicio/hook de exports que use): dueño **Animales R2 (front)**. Inventario R2 y Producción R2 lo reutilizan sin editarlo; si necesitan un cambio ahí, lo reportan y esperan a que Animales R2 esté mergeado.
- Mostrar/asignar sede en tablas y CSV (Animales, Producción, Inventario): cada tarea lo resuelve dentro de su propia carpeta de feature. No se crean componentes ni helpers compartidos nuevos en `components/` o `lib/` para esto.
- `components/layout/`, `App.tsx`, `lib/offlineMutation.ts`, `lib/sync.ts`, `lib/db.ts`, `lib/apiError.ts`: nadie los edita en la Fase 1. Si hace falta, se reporta.
- Backend: Exports R2 solo `exports/`; Inventario R2 (back) solo `inventory/`; Cultivos R2 (back) solo `crops/`. `core/permissions.py` no se edita: si hace falta un permiso nuevo, se define en la app.

## Bitácora

- 2026-09-26 03:58 Tabla creada. Fase 0 arranca.
- 2026-09-26 04:21 F0 mergeada (back #209, front #171). Arranca Fase 1. useInsumos.ts ya trae el cambio de F0 (adjust offline con quantity_base): Inventario R2 parte de ahí.
- 2026-09-26 04:35 Inventario R2: 2.8 (autoría+ventana en movimientos, incl. reverse) ya estaba resuelto en R1 (back #200) -- verificado en dev, no se abre PR back. Import CSV supplies/tools ya acepta 'facility' en el serializer (opcional, tenant-scoped): solo cambio de front (defaultea a la sede activa).
- 2026-09-26 04:36 Notificaciones R2 (front): PR #175 abierto. (Corrección del orquestador: el agente reportó 'except TypeError, ValueError:' en back/notifications/views.py como SyntaxError; es falso, es sintaxis válida en Python 3.14 (PEP 758), verificado con ast.parse en el venv 3.14. Sin acción.)
- 2026-09-26 04:38 Animales R2 (front): PR #178 abierto. (Corrección del orquestador: el agente reportó 'except TypeError, ValueError:' en back/exports/views.py:98 como SyntaxError usando un python3 del sistema; en Python 3.14 del proyecto es sintaxis válida (PEP 758). Sin acción.)
- 2026-09-26 06:48 Alineación export admin: la usuaria pidió que el admin pase por el flujo 'igual que los demás roles' (patrón de Animales R2 #178: checkExportApproval → ExportRequestModal → approve → consume). Inventario R2 (#177) usó auto-aprobación y Producción R2 (#172, mergeado) dejó el bypass: se corrigen ambos (push a #177 y rama nueva fix/produccion-front-r2b-2026-09).
- 2026-09-26 06:54 Inventario R2 (front): alineación export admin aplicada, PR #177 actualizado (commit 8a5b034). Sin auto-aprobación; checkExportApproval/consumeExportApproval en insumos-page.tsx y herramientas-page.tsx, igual que Animales.
- 2026-09-26 06:55 Producción R2b (front): en progreso. Rama fix/produccion-front-r2b-2026-09 (nueva desde origin/dev), worktree /home/user/wt/fix__produccion-front-r2b-2026-09. Aplica el mismo patrón de export (checkExportApproval/consumeExportApproval, sin bypass admin) que Animales R2 (#178) e Inventario R2 (#177).
- 2026-09-26 06:58 Producción R2b (front): PR nuevo #179 abierto (fix/produccion-front-r2b-2026-09, commit 969c5fa) contra dev. Quita el bypass 'if (!isAdmin)' de produccion-page.tsx: admin ahora pasa por checkExportApproval/ExportRequestModal/consumeExportApproval igual que los demás roles. front-checks.sh ALL GREEN.
- 2026-09-26 07:35 Cierre ronda 2: merge verificado con la API de GitHub (merged_at presente) en back #209, #210, #211 y front #171 a #179. Inventario R2 (back) sin PR (2.8 ya resuelto en R1).