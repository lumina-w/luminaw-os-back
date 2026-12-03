# TerraCore - Marca

> Última actualización: 2026-10-04
> Documento vivo, sin fecha en el nombre. La fecha de modificación va en esta cabecera.
> Contrastado con el audit de producto del plan Semilla (2026-10-02), hecho sobre la rama `stg` (back `64c2956`, front `14f4a59`, page `90e810f`). Donde este documento contradecía al audit, manda el audit. La landing se corrige en paralelo en `terracore-page` y no se toca desde aquí.
> Fuentes: `product-2026-10-04.md` (manda sobre funcionalidades disponibles), `business-model-2026-10-04.md` (oferta comercial y precios), `design-2026-10-04.md`, `context-2026-10-04.md`, `data-model-2026-10-04.md`, `README.md`, y las decisiones editoriales del 2026-09-29.
> Regla: solo se documenta lo respaldado por el proyecto o por una decisión editorial fechada. Lo que no puede determinarse queda como [PENDIENTE].
> Este documento cubre lo propio de la marca (audiencias de marca, posicionamiento, voz, pilares de contenido, vocabulario y relación entre marcas). Las reglas editoriales y los claims comerciales están en `commercial.md`; la identidad visual en `design-2026-10-04.md`; las funcionalidades en `product-2026-10-04.md`.

## Reglas editoriales vigentes

Rigen las de `commercial.md` (Reglas editoriales vigentes, 1 a 7) también para el contenido de marca: `product` manda sobre las funcionalidades, la oferta al cliente es Semilla (disponible) y Profesional (preventa con lista de espera, formulación canónica en `commercial.md`, "Oferta"), una funcionalidad no desarrollada no se comunica como disponible, el claim "-42%" no está autorizado en ningún contenido, y la información interna privada (lista en `commercial.md`, "Información interna") no se usa en TerraCore, wavival ni build in public.

## Audiencia

Documentado:

- Cliente objetivo (empresas y fincas medianas del sector agropecuario colombiano, foco en Urabá, tipo de operación): ver `product-2026-10-04.md` (Cliente objetivo; Tipo de operación).
- Segmentos por plan y comprador (decisión 2026-09-29): ver `commercial.md` (Cliente ideal).
- La expansión a Antioquia y Cundinamarca es plan interno y no se comunica como hecho.

Audiencias de marca:

- TerraCore: comprador y usuario del producto (problema del cliente).
- wavival: audiencia interesada en el proceso de construcción, decisiones técnicas y aprendizajes (ver "Relación con Lúmina W y wavival").

[PENDIENTE] Perfil de quien usa la app a diario.
[PENDIENTE] Perfil de la audiencia de wavival.

## Posicionamiento

Documentado:

- Definición y lo que TerraCore reemplaza: ver `product-2026-10-04.md` (Qué es TerraCore). Al comunicar hoy, se habla solo de los módulos disponibles en Semilla (ver `product-2026-10-04.md`, Módulos por plan).

Declaración de posicionamiento (decisión 2026-09-29): software de gestión agroindustrial que centraliza la operación y la trazabilidad de empresas y fincas agropecuarias, y reemplaza la fragmentación entre Excel, cuadernos, WhatsApp y conocimiento disperso.

[ALERTA] "Trazabilidad" no aparece como funcionalidad en `product`. Se usa en el posicionamiento por decisión, pero no se afirma como funcionalidad específica hasta que `product` la documente.

[PENDIENTE] Propuesta de valor. `product` no tiene esa sección.
[PENDIENTE] Slogan o tagline.

## Voz y tono

Documentado:

- TerraCore: voz comercial propia, orientada al problema del cliente y al producto. No es la voz personal del fundador (decisión 2026-09-29).
- Voz de TerraCore (decisión 2026-09-29): profesional, experta, clara y cercana.
- Tratamiento: de tú a tú en toda la comunicación comercial de TerraCore, nunca "usted" (decisión de la dueña, 2026-10-03; reemplaza el "usted" del 2026-09-29). Ejemplo: "Registra tus animales", no "Registre sus animales".
- Afirmaciones de impacto: "honesto, defendible, genera confianza sin fanfarronería" (criterio de la decisión comercial del 16 de julio de 2026). Hoy además rige la regla del "-42%" (ver `commercial.md`).
- Reglas de copy visible y de URLs de la UI: ver `design-2026-10-04.md` (Reglas de contenido). Idioma de la landing: español (la app, en `product-2026-10-04.md`, Qué es TerraCore; la API, en `context-2026-10-04.md`, Arquitectura).

[PENDIENTE] Descripción de la voz de wavival y su tratamiento al lector.
[PENDIENTE] Diferencias de tono entre app, landing, correo y redes.
[PENDIENTE] Uso de emojis, mayúsculas, signos y otras reglas de redacción.
[PENDIENTE] Si existe versión en inglés. El campo `locale` de los leads está en null "por ahora" (`data-model`).

## Pilares de contenido

Documentado por decisión 2026-09-29.

TerraCore, en este orden de recorrido:

1. Problemas operativos reales.
2. Educación y gestión.
3. Demostraciones del producto.
4. Funcionalidades verificadas (solo las que `product` documenta como disponibles).
5. Casos de uso.
6. Contenido comercial hacia el trial de Semilla o la lista de espera de Profesional.

Regla: no hay casos de cliente ni testimonios documentados (ver `commercial.md`, Claims no autorizados), por lo que un caso de uso no se presenta como caso de cliente real. Nada de roadmap salvo autorización pública explícita.

wavival, a nivel de enfoque (no son pilares cerrados): proceso de construcción, decisiones técnicas, aprendizajes y build in public relacionados con TerraCore.

[PENDIENTE] Definición de "demo": ver `commercial.md` (Proceso de conversión).
[PENDIENTE] Pilares concretos de wavival sobre TerraCore.
[PENDIENTE] Frecuencia y canales de cada marca.

## Temas permitidos y restringidos

Permitidos:

- TerraCore: el problema del cliente (registro en Excel, cuadernos y WhatsApp) y las funcionalidades que `product` documenta como disponibles en Semilla.
- wavival: proceso de construcción, decisiones técnicas, aprendizajes y build in public de TerraCore.

Restringidos: lo no autorizado está en `commercial.md` (Claims no autorizados y Contradicciones abiertas) y aplica igual a wavival y al build in public. Restricciones propias de marca:

- No usar información interna (CAC, LTV, churn, MRR, metas comerciales, rentabilidad, proyecciones y métricas equivalentes) en wavival ni en build in public.
- `business-model-2026-10-04.md` es un documento protegido; el sync nunca lo edita (`README`).

[PENDIENTE] Qué información técnica, de infraestructura y de seguridad se puede publicar en build in public (por ejemplo host del servidor, estado de secrets, hallazgos de seguridad). Los docs del proyecto contienen ese tipo de datos y no están clasificados.
[PENDIENTE] Lista de temas prohibidos generales (política, competidores nombrados, etc.).
[PENDIENTE] Reglas para mencionar clientes o pilotos por nombre.

## Vocabulario

Términos oficiales, tal como aparecen en la UI y en `product`:

| Concepto | Término |
|---|---|
| Producto | TerraCore |
| Planes | Semilla (disponible) y Profesional (preventa con lista de espera). Qué se comunica de cada uno: `commercial.md`, "Oferta" |
| Tipos de operación | Ganadera, Agrícola, Mixta |
| Rol `admin` | Administrador |
| Rol `operator` | Operario |
| Rol `readonly` | Colaborador |
| Módulos | Los nombres de la UI; la lista por plan está en `product-2026-10-04.md` (Módulos por plan) |
| Sede | Sede en UI, `Facility` en código |
| Acceso por sede | "acceso de un usuario a una sede", no "rol distinto por sede" (decisión del 26 de julio de 2026) |
| Prueba gratuita | Trial de 14 días sin tarjeta (beneficio temporal; ver `commercial.md`) |
| Cancelación | 30 días de aviso |

Notas:

- Se usa "Colaborador", no "Readonly" (UI y `product`).
- Se usa "Finanzas" con sus pestañas; no "Finanzas Básica" ni "Finanzas Avanzada" (nombres que usaba el modelo de negocio de julio de 2026).

[PENDIENTE] Palabras que la marca usa siempre y palabras que evita.
[PENDIENTE] Términos agrícolas o ganaderos que el público objetivo usa y que la marca debe adoptar.
[PENDIENTE] Forma oficial de nombrar los planes en material comercial ("Plan Semilla" o "Semilla").
[PENDIENTE] Glosario de siglas para el cliente.

## Identidad visual

Fuente única: `design-2026-10-04.md` (colores de marca, neutros, estados, tipografía, tokens de la landing, componentes, inconsistencias visuales conocidas y reglas de contenido). Verde profundo como primario y ámbar como acento sobre neutros cálidos; app y landing comparten paleta y tipografía.

[PENDIENTE] Logo (archivos, versiones, área de respeto, tamaños mínimos, usos incorrectos).
[PENDIENTE] Identidad visual de wavival y su diferencia con la de TerraCore.
[PENDIENTE] Estilo de fotografía e ilustración.
[PENDIENTE] Plantillas de piezas (presentaciones, redes, correo).

## Relación con Lúmina W y wavival

Arquitectura de marca (decisión 2026-09-29):

- TerraCore es un producto propio de Lúmina W.
- Lúmina W funciona como la empresa detrás del producto (Lúmina W S.A.S., `product`).
- wavival representa la perspectiva personal y técnica de Valentina.
- Valentina Ramírez es la fundadora y desarrolladora detrás de TerraCore.

Documentado en el proyecto: la organización de GitHub (`lumina-w`), los repos de otros productos y el dominio propio `terracoreapp.co` están en `context-2026-10-04.md` (Repositorios, Ambientes); el correo comercial de Lúmina W en `commercial.md` (CTAs y URLs); los leads compartidos de TerraCore, OKroot y Lúmina W en `data-model-2026-10-04.md`. Los docs de la organización viven en `lumina-w/luminaw-docs` (`README`).

Reparto de roles entre marcas (decisión 2026-09-29):

| Marca | Qué comunica | Qué no hace |
|---|---|---|
| TerraCore | Problema del cliente y producto, con voz comercial propia | No adopta la voz personal del fundador |
| wavival | Proceso de construcción, decisiones técnicas, aprendizajes, build in public sobre TerraCore | No duplica literalmente el contenido de TerraCore; no usa información interna privada |
| Lúmina W | Empresa detrás del producto | [PENDIENTE] |

[PENDIENTE] Dónde y cómo aparece "Lúmina W" en la landing, la app, correos y facturas.
[PENDIENTE] Datos legales visibles (razón social completa, NIT).
[PENDIENTE] Si el nombre completo de Valentina Ramírez aparece en material comercial de TerraCore.
[PENDIENTE] Relación de TerraCore con OKroot en la comunicación.
[PENDIENTE] Mecánica para evitar duplicación literal (por ejemplo, quién adapta el contenido y en qué orden).
