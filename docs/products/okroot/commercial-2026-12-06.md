# Commercial: OKroot

Última actualización: 2026-12-06

Fuente: documentación existente en este repo (`product`, `context`, `roadmap`, `status`, `data-model`) más las decisiones de la fundadora del 2026-09-29 y del 2026-10-02 (ver `decisions`), marcadas como [DECISIÓN]. Lo no documentado va como [PENDIENTE]. Lo que puede leerse como consejo médico, diagnóstico, tratamiento o garantía de seguridad va como [REQUIERE_REVISIÓN]. Reglas de voz en `brand`.

## Objetivo comercial

- [DECISIÓN] Estado público: early access. El producto es funcional, pero se comunica como acceso anticipado.
- Modelo en código: freemium (Free y Pro). [DECISIÓN] 2026-10-02: Free con 30 escaneos al mes, Pro a COP 59.900 al mes o COP 449.000 al año, sin prueba gratis (ver `decisions-2026-10-02.md`, D2). Comunicación pública del modelo: ver "Bloqueos".
- Objetivo, metas de usuarios, ingresos o conversión, y fechas: [PENDIENTE]. El roadmap no tiene fechas verificables.
- Modelo de negocio oficial (`business-model`): protegido y ausente de este repo. [PENDIENTE]
- Cupos de early access: `EARLY_ACCESS_SPOTS = 17` en la landing. Si se comunica el número públicamente: [PENDIENTE].

## Oferta

[DECISIÓN] OKroot se presenta como herramienta informativa, no como sustituto de orientación profesional.

Funcionalidades disponibles (`product`), descritas por lo que hacen:
- Escáner de etiquetas: lee la foto de una etiqueta y muestra lo encontrado (ingredientes, marca, motivo si la foto no se lee) y un resultado según el perfil de la persona. Historial.
- Diario de comidas offline-first y registro diario de indicadores personales.
- Biblioteca de recetas, favoritos y lista de compras.
- Mercado semanal.
- Insights semanales.
- Sincronización offline.
- [DECISIÓN] 2026-10-02: OKroot debe funcionar offline, escáner incluido (`decisions-2026-10-02.md`, D1). Hoy el escáner necesita servidor y un escaneo sin red se procesa al volver la señal.
- Landing con 16 recetas sin gluten y waitlist.

No disponibles, no comunicar como existentes: "qué hay en mi nevera" (fase 2).
Sincronizado 2026-12-06: la exclusión de recetas por ingredientes trigger confirmados del usuario ya existe en el código (`apps/recipes/services.py`, `get_available_recipes_for_user`). Si se comunica es decisión comercial: [PENDIENTE].

Funcionalidades experimentales o con contradicciones abiertas: no se convierten en claims.
- Macros del escáner: el back guarda `kcal`, el front espera `calories` y no se muestran (`status` #1). No comunicar.
- Cuota de escaneos: valor decidido (30 al mes, D2); el back, la app y la landing ya aplican y muestran 30 al mes (`status` #2, sincronizado 2026-12-06).
- Pagos, Pro, checkout y URLs de retorno de email y pagos: No comunicar. Sincronizado 2026-12-06: las URLs del back ya apuntan a rutas del front en `app.okroot.co` y `expire_subscriptions` corre por cron a las 02:15 (`ops/install-cron.sh`); la contradicción abierta es el precio Pro (USD 4.99 mensual por Stripe en back y app frente a COP en la landing, `status` #2).
- Confirmación de email: No comunicar. Sincronizado 2026-12-06: el front ya tiene la ruta `/confirm-email` (`product`).
- Escáner v2 (marca, macros, motivos de ilegibilidad) y fase 3: "integración del deploy del front pendiente" (`roadmap`). Solo comunicar lo verificable en la app en vivo: [PENDIENTE].
- Insights glucémicos, registro de glucosa y de piel: [REQUIERE_REVISIÓN], no comunicar hasta decidir.

## Cliente ideal

- Personas con celiaquía, diabetes y/o intolerancia a la lactosa en LATAM, usuarias de celular (PWA).
- Perfil detallado y país prioritario: [PENDIENTE].
- Pasarela de pago para COP: necesaria por la decisión D2 (`decisions`). Cuál: [PENDIENTE].

## Problemas que resuelve

[DECISIÓN] Pilar V1: problemas cotidianos relacionados con entender etiquetas.
- Entender qué dice una etiqueta de un producto empacado.
- Llevar un registro de lo que se come.
- Encontrar recetas y armar la compra.

Texto oficial de la `PainSection`, jerarquía de dolores y evidencia: [PENDIENTE].
[REQUIERE_REVISIÓN] No formular el problema como "saber si un producto es seguro o apto", ni como manejo de la condición médica.

## Diferenciadores

Documentados como características, no como ventajas comparadas:
- Resultado del escáner según el perfil de la persona.
- Offline-first con sync idempotente. [DECISIÓN] 2026-10-02: el escáner también debe funcionar offline (D1). Hasta implementarlo, no comunicar el escáner como offline.
- Recetas con reglas nutricionales internas validadas en el modelo. [REQUIERE_REVISIÓN] antes de comunicar.
- Construcción en público como diferenciador de relación con la comunidad. [PENDIENTE] confirmar.

Comparación contra alternativas y competidores: [PENDIENTE]. Contenido de `Comparison` no documentado.

## Conversión

Embudo documentado:
1. Landing `okroot.co`: `Hero`, `PainSection`, `HowItWorks`, `Comparison`, `Features`, `Founder`, `Pricing`, `Waitlist`, `FaqSection`.
2. Waitlist: nombre, email, mensaje opcional, consentimiento obligatorio, honeypot y reto Cloudflare Turnstile; se envía a la API pública de leads de Lúmina OS (`/api/public/v1/leads/`), solo en builds de producción con sus variables configuradas (`product`, `25b4489`). Si esas variables están en Vercel: No verificado.
3. Acceso a la app.
4. Uso. Pago y upgrade: bloqueados en comunicación pública.

Analítica: GA4 con consentimiento. Metas y métricas: [PENDIENTE].
Secuencia de email tras el waitlist: [PENDIENTE].
`Pricing` de la landing: bloqueada en comunicación pública mientras existan las contradicciones. [PENDIENTE] decidir si se oculta en la landing.

## CTAs y URLs

[DECISIÓN] CTA provisional: acceso o registro únicamente si existe una URL funcional y verificable. No se inventan URLs.

Encontradas en la documentación (todas sin verificación en vivo desde esta sesión, la red de salida devolvió sin respuesta; una URL documentada no equivale a verificada):

| Uso | URL | Fuente | Verificada |
|---|---|---|---|
| Landing | `https://okroot.co` | `context` | No |
| "Entrar a la app" (CTA de la landing) | `https://app.okroot.co` | `product` | No |
| API prod (interna, no es CTA) | `https://app.okroot.co/api` | `context` | No |

- Único candidato a CTA de acceso: `https://app.okroot.co`. Estado: [PENDIENTE] verificación manual.
- La app se sirve en la raíz (`vite.config` con `base: "/"`, `BrowserRouter` con `basename` igual a `BASE_URL`). Si `https://app.okroot.co` entrega la app: [PENDIENTE] verificar.
- Rutas de registro y login de la app: `/register` y `/login`. Registro abierto al público o solo por invitación durante early access: [PENDIENTE].
- CTA de waitlist: formulario de la landing con POST a la API pública de leads de Lúmina OS (`PUBLIC_LEAD_API_URL`). Sin sus variables el botón queda deshabilitado.
- Texto del CTA (ejemplos de estilo, sin aprobar): "Entrar a la app", "Únete al acceso anticipado". [PENDIENTE]
- URLs prohibidas en público: `root.wavival.dev` y sus variantes (`root-api.wavival.dev`, `wavival.dev/root`), `/billing/success` y `/billing/cancel` del back. Desactualizadas o inconsistentes.

## Objeciones

Sin respuestas oficiales documentadas. [PENDIENTE]
`FaqSection` y `/preguntas` existen, su contenido no está en los docs.
Objeciones previsibles a resolver antes de publicar: "¿puedo confiar en el resultado?", "¿reemplaza a mi nutricionista o médico?", "¿qué pasa con mis datos de salud?", uso de IA, "¿cuánto cuesta?".
- La respuesta base a las dos primeras es la decisión de posicionamiento: herramienta informativa, no sustituye orientación profesional. Redacción exacta: [PENDIENTE].
- Datos personales: los textos legales son preliminares (`okroot-page/README.md`). Respuesta: [PENDIENTE].
- Costo: respuesta bloqueada, ver "Bloqueos".

## Claims demostrables

Solo afirmaciones verificables en el producto en vivo o en el código. Antes de publicarlas, verificar en la app en vivo. Tras el estado de acceso: [PENDIENTE].

- Existe una app web (PWA) para personas con celiaquía, diabetes y/o intolerancia a la lactosa.
- Permite fotografiar una etiqueta y ver el análisis que devuelve la herramienta, con historial.
- Funciona sin conexión para registrar comidas, la lista de compras y escaneos diferidos, que se sincronizan después. El escáner todavía no entrega resultado sin red (D1).
- Tiene diario de comidas, recetas, favoritos, lista de compras y mercado semanal.
- La landing publica 16 recetas sin gluten. [REQUIERE_REVISIÓN] por el término "sin gluten" (ver abajo).
- Se puede unir a la lista de acceso anticipado, con consentimiento explícito.
- El producto está en desarrollo activo. Verificable en el historial de commits.

Prohibido sin evidencia: precisión del escáner, resultados de salud, número de usuarios, testimonios, ahorros, seguridad de productos o recetas.
Métricas de precisión del modelo del escáner: [PENDIENTE].

## Bloqueos vigentes

[DECISIÓN] 2026-09-29: bloqueado el contenido público sobre precios, límites Free/Pro y prueba de 7 días hasta resolver las contradicciones.

[DECISIÓN] 2026-10-02: las contradicciones se resuelven con los valores de la landing, sin prueba, y Free con 30 escaneos al mes (`decisions-2026-10-02.md`, D2). Falta implementarlo en el back y en la app. Levantar el bloqueo de publicación antes de eso: [PENDIENTE].

[PENDIENTE] Sincronizado 2026-12-06: el límite Free de 30 al mes y la ausencia de prueba ya están implementados en back, app y landing; lo que falta implementar es el precio Pro en COP y el plan anual (back y app: USD 4.99 mensual por Stripe, `apps/payments/constants.py`, `config/settings/base.py`, `src/features/payments/constants.ts`). La línea anterior no se edita por ser [DECISIÓN].

| Tema | Valor decidido (2026-10-02) | Pendiente de implementar |
|---|---|---|
| Límite Free | 30 escaneos por mes | Implementado: back, app (`/upgrade`, `PricingCards`, `UpgradePrompt`) y landing dicen 30 al mes (sincronizado 2026-12-06) |
| Precio Pro | COP 59.900 al mes o COP 449.000 al año | Back y app cobran USD 4.99 al mes por Stripe (único proveedor; ARS y MercadoPago se retiraron), sin plan anual |
| Prueba de 7 días | No hay | Retirada de la landing |
| Ahorro anual 38 % | Se mantiene, depende del precio anual | Plan anual inexistente en back y app |

Regla mientras dure el bloqueo (hasta que el producto cobre lo decidido): no publicar montos, cuotas, "plan gratuito de X escaneos", "prueba gratis", "38 %" ni comparaciones de precio. Se puede decir "early access" sin detallar el modelo.

## Claims [REQUIERE_REVISIÓN]

1. Resultado del escáner (`ok`, `caution`, `no`, "veredicto") y nivel de riesgo (`safe`, `trace_risk`, `contains`): pueden leerse como diagnóstico o garantía de seguridad.
2. Cualquier uso de "seguro", "apto" o "sin riesgo": prohibido como claim absoluto por [DECISIÓN].
3. "Contaminación cruzada" e "ingredientes ocultos": afirman detección de riesgos que un modelo de IA puede omitir.
4. Recetas "aptas", "sin TACC", "sin lactosa", "sin azúcar", "bajo IG" y "sin gluten": pueden leerse como garantía de seguridad, sin certificación documentada.
5. "Beneficios con fuente" en las recetas de la landing: posible claim de salud, contenido no documentado.
6. Registro de glucosa e insights glucémicos: pueden leerse como monitoreo o consejo de manejo de la diabetes.
7. Estado de piel (`clear`, `mild`, `moderate`, `severe`): puede leerse como seguimiento clínico.
8. TDEE, meta calórica diaria y `fit_goal`: pueden leerse como prescripción nutricional.
9. "Nutrición personalizada": puede leerse como consejo dietético individualizado.
10. "Complementos sugeridos" y `needs_complement`: pueden leerse como recomendación de tratamiento o suplementación.
11. Triggers personales confirmados (`confirmed`): pueden leerse como diagnóstico de intolerancias.
12. Meta de 8 vasos de agua: recomendación de salud sin fuente documentada.
13. Colores de estado verde y rojo en el veredicto: comunican seguridad o peligro.
14. `PainSection`, `Comparison`, `FaqSection`, `Founder` y `Pricing` de la landing: contenido no documentado, revisar antes de reutilizar.
15. Descargo "herramienta informativa, no sustituye orientación profesional": decidido en principio, sin redacción ni ubicación aprobadas. [PENDIENTE]
16. Educación general no médica: cada pieza requiere revisión de que no sea consejo.
17. Regla "sin claims médicos" vigente sin definición: falta criterio de qué cuenta como claim médico.

*Sincronizado: 2026-12-06 | Commits revisados: okroot-back bebc428, okroot-front d8e6a7d, okroot-page 1027c04*
