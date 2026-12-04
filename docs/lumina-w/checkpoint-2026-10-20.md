# Lúmina W - Checkpoint

> Última actualización: 2026-10-20
> Copia del checkpoint de cada repo fuente, generada por el sync. Si difiere, manda el del repo.

## blog-w

Fuente: `-` en `dev`.

Sin checkpoint en el repo.

## luminaw-page

Fuente: `-` en `dev`.

Sin checkpoint en el repo.

## terracore-back

Fuente: `.claude/CHECKPOINT.md` en `dev`.

Estado al 2026-10-04. Cambio en curso: actualización de la documentación (README, docs/*.md y agents.md) en la rama claude/hopeful-ramanujan-4ot0ik, cortada de dev en 22207c4, sin commit todavía.

Ya en dev, pendiente de promoción a stg y main (PR #257 y #258): un admin no puede modificar a otro admin (rol, estado y baja devuelven 403); la sede es obligatoria al crear animales, cultivos, lotes, insumos, herramientas, compras y pérdidas por REST, importes y /sync/ (400 facility_required, los registros anteriores siguen editables, vacunas y proveedores quedan fuera, los importes aceptan facility en la raíz); importar desde Excel (.xlsx, campo `file` multipart, openpyxl, core/spreadsheet.py); tipo de cultivo Hortalizas (migración crops 0002); notificaciones por WhatsApp Cloud API con preferencias opt-in (GET/PATCH /notifications/preferences/, migración notifications 0007, tarea Celery con reintentos, variables WHATSAPP_*). Suite: 1999 pasan y 32 se saltan (la suite completa exige Python 3.14).

Verificado: las notificaciones push del dispositivo (PWA) no existen.

Pendiente (detalle en docs/ROADMAP.md): configuración de Meta para WhatsApp por la dueña, push del dispositivo (tarea aparte, unos 3 a 5 días), webhook de estado de entrega de Meta, el servidor no revierte stock al editar o borrar un lote ya sincronizado, los formatos de encabezado de Excel difieren entre front y back, y los topes de tamaño y filas están duplicados a mano. La promoción diaria dev -> stg la hace promote-dev-to-stg.yml; stg -> main la mergea la usuaria a mano.

## terracore-front

Fuente: `.claude/CHECKPOINT.md` en `dev`.

Estado al 2026-10-04. Cambio en curso: actualización de la documentación (README y docs/*.md) en la rama claude/hopeful-ramanujan-4ot0ik, cortada de dev en 920cc44, sin commit todavía.

Ya en dev, pendiente de promoción a stg y main (PR #220 y #221): sin exportar CSV en Semilla (el botón solo se pinta si `csvExport` de `useModuleAccess` es true); importar desde Excel (.xlsx) además de CSV (`lib/importFile.ts`, `read-excel-file`, siempre se envía `records`); aviso del lote de producción sin conexión corregido, con el descuento provisional de insumos en el dispositivo (`lib/localEffects.ts`, tabla `local_effects`); sede obligatoria al crear (`useWriteFacility`, `FacilityRequiredModal`) y guía del primer ingreso en el Panel (`OnboardingGuide`); tipo de cultivo Hortalizas (`HOR`); un admin no modifica a otro admin (la interfaz oculta las acciones, el backend las rechaza); pantalla de preferencias de WhatsApp en `/actividad/preferencias`.

Verificado: las notificaciones push del dispositivo (PWA) no existen, el service worker es el de Workbox generado y no tiene manejador `push`. Suite: 133 archivos de test y 1545 tests.

Pendiente (detalle en docs/roadmap-2026-10-19.md): configuración de Meta para WhatsApp por la dueña, push del dispositivo (tarea aparte, unos 3 a 5 días), webhook de estado de entrega de Meta, el servidor no revierte stock al editar o borrar un lote ya sincronizado, los formatos de encabezado de Excel difieren entre front y back, y los topes de tamaño y filas están duplicados a mano. El secret PROMOTE_TOKEN y los checks requeridos en Settings siguen siendo cosa de la usuaria.

## terracore-page

Fuente: `.claude/CHECKPOINT.md` en `dev`.

Estado al 2026-10-04.

El sitio (landing) no cambió en esta tanda: los cambios del 2026-10-03/04 (sede obligatoria, importación Excel, Hortalizas, WhatsApp, sin exportación en Semilla, descuento local sin internet) se hicieron en terracore-back y terracore-front y están en dev, pendientes de promoción a stg.

Pendiente de revisar en el contenido de la landing (constants.ts y public/llms.txt, fuera del alcance de esta actualización de documentos):

- FAQ "¿Funciona sin internet?": dice que Cultivos, Finanzas, Sedes y el dashboard requieren conexión; hoy todos los módulos funcionan sin internet (solo el pago con tarjeta la necesita).
- FAQ "¿Puedo migrar desde Excel?" y llms.txt: hablan solo de plantillas CSV; ahora se importa también .xlsx.

Flujo git y CI: regla completa en CLAUDE.md § Shared git flow.

Pendiente de dependencias: `pnpm audit` sigue con `http-cache-semantics` (parche 4.3.0 bloqueado por la regla de 24 h de `minimumReleaseAge` hasta ~2026-10-05 03:00 UTC; override programado) y `braces` (sin versión parcheada en npm; ignorado con `auditConfig.ignoreGhsas` en `pnpm-workspace.yaml`, quitar la entrada cuando exista el parche).

## okroot-back

Fuente: `-` en `dev`.

Sin checkpoint en el repo.

## okroot-front

Fuente: `.claude/CHECKPOINT.md` en `dev`.

# Checkpoint

## Current state
- Branch `feat/bottom-nav-everywhere`, based on `dev` at 8b809bb (design system v2 migration, #57).
- UI runs on OKroot design system v2.0 (`docs/DESIGN-SYSTEM.md`).
- Four gates green locally: typecheck, lint, test (54 files, 304 tests), build.

## What this change did (issue #60)
- The bottom nav now renders from the app shell (`src/shared/layout/PhoneFrame.tsx`) instead of `MainLayout`,
  so it stays visible on every signed-in screen, including detail screens (scan detail, recipe detail,
  shopping list, Mi lista, CSV upload), Terms, Privacy and 404.
- Hidden on `/profile` (as the issue asks) and on the auth / onboarding flow (`/`, `/login`, `/register`,
  `/reset-password`, `/confirm-email`, `/onboarding`), and whenever the user is signed out.
- Visibility rule lives in `src/shared/layout/bottomNavVisibility.ts` with unit tests.
- Screens that newly show the nav got `pb-[120px]` so content is not hidden behind it.
- `docs/DESIGN-SYSTEM.md` updated (§8 Bottom nav, §9 screen patterns, §13 history).

## Pending
- Visual check on a real device/browser of the newly covered screens (not run by the agent).
- Confirm with product that hiding the nav on onboarding and auth screens is intended
  (the issue only names profile as the exception).

## okroot-page

Fuente: `-` en `dev`.

Sin checkpoint en el repo.

## agents

Fuente: `-` en `main`.

Sin checkpoint en el repo.
