# TerraCore - Comercial

> Última actualización: 2026-12-11 (sync: precio acordado de Enterprise, ver "Enterprise")
> Contrastado con el audit de producto del plan Semilla (2026-10-02), hecho sobre la rama `stg` (back `64c2956`, front `14f4a59`, page `90e810f`). Donde este documento o `business-model-2026-10-04.md` contradecían al audit, manda el audit. La landing se corrige en paralelo en `terracore-page` y no se toca desde aquí.
> Fuentes: `product-2026-10-04.md` (manda sobre funcionalidades disponibles), `business-model-2026-10-04.md` (oferta comercial y precios), `context-2026-10-04.md`, `status-2026-10-04.md`, `roadmap-2026-10-19.md`, `data-model-2026-10-04.md`, y las decisiones editoriales del 2026-09-29.
> Regla: solo se documenta lo respaldado por el proyecto o por una decisión editorial fechada. Lo que no puede determinarse queda como [PENDIENTE].
> Este documento es el canónico de las reglas editoriales, de los claims comerciales y de la formulación de la oferta de Profesional; `brand` las referencia en vez de repetirlas. Las funcionalidades, los planes, los límites y el flujo de trial y cobro viven en `product-2026-10-04.md`, y los precios de lista en `business-model-2026-10-04.md`; aquí solo se referencian.
> Trato al cliente: de tú a tú (decisión de la dueña, 2026-10-03).
> Actualización del 2026-10-04: se ajustaron los claims de Excel, WhatsApp, notificaciones del dispositivo y exportación según lo integrado en `dev` (pendiente de promoción).
> Actualización del 2026-11-17 (decisión de la dueña: los documentos internos siguen la app de las ramas de trabajo, back y front `feature/app-improvements` y landing `feature/app-ui-components`): Enterprise se ofrece públicamente por WhatsApp; solo Semilla tiene prueba gratuita; pasan a autorizados las finanzas de Semilla (Ventas, Gastos, Personal, Histórico, Rentabilidad por animal y por cultivo), los eventos de salud (tratamientos, revisiones y cambios de estado), la importación desde Excel y, en Profesional, el ranking de lotes por margen, el aviso de sobrecosto y la mano de obra por lote. Lo que está en esas ramas y aún no en producción se marca en la columna Fuente; en qué rama está cada cosa lo dice `product-2026-10-04.md`. WhatsApp y Web Push existen pero siguen no autorizados porque están apagados.

## Reglas editoriales vigentes (decisión 2026-09-29)

1. `product` manda sobre las funcionalidades realmente disponibles. `business-model-2026-10-04.md` define la oferta comercial, pero no se usa para afirmar que una funcionalidad existe si `product` no la documenta como disponible.
2. Ante un conflicto entre documentos no se publica el claim hasta resolverlo. No se elige la versión más conveniente comercialmente.
3. Oferta al cliente (decisiones de la dueña, 2026-10-03 y 2026-11-17): se ofrecen Semilla (disponible), Profesional (preventa con lista de espera; formulación canónica en "Oferta") y Enterprise (a la medida, por WhatsApp). Solo Semilla tiene prueba gratuita: Profesional y Enterprise no tienen prueba y se pagan con el cobro normal (ver `product-2026-10-04.md`, Trial).
4. Una funcionalidad no desarrollada nunca se comunica como disponible. Puede mencionarse como futura solo con autorización pública explícita. Hoy la única autorizada es el acceso a la API en Enterprise, marcado "próximamente" (ver "Roadmap").
5. "-42%": claim no autorizado para cualquier contenido, comercial o de marca, hasta que se documenten metodología, fuente y evidencia verificable.
6. Información interna privada por defecto (ver "Información interna"). No se reproduce aquí.
7. Diferenciadores: solo capacidades verificables documentadas en `product`. Sin comparaciones con competidores, que tampoco se inventan.

## Posicionamiento y voz comercial

Ver `brand` (Posicionamiento, Voz y tono, Pilares de contenido): declaración de posicionamiento, voz, tratamiento de tú a tú, recorrido de contenido y la alerta sobre "trazabilidad".

## Objetivo comercial

Documentado:

- Validar el plan Semilla mediante el trial de 14 días sin tarjeta (`business-model-2026-10-04.md`, Fases).

Las metas numéricas (clientes, MRR, fechas de fases) son información interna y no se reproducen en este documento.

[PENDIENTE] Objetivo comercial vigente expresable sin cifras internas (por ejemplo, criterio de éxito cualitativo del trial).

## Oferta

### Disponibilidad

| Plan | Estado | Trial | Comunicación |
|---|---|---|---|
| Semilla | Disponible | Sí, 14 días sin tarjeta. Es un beneficio temporal, aún sin fecha de retiro (ver `roadmap-2026-10-19.md`) | Se comunica |
| Profesional | En desarrollo. Preventa con lista de espera (formulación canónica abajo) | No | Solo como preventa con lista de espera; qué incluye lo documenta `product` |
| Enterprise | A la medida (decisión de la dueña, 2026-11-17) | No | Tercer plan de la landing, sin precio publicado ("A la medida", "Lo armamos contigo por WhatsApp"); el botón abre WhatsApp con "Hola, quiero probar TerraCore Enterprise". Qué incluye lo documenta `product` |

**Formulación canónica de Profesional (decisión de la dueña, 2026-10-03):** Profesional está en desarrollo y se comunica como preventa con lista de espera. Para entrar a la lista, el cliente escribe por el formulario `#demo` de https://terracoreapp.co o por WhatsApp al +57 310 828 3088. No hay compra ni prueba gratuita de Profesional. Cualquier otro documento o pieza debe usar esta formulación o enlazarla, sin reescribirla.

### Semilla (`product` para funcionalidades, `business-model-2026-10-04.md` para condiciones y precio)

Funcionalidades, límites, trial, cancelación y qué pasa al vencer el trial: ver `product-2026-10-04.md` (Módulos por plan; Trial; Cobro, planes y suscripción). Precio de lista: `business-model-2026-10-04.md` (Planes); el primer cobro de fin de prueba es el precio de lista que se publica en la landing.

Condiciones comerciales (`business-model-2026-10-04.md`, Condiciones comerciales):

- Implementación en 24 horas (setup básico, invitación de usuarios, capacitación mínima). Es un proceso humano, no verificable por código.
- Soporte: el producto no tiene canal ni tiempos de respuesta (ver `product-2026-10-04.md`, Soporte y respaldos) y la landing promete WhatsApp en menos de 24 horas hábiles. [PENDIENTE] decisión comercial: canal y tiempos por plan; no se comunica ningún tiempo hasta definirlo.
- Sin mínimo de contrato.
- Cancelación con 30 días de aviso y trial de 14 días sin tarjeta: ver `product-2026-10-04.md` (Cobro; Trial).

### Enterprise (a la medida)

Se comunica como plan a la medida y se conversa por WhatsApp al +57 310 828 3088 (decisión de la dueña, 2026-11-17). No tiene prueba gratuita. Qué hay implementado (todo lo de Profesional, usuarios y sedes sin tope, registro de pérdidas en Finanzas): `product-2026-10-04.md`, Módulos por plan. La app no tiene compra ni cambio de plan: el plan se activa con un código de licencia o desde la consola interna (`product`, Cobro). `business-model-2026-10-04.md` todavía no describe Enterprise como oferta pública: lo actualiza la dueña.

Lo que la landing anuncia de Enterprise (decisión de la dueña, 2026-11-17):

- Todo lo de Profesional, usuarios y sedes sin tope, roles Administrador, Operario y Colaborador, y registro de pérdidas en Finanzas (implementado).
- Exportación CSV sin aprobación para el Administrador (en `feature/app-improvements` del back, sin commit: `exports/services.py`; el Operador sigue con solicitud y aprobación).
- Implementación acompañada con migración de históricos desde CSV o Excel, capacitación del equipo en la finca y canal directo por WhatsApp: procesos humanos, sin tiempo de respuesta comprometido.
- Acceso a la API como "próximamente": no existe una API pública para clientes (llaves por empresa, permisos, límites de uso y documentación). Es la única funcionalidad futura autorizada para comunicación pública, y solo con esa marca.

[PENDIENTE] Precio de Enterprise (la app cobra COP $10.000.000 de lista en `billing/wompi_service.py`; desde back `b486b9d` un tenant Enterprise puede tener un precio acordado propio, `Tenant.custom_price_cents`, que el cobro usa en lugar del de lista; el catálogo de producto no publica precio para Enterprise, `custom`; la landing no publica precio).

### Profesional (preventa con lista de espera)

Estado y contacto: ver la formulación canónica arriba. Precio de lista: `business-model-2026-10-04.md` (Planes). Qué hay implementado por plan: `product`. Lo que se prometía y `product` no documenta queda en "Claims no autorizados".

Decisiones abiertas del audit que afectan la oferta (IVA y factura, facturación anual y descuentos, cómo se compra o se cambia de plan, si se muestra el monto del cobro de fin de trial): ver `open-findings-2026-10-04.md`, "Product decisions". Lo que dicen la landing y los Términos al respecto está en "Claims no autorizados".

[PENDIENTE] Términos del programa de referidos y comisiones (existe `Tenant.referral_code`; el modelo de negocio los menciona sin condiciones).
[PENDIENTE] Fecha de apertura de Profesional y cómo se contratará y cobrará cuando abra.

## Cliente ideal

Documentado:

- Cliente objetivo (empresa o finca del sector agropecuario colombiano, foco en Urabá, tipo de operación ganadera, agrícola o mixta): ver `product-2026-10-04.md` (Cliente objetivo; Tipo de operación).
- Semilla: operación pequeña de 2 a 3 personas que quiere probar antes de invertir y salir de Excel y WhatsApp (`business-model-2026-10-04.md`, Planes).
- Profesional (operación mixta compleja, equipo de 5 a 10): preventa con lista de espera (ver la formulación canónica en "Oferta"); se comunica solo lo que `product` documenta.
- Comprador (decisión 2026-09-29): dueño, gerente o administrador responsable de la operación.
- Criterios de descalificación: no se definen por ahora (decisión 2026-09-29).

[PENDIENTE] Tamaño de operación medido (hectáreas, cabezas de ganado, empleados) del cliente Semilla.
[PENDIENTE] Revisión del cliente objetivo (`product` lo marca "pendiente de revisión").

## Problemas que resolvemos

Documentado: el problema que TerraCore reemplaza (registro en Excel, cuadernos y WhatsApp, y la fragmentación de la operación) está en `product-2026-10-04.md` (Qué es TerraCore) y en `brand` (Posicionamiento).

[PENDIENTE] Dolores del cliente en sus propias palabras. No hay investigación documentada.
[PENDIENTE] Costo del problema en cifras verificadas.
[PENDIENTE] Problemas por segmento.

## Diferenciadores

Capacidades verificables documentadas en `product` y disponibles en Semilla. No hay comparación con competidores. Son las de la tabla "Autorizados" (Claims comerciales), con estas precisiones:

- Alcance por sede: en Semilla (tope de 1 sede) el selector de sede no aparece, así que este diferenciador solo se ve con Profesional.
- Trabajo sin conexión: cada registro se versiona y los conflictos se detectan.

Documentadas en `product` pero no disponibles en Semilla (no usar como diferenciador de Semilla): exportación CSV con flujo de aprobación, herramientas, rol Colaborador, compras y proveedores, rentabilidad por lote; registro de pérdidas solo en Enterprise.

## Proceso de conversión

Disponible hoy (Semilla):

1. Landing de TerraCore.
2. Trial de 14 días sin tarjeta, self-serve.
3. Implementación en 24 horas.
4. Al vencer el trial: ver `product-2026-10-04.md` (Trial).

Captura de leads: el formulario `#demo` de la landing. Almacenamiento, campos y aviso por correo: ver `data-model-2026-10-04.md` (Almacenamiento fuera del backend).

Profesional: lista de espera por el formulario `#demo` o por WhatsApp (ver "Oferta"); no hay trial ni compra.

Enterprise: conversación por WhatsApp desde el botón de la landing (ver "Oferta"); no hay trial ni compra en la app.

[PENDIENTE] Definición de "demo": qué incluye, quién la da y cómo se agenda (solo el trial está documentado como disponible).
[PENDIENTE] Decidir si el comportamiento al vencer el trial sin tarjeta ni cancelación programada se comunica así y qué mensaje recibe el cliente (los avisos de prueba, ver `product-2026-10-04.md`, Trial).
[PENDIENTE] Tiempo de respuesta y seguimiento de un lead entrante.
[PENDIENTE] Uso comercial de los códigos de licencia (`LicenseCode`): quién los entrega y cuándo.
[PENDIENTE] Prospección activa: ningún doc la define.

## CTAs y URLs

URLs de la landing, la app y staging: ver `context-2026-10-04.md` (Ambientes).

| Elemento | Valor | Fuente |
|---|---|---|
| Formulario de leads | Ancla `#demo` de la landing (`ContactForm.astro`), endpoint `/api/lead` | `context` |
| CTA principal | Trial de 14 días sin tarjeta (Semilla) | `product` |
| Landing | https://terracoreapp.co | decisión de la dueña, 2026-10-03 |
| WhatsApp | +57 310 828 3088 | decisión de la dueña, 2026-10-03 |
| Lista de espera de Profesional | Formulario `#demo` de la landing y WhatsApp | decisión de la dueña, 2026-10-03 |
| Enterprise | Botón "Escríbenos por WhatsApp" de la landing, que abre WhatsApp con "Hola, quiero probar TerraCore Enterprise" | decisión de la dueña, 2026-11-17; `terracore-page` `src/utils/constants.ts` |
| Correo comercial | contact@luminaw.co | decisión comercial del 2026-07-16; no es canal de la lista de espera |

[PENDIENTE] Texto exacto de cada botón de la landing.
[PENDIENTE] URL de registro o inicio del trial.
[PENDIENTE] URL de precios y de Términos y Privacidad.
[PENDIENTE] Dominio de staging de la landing (`changelog` cita "www-stg"; `context` no lo lista).
[PENDIENTE] Agenda. Perfiles de redes sociales. Confirmar que el correo comercial sigue vigente.

## Objeciones

No hay objeciones documentadas.

Compromisos documentados que se pueden citar (no son objeciones registradas): los de "Condiciones comerciales" (implementación, sin mínimo de contrato, cancelación, trial) y además:

- Ventana de 90 días para entrega y borrado de datos (Términos y Privacidad, `status` #104): es lo que dicen los textos, pero el audit no la encuentra en el producto (ver "No autorizados").
- La cancelación no borra datos: el corte se aplica y la cuenta queda en solo lectura hasta la fecha efectiva (`data-model`, `product`).

[PENDIENTE] Lista de objeciones reales recibidas y respuesta aprobada a cada una.

## Claims comerciales

### Autorizados (verificados en `product`)

Fuente "rama" = está en `feature/app-improvements` (back y front), sin integrar a `dev` ni en producción; se autoriza por la decisión de la dueña del 2026-11-17 de alinear los documentos con las ramas de trabajo. Antes de publicar un claim marcado "rama" en una pieza que llega a clientes hoy, conviene confirmar que ya está en producción.

| Claim | Fuente |
|---|---|
| Trial de 14 días sin tarjeta, solo plan Semilla (beneficio temporal); Profesional y Enterprise sin prueba gratuita | `product`, Trial; decisiones 2026-09-29 y 2026-11-17 |
| Profesional en preventa con lista de espera (contacto: formulario `#demo` y WhatsApp) | Decisión de la dueña, 2026-10-03 |
| Enterprise a la medida, por WhatsApp: todo lo de Profesional, usuarios y sedes sin tope, registro de pérdidas en Finanzas | Decisión de la dueña, 2026-11-17; `product`, Módulos por plan |
| Funciona sin conexión en todos los módulos operativos, Sedes y los registros de Finanzas; Panel y las cifras de Finanzas se calculan en el dispositivo. Siempre requieren conexión: ingreso, registro, cambio de contraseña, licencia, pago con tarjeta, anular un lote y subir fotos o documentos | `product`, Offline-first (los registros de Finanzas, rama) |
| Alertas de próxima dosis en la app (Alertas y calendario), una vez registrada la fecha | `product`, Salud animal |
| Salud animal con vacunaciones, tratamientos, revisiones y cambios de estado de cada animal; el producto aplicado se descuenta del inventario | `product`, Salud animal (rama) |
| Cultivos por categoría, con cierre de ciclo (cosecha final, pérdida total, renovación) y pérdidas parciales | `product`, Cultivos (rama) |
| Producción pecuaria y agrícola, ligada a sus animales o a su ciclo de cultivo, con salidas y ajustes de existencias | `product`, Producción (rama) |
| Módulos según tipo de operación (ganadera, agrícola, mixta) | `product` |
| Semilla: 1 sede y hasta 5 usuarios, roles Administrador y Operario | `product`, Módulos por plan |
| Importación con plantilla desde CSV o Excel (`.xlsx`) en Animales, Cultivos, Insumos, Producción y Salud Animal (solo Administrador; Herramientas desde Profesional) | `product`, Importación (Excel en `dev`) |
| Finanzas en Semilla: Resumen con resultado, caja y saldos; Ventas, Gastos y Personal con sus cobros y pagos; Histórico; Rentabilidad por animal vendido y por cultivo | `product`, Finanzas (rama) |
| Profesional: rentabilidad por lote con su margen, ordenada de mayor a menor, con mano de obra por lote y aviso cuando el costo supera el ingreso | `product`, Finanzas (rama) |
| Finanzas por sede, con 2 o más sedes (desde Profesional) | `product`, Finanzas (Histórico por sede en `dev`) |
| Cancelación con 30 días de aviso, pago con Wompi, historial de pagos | `product` |
| Sin mínimo de contrato, implementación en 24 horas (proceso humano, no verificable por código) | Oferta en `business-model-2026-10-04.md` |

### No autorizados: no usar en contenido público

| Claim | Motivo |
|---|---|
| "-42%" (cualquier redacción) | Sin metodología, fuente ni evidencia verificable. Autorizable solo tras documentarlo (decisión 2026-09-29) |
| Profesional como plan disponible o contratable hoy; Profesional o Enterprise con prueba gratuita | Profesional solo existe como preventa con lista de espera y solo Semilla tiene prueba (decisiones 2026-10-03 y 2026-11-17). El recuadro "Prueba el plan..." de la app es un defecto conocido (ver `product`, Trial) |
| Costos fijos y variables; costo de salud por lote | No se calculan: los costos fijos y variables de Enterprise y el costo de salud de un lote valen 0 (`product`, Finanzas; `data-model`) |
| "TerraCore agenda el refuerzo y actualiza el estado de salud del animal" (solo); avisos de vacunas por correo | El estado cambia solo con un evento "Cambio de estado" que registra la persona; no hay correos de avisos (ver `product`, Salud animal y Correos). Las alertas dentro de la app sí existen (ver Autorizados) |
| "Cada pérdida registrada" como función de todos los planes | Las pérdidas de cultivos, las salidas de lote y las muertes existen en todo plan, pero el registro de Pérdidas de Finanzas es solo de Enterprise (`product`, Finanzas) |
| "Varias sedes", accesos por sede o vista por sede sin decir el plan | Semilla tiene 1 sede y ahí no aparece el selector de sede (`product`, Módulos por plan) |
| Soporte con tiempos de respuesta por plan (48 a 72 h, 24 a 48 h, 24 h, "WhatsApp en menos de 24 horas hábiles") | Sin canal, herramienta ni SLA en el producto (ver "Condiciones comerciales") |
| "Copia de seguridad automática cada noche" | Sin respaldo verificado (ver `product`, Soporte y respaldos, y `operations`, Backups) |
| Export completo en CSV y borrado de datos a los 90 días del cierre de la cuenta | No existen (ver `product`, Importación y exportación); Semilla no exporta |
| Avisos por WhatsApp ("recibe tus alertas por WhatsApp") | El envío y el webhook de entrega existen en el código (ver `product`, Notificaciones), pero no sale nada hasta que la dueña configure Meta Business (`operations`, WhatsApp); sin fecha. Aunque la app ya muestra la opción en las preferencias, no se comunica como disponible |
| Notificaciones en el dispositivo (push) de la app instalada | Web Push existe en `feature/app-improvements` (ver `product`, Notificaciones), pero falla cerrado: `WEBPUSH_ENABLED` está apagado por defecto y no hay llaves VAPID configuradas. No se comunica hasta que esté activo en producción |
| "Cultivos, Finanzas, Sedes o el Panel requieren conexión"; "Lo único que necesita internet es pagar con tarjeta" | Falsos: ver `product`, Offline-first |
| Facturación mensual o anual, descuentos por contratación anual, factura electrónica (Decreto 358 de 2020), "IVA no incluido" | Solo existe cobro mensual de 30 días, sin IVA sumado, sin factura ni recibo (ver `product`, Cobro). Los Términos (sección 5) además hablan de "mensual o anual" y de suspensión tras 30 días de mora, mientras el back pasa a solo lectura en el primer cobro fallido (audit) |
| "Pedido programado" de insumos, "rentabilidad visible en el dashboard" | No existen; la rentabilidad está en Finanzas, no en el Panel |
| "Siempre accesible 24/7" | Los Términos hablan de mejor esfuerzo, sin SLA |
| Cifras de ejemplo del hero y de los módulos ("41 saludables", "3 refuerzos vencidos", "+3% producción" y las del Panel de muestra) | Son ejemplos fijos, no datos reales |
| Reportes a medida, exportación para contabilidad, API para ERP como disponible (solo se anuncia "Acceso a la API (próximamente)" en Enterprise), DIAN/NIIF; forecasting financiero, multi-moneda, reportes PDF automatizados, facturación electrónica completa | Roadmap no autorizado para comunicación pública o fuera de alcance del MVP (`roadmap`) |
| SLA formal 99.9% | Sin SLA: los Términos hablan de mejor esfuerzo |
| Onboarding "sin errores" | Sin evidencia |
| Exportación CSV como beneficio de Semilla | Semilla no la incluye (`product`); la app no muestra el botón en Semilla |
| Verificación de identidad o NIT como sello de confianza para terceros | Es una revisión manual opcional del equipo interno, sin criterio publicado (`product`, Cuenta) |
| Testimonios o casos de cliente (y presentar un caso de uso como caso de cliente real) | No hay ninguno documentado |
| Comparaciones con competidores | No documentadas |

## Roadmap

Funcionalidades futuras autorizadas para comunicación pública: el acceso a la API en Enterprise, marcado "próximamente" (decisión de la dueña, 2026-11-17).

[PENDIENTE] Lista de funcionalidades futuras que la fundadora autorice comunicar, con la redacción aprobada.

## Información interna

Privada por defecto. No se usa en contenido público ni se reproduce en este documento:

- CAC
- LTV
- churn
- MRR
- metas comerciales internas
- rentabilidad interna
- proyecciones financieras
- métricas internas equivalentes

Las hipótesis internas viven en `business-model-2026-10-04.md` (protegido del sync). Solo se usan en contenido público con autorización explícita posterior.

## Contradicciones abiertas (no se convierten en claims)

- Trial en código: resuelto por el audit en la app (ver `product`, Trial). Sigue abierto el mensaje de la landing, que vende "diagnóstico gratis y luego 14 días" (la landing se corrige en paralelo).
- Landing pública y planes: la rama `feature/app-ui-components` de la landing ya muestra los tres planes (Semilla, Profesional en preventa y Enterprise a la medida). Lo publicado puede seguir distinto hasta que esa rama llegue a producción.
- Botón de Enterprise: abre WhatsApp con "Hola, quiero probar TerraCore Enterprise", mientras la regla es que Enterprise no tiene prueba (decisión del 2026-11-17). La dueña decide si cambia el texto del mensaje.
- Recuadro "Prueba el plan Profesional" (y "Prueba el plan Enterprise") en Suscripción: contradice la regla de prueba; es un defecto del front pendiente de corregir (ver `product`, Trial).
- Pilotos en Urabá: el modelo de negocio los cita como origen del "-42%". Su existencia y alcance no están documentados; `status` marca "clientes pagando" como pendiente de confirmar.

---
*Sincronizado: 2026-12-11 | Commits revisados: terracore-back cca3bb1, terracore-front 6f28bab, terracore-page f72a3b3*
