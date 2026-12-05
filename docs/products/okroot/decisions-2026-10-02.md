# Decisiones: OKroot

Última actualización: 2026-10-02

Fuente: decisiones de la fundadora del 2026-10-02, marcadas como [DECISIÓN]. Estado actual verificado en el código de `okroot-front` (`54bf6d8`), `okroot-back` (`b9fc002`) y `okroot-page` (`adcff83`), rama `dev`. Lo no decidido va como [PENDIENTE]. Este archivo lo mantiene una persona: no es un doc gestionado por el sync diario.

Cada decisión describe el objetivo, el estado actual y lo que falta para implementarla. No define el cómo.

## D1. OKroot funciona offline, escáner incluido

[DECISIÓN] OKroot debe funcionar offline. El escáner, que es su feature principal, entra en esa regla.

### Estado actual

| Pieza | Hoy | Fuente |
|---|---|---|
| App (shell, JS, CSS, fuentes) | Se precachea con Workbox y abre sin red | `okroot-front/vite.config.ts` |
| Análisis del escáner | Lo hace el servidor llamando a Claude (`claude-sonnet-4-20250514`). No corre en el dispositivo | `okroot-back/apps/scanner/services.py` |
| Escaneo sin red | La imagen (base64) y una clave de idempotencia quedan en la cola `pending_ops` y se procesan al volver la red. El usuario recibe "Sin conexión. Tu escaneo se procesará cuando vuelva la red." y no ve veredicto | `okroot-front/src/features/scanner/hooks/useScanner.ts`, `shared/sync/` |
| Resultado de un escaneo encolado | Al sincronizar, la reconciliación solo invalida `diary` y `recipes`: no refresca el historial de escaneos ni avisa del resultado | `okroot-front/src/shared/sync/` |
| Lectura offline | Solo el historial de escaneos (primera página) se lee de Dexie. Las cachés de diario, recetas, favoritos y bitácora de salud se escriben y nunca se leen | `okroot-front/src/shared/db/db.ts` |
| Escritura offline | Escaneo, crear comida y lista de compras (crear, editar, borrar) | `okroot-front/src/shared/sync/` |
| Solo online | Favoritos (el tipo `favorite` existe pero nada lo encola), editar o borrar comida, bitácora de salud, agua, mercado, perfil, triggers, pagos | `okroot-front/src/features/` |
| Cache de API | Workbox NetworkFirst, 1 hora, solo para `https://app.okroot.co/api/` (no cubre stg) | `okroot-front/vite.config.ts` |
| Cierre de sesión | Borra Dexie, no borra el cache de API del service worker | `okroot-front/src/shared/hooks/useLogoutCleanup.ts` |
| Sync | Lote de hasta 100 operaciones, orden FIFO, idempotencia por UUID, 3 intentos (1 s, 5 s, 30 s), cada 30 s y al evento `online`. Tipos soportados por el back: `scan`, `meal`, `favorite`, `shopping` | `okroot-back/apps/sync/` |
| Cuota en sync | Si se excede la cuota dentro de un lote, el back lo reporta como "Internal error." en vez de un mensaje de cuota | `okroot-back/apps/sync/services.py` |

### Qué falta para cumplir la decisión

1. Escáner offline: hoy no entrega resultado sin red, solo difiere el análisis.
2. Lectura offline de diario, recetas, favoritos, bitácora de salud, insights, mercado y perfil desde Dexie.
3. Escritura offline del resto de acciones (favoritos, editar y borrar comida, bitácora de salud, agua, mercado, triggers, perfil).
4. Resultado visible de un escaneo encolado al volver la red.
5. Cobertura del cache de API en staging.
6. Limpieza del cache de API al cerrar sesión.
7. Mensaje correcto cuando la cuota se excede durante el sync.
8. Textos de producto, landing y docs alineados con lo que realmente funciona sin red.

### Preguntas abiertas del escáner offline [PENDIENTE]

- ¿"Escáner offline" significa que el veredicto aparece en el dispositivo sin red, o que la captura se guarda y el veredicto llega después?
- Si el análisis ocurre en el dispositivo: ¿cómo se obtiene el análisis de ingredientes, con qué calidad mínima aceptable y con qué diferencia frente al análisis actual del servidor?
- ¿Qué muestra la app si no hay un resultado confiable sin red?
- ¿Cómo cuentan los escaneos offline contra la cuota Free de 30 al mes (D2)?
- ¿Qué pasa con la imagen y los datos de salud guardados en el dispositivo (privacidad, borrado, cifrado)?
- ¿Qué se promete públicamente sobre el modo offline mientras no esté implementado?

## D2. Planes y precios

[DECISIÓN] Precios de la landing, sin prueba gratis. Plan Free con 30 escaneos al mes.

| Elemento | Valor decidido | Estado actual en el código |
|---|---|---|
| Free | 30 escaneos por mes | Back: 30 por mes calendario (UTC). Landing y front de `okroot-front`: alineados en `okroot-page` y `okroot-front` (ramas `fix/align-pricing-with-product` y `fix/align-scan-limit-copy`, pendientes de PR) |
| Pro mensual | COP 59.900 (aprox. USD 15) | Back: USD 4.99 (Stripe) o ARS 4999 (MercadoPago) por defecto vía env. Front `/upgrade`: USD 4.99. Landing: COP 59.900 |
| Pro anual | COP 449.000 (aprox. USD 112, ahorro cercano al 38 %) | No existe en el back ni en el front. Solo en la landing |
| Prueba gratis | No hay | Eliminada de la landing en `fix/align-pricing-with-product`. No existe en el back |
| Escaneos Pro | Ilimitados | Back: ilimitados |

### Qué falta para cumplir la decisión

1. Cobro en COP: hoy el back cobra en USD con Stripe y en ARS con MercadoPago. Pasarela y moneda para COP: [PENDIENTE].
2. Plan anual en el back (modelo `Subscription`, periodo de 30 días fijo hoy), en el checkout y en `/upgrade`.
3. Precios en `/upgrade` desde la fuente del back, no desde constantes del front.
4. Renovaciones: el back no maneja `invoice.paid` de Stripe, así que una suscripción recurrente de Stripe se baja a Free a los 30 días aunque Stripe siga cobrando. `Subscription.status = cancelled` no se asigna en ningún sitio.
5. Textos: `/preguntas`, Términos ("gratis para quienes están en la lista de espera") y `llms*.txt` de la landing deben coincidir con el modelo final. `llms.txt` dice que el early access gratuito vale hasta el 30 de julio de 2026, fecha ya vencida.
6. Qué ocurre con la lista de espera y el early access cuando existan precios: [PENDIENTE].

## Relación con los bloqueos de comunicación

`commercial-2026-10-02.md` y `brand-2026-10-02.md` bloqueaban el contenido público sobre precios y límites por contradicciones. D2 resuelve cuáles son los valores. La publicación de esos valores mientras el producto no los cobre: [PENDIENTE].
