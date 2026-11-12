# Comercial: Lúmina W

> Creado: 2026-09-29
> Fuentes: `product-2026-09-24.md` (que cita `public/llms.txt` de `luminaw-page`), `business-model-2026-09-24.md` (placeholder, sin contenido), `status-2026-09-26.md`, `roadmap-2026-09-26.md` y `design-2026-09-24.md` de este repo.
> Este doc no está en `docs.managed` ni en `docs.protected` de `docs-sync.config.yml`: el sync diario no lo crea ni lo edita. Se escribe y mantiene a mano, igual que `business-model`.
> Regla de esta versión: solo información que ya existe en algún doc de este repo. Todo lo que no tiene fuente queda marcado **[PENDIENTE]**, sin completarlo por supuesto.

## Objetivo comercial

**[PENDIENTE] en su totalidad.** `business-model-2026-09-24.md` es el doc designado para el modelo de negocio y hoy dice únicamente "Pendiente." (es doc protegido: el sync nunca lo escribe, se llena a mano). Ningún otro doc del repo declara una meta comercial, de ingresos o de crecimiento.

## Oferta

Según `public/llms.txt` de `luminaw-page`, citado en `product-2026-09-24.md`, Lúmina W ofrece dos caminos:

| Camino | Qué es | Modelo |
|---|---|---|
| Desarrollo a Medida | Software construido desde cero | Proyecto cerrado: Discovery (2 semanas), Build (4 a 8 semanas), Launch. Anticipo 50%, balance 50% al cierre, Net 15 |
| SaaS en Alquiler | Productos propios de Lúmina W listos para una industria | Onboarding 1 a 2 semanas, soporte con SLA según plan, mejoras bajo retainer |

Retainer post-launch (mismo doc, `llms.txt`):

| Término | Valor |
|---|---|
| Precio | $3.000.000 COP/mes |
| Horas incluidas | 48 horas/mes (12 h/semana, no acumulables) |
| Hora extra | $100.000 COP/h |
| Tiempo de respuesta | 24 horas hábiles |
| Horario | Lunes a viernes, 9 a 18 COT |
| Renovación | Mensual, con 15 días de aviso para cancelar |

Productos SaaS listados en el sitio (`product-2026-09-24.md`, tabla de `es.ts`):

| Producto | Estado declarado | URL |
|---|---|---|
| TerraCore (SaaS agroindustria) | `live` (preventa con cupos limitados, según `llms.txt`) | `https://terracoreapp.co` |
| Root (app de nutrición) | `soon` (próximamente) | `https://wavival.dev/root` |

## Cliente ideal

Cliente ideal (decisión, 2026-09-29): empresas, startups y fundadores con necesidades de software suficientemente complejas para requerir desarrollo a medida.

Tipos de necesidades relevantes:

| Necesidad |
|---|
| SaaS |
| Software empresarial |
| Plataformas internas |
| Sistemas multiusuario |
| APIs y backend |
| Integraciones |
| Automatización |
| IA aplicada |
| Evolución de productos existentes |

La única señal concreta de vertical que ya documentaba el repo es que TerraCore es un "SaaS agroindustria" (`product-2026-09-24.md`); no hay ICP declarado para Root.

**[PENDIENTE]:** tamaño de empresa objetivo (rango de empleados/facturación), industrias objetivo concretas más allá de TerraCore, presupuesto típico del cliente.

## Problemas que resolvemos

Documentado a través de las opciones del campo `need` del formulario de contacto de `luminaw.co` (`product-2026-09-24.md`), que es la única clasificación de problemas de cliente que existe en el repo:

| Código | Problema (etiqueta es) |
|---|---|
| `automate_process` | Automatizar un proceso manual |
| `internal_system` | Construir un sistema interno (inventario, CRM, etc.) |
| `web_platform` | Desarrollar una aplicación web o plataforma |
| `digital_presence` | Presencia digital (landing, sitio web) |
| `needs_guidance` | No sé exactamente, necesita orientación |

## Diferenciadores documentados

Diferenciadores (decisión, 2026-09-29):

| Diferenciador |
|---|
| Seguridad integrada desde el diseño |
| Buenas prácticas de ingeniería |
| Comprensión del problema y necesidades del negocio antes de elegir tecnología |
| Capacidad de desarrollar soluciones integrales |
| Acompañamiento desde definición hasta producción y evolución posterior |

Regla de uso (decisión, 2026-09-29): no usar afirmaciones absolutas como "garantizamos calidad" si no existe evidencia contractual/documental que permita respaldarlas.

Nota de trazabilidad: el repo no enmarca estos puntos como diferenciadores frente a la competencia; son la lista aportada directamente por la usuaria. Las prácticas de ingeniería documentadas en el repo (flujo git compartido, dev agent, automatizaciones de CI, hallazgos de "endurecimiento de seguridad" en `terracore-back` según `changelog-2026-09-26.md`) son procesos internos de los repos de código (`git-flow-2026-09-26.md`, `dev-agent-2026-09-26.md`) y hoy no están redactados en ningún doc como argumento comercial hacia el cliente.

**[PENDIENTE]:** evidencia documental o contractual específica que respalde cada diferenciador frente a un cliente (por ejemplo, qué prácticas de seguridad concretas se comunican, certificaciones si las hay).

## Proceso de conversión

Funnel de conversión (decisión, 2026-09-29):

```
Contenido → landing/formulario o agenda de reunión → discovery/calificación → propuesta → proyecto
```

Mecánica ya documentada del primer paso ("landing/formulario"), a partir del formulario de contacto de `luminaw.co` (`POST /api/contact`, `product-2026-09-24.md`):

1. El visitante llena el formulario: `name`, `company`, `email`, `phone`, `message`, `need`, `stage` y la casilla de `consent` (obligatoria, enlaza a la política de privacidad).
2. El campo `stage` clasifica al lead en una de tres etapas: `exploring` (explorando opciones, sin urgencia), `evaluating_vendors` (evaluando proveedores activamente), `ready_to_start` (listo para empezar pronto).
3. El lead se guarda en la tabla compartida `public.leads` de Supabase (`product = 'luminaw'`), junto con `locale`, `source` (ruta de origen) y `user_agent`; no se guarda IP.
4. Un email duplicado no crea una fila nueva: responde `200 { ok: true, duplicate: true }` y la notificación interna sale marcada "Lead repetido" (`UNIQUE (product, email)`).
5. Se notifica por Resend al correo `CONTACT_TO`, sin bloquear la respuesta al usuario: un correo fallido no pierde el lead.
6. Solo guarda leads con `VERCEL_ENV=production`; en staging y local el formulario responde `503 storage_disabled` (no hay base de staging).

Para el camino de Desarrollo a Medida, la primera etapa documentada de "discovery/calificación" es Discovery (2 semanas, ver "Oferta").

**[PENDIENTE]:** URL o mecanismo de "agenda de reunión" (ver "CTAs" abajo: no hay una URL de agenda documentada en el repo, solo el formulario y WhatsApp), qué pasa entre la calificación y la propuesta (formato de propuesta, quién la elabora), qué define el paso de propuesta a proyecto, tasa de conversión, criterios de calificación más allá de `need`/`stage`.

## CTAs

Regla de priorización (decisión, 2026-09-29): para contenido de alta intención comercial, priorizar "Agenda una reunión" como CTA cuando exista una URL válida documentada.

Estado de esa condición en este repo: ningún doc de `luminaw-docs` documenta una URL de agenda de reunión (Calendly u otra). Los únicos puntos de contacto documentados son el formulario de `luminaw.co` (`POST /api/contact`) y WhatsApp `+57 310 828 3088` (`product-2026-09-24.md`). Hasta que exista y esté documentada esa URL, la regla no se puede aplicar todavía sobre este repo.

Regla de diseño ya documentada (`design-2026-09-24.md`, `CLAUDE.md`/`AGENTS.md` de `luminaw-page`), compatible con lo anterior: los CTAs son siempre texto plano, sin flechas ni iconos, tanto en botones como en enlaces tipo CTA.

**[PENDIENTE]:** URL documentada de "Agenda una reunión"; copy exacto de los CTAs (textos de botones) usados en `luminaw.co`, el contenido de `src/i18n/es.ts`/`en.ts` no forma parte de este repo, solo se referencia desde `product-2026-09-24.md`.

## URLs

| URL | Qué es | Fuente |
|---|---|---|
| `https://luminaw.co` (`/`, es) y `/en` (en) | Sitio corporativo | `product-2026-09-24.md` |
| `/productos`, `/en/products` | Página de productos | `product-2026-09-24.md` |
| `/terms`, `/en/terms` | Términos y condiciones | `product-2026-09-24.md` |
| `/privacy`, `/en/privacy` | Política de privacidad | `product-2026-09-24.md` |
| `/cookies`, `/en/cookies` | Política de cookies | `product-2026-09-24.md` |
| `https://blog.luminaw.co` | Blog | `product-2026-09-24.md` |
| `https://terracoreapp.co` | TerraCore | `product-2026-09-24.md` |
| `https://wavival.dev/root` | Root (OKRoot) | `product-2026-09-24.md` |
| `contact@luminaw.co` | Contacto público | `product-2026-09-24.md` |
| WhatsApp `+57 310 828 3088` | Contacto público | `product-2026-09-24.md` |

Redirecciones 301 documentadas (`vercel.json` de `luminaw-page`): `/legal/terminos`, `/legal/privacidad`, `/legal/cookies` a las rutas actuales, y `/sitemap.xml` a `/sitemap-index.xml`.

## Claims comerciales que puedan demostrarse

Términos concretos y verificables documentados en el repo:

- Retainer post-launch: $3.000.000 COP/mes, 48 horas/mes (12 h/semana, no acumulables), hora extra $100.000 COP/h, respuesta en 24 horas hábiles, horario lunes a viernes 9 a 18 COT, renovación mensual con 15 días de aviso para cancelar.
- Desarrollo a Medida: Discovery de 2 semanas, Build de 4 a 8 semanas, Launch; anticipo del 50%, balance del 50% al cierre, condición de pago Net 15.
- SaaS en Alquiler: onboarding de 1 a 2 semanas, soporte con SLA según el plan, mejoras bajo retainer.

Claims de estado de producto, con su verificación tal como la registran los docs de este repo:

| Claim | Estado según `es.ts` / `llms.txt` | Verificación |
|---|---|---|
| TerraCore está en producción / preventa con cupos limitados | `live` | `status-2026-09-26.md`: "no verificado en vivo" si el formulario ya llegó a `main` y si `leads.sql` ya se aplicó en Supabase de producción |
| Root está próximamente | `soon` | Sin más verificación documentada |
| `luminaw.co` funciona en Vercel desde `main` | — | `product-2026-09-24.md`: "no verificado en vivo" |

Regla de uso (decisión, 2026-09-29): no inventar métricas, clientes, testimonios, resultados, cifras, certificaciones ni casos de éxito. Todo claim verificable debe poder respaldarse con la documentación disponible.

**[PENDIENTE]:** métricas de resultados de clientes, testimonios, casos de estudio publicados (existe la categoría `casos-estudio` en `blog-w`, pero ningún doc del repo referencia contenido publicado en ella), cifras de clientes o de negocio, cualquier claim numérico de desempeño del producto.
