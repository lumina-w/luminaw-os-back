# TerraCore - Checkpoint

> Última actualización: 2026-10-04
> Copia del checkpoint de cada repo fuente, generada por el sync. Si difiere, manda el del repo.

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

Pendiente (detalle en docs/ROADMAP.md): configuración de Meta para WhatsApp por la dueña, push del dispositivo (tarea aparte, unos 3 a 5 días), webhook de estado de entrega de Meta, el servidor no revierte stock al editar o borrar un lote ya sincronizado, los formatos de encabezado de Excel difieren entre front y back, y los topes de tamaño y filas están duplicados a mano. El secret PROMOTE_TOKEN y los checks requeridos en Settings siguen siendo cosa de la usuaria.

## terracore-page

Fuente: `.claude/CHECKPOINT.md` en `dev`.

Estado al 2026-09-23 13:30 UTC. Cambio en curso: PR de chore/unify-git-ci-flow.

Flujo git y CI unificado en los seis repos de producto (terracore-back, terracore-front, terracore-page, okroot-back, okroot-front, okroot-page). Regla completa en CLAUDE.md § Shared git flow, bloque idéntico en los seis entre los marcadores shared-git-flow:start/end. Archivos byte-idénticos en los seis: automerge-dev.yml, commit-lint.yml, pr-title.yml, validate-pr-base.yml, delete-merged-branches.yml, promote-dev-to-stg.yml y .commitlintrc.json (tipos y scopes cerrados, scope obligatorio, 72 caracteres; seo y a11y incluidos como scopes). Sin hooks locales: lefthook y commitlint.config.js salieron de terracore-page. Dependabot excluido del auto-merge y con prefijos chore(deps)/chore(ci).

Bloqueo: el secret PROMOTE_TOKEN no existe en ningún repo. automerge-dev.yml y promote-dev-to-stg.yml lo necesitan: hasta que exista, el job enable falla con error explícito y los PR de esta unificación quedan abiertos sin auto-merge. Cuando exista, re-correr el job enable de cada PR.

Pendiente de la usuaria en Settings de cada repo (Claude no tiene permiso de admin): agregar como checks requeridos en dev "PR base must follow dev -> stg -> main" (solo terracore-back y terracore-front lo tienen hoy) y "PR title (Conventional Commits)" (ninguno lo tiene).
