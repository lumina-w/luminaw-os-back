# Comercial: Lúmina W

> Creado: 2026-09-29
> Última actualización: 2026-12-05 (sync: solo partes que dependen del código, por ser doc acotado)
> Fuentes: `product-2026-09-24.md` (que cita `public/llms.txt` de `luminaw-page`), `business-model-2026-09-24.md` (placeholder, sin contenido), `status-2026-09-26.md`, `roadmap-2026-09-26.md` y `design-2026-09-24.md` de este repo.
> Desde el 2026-12-05 este doc está en `docs.managed` y en `docs.bounded` de `docs-sync.config.yml`: el sync solo cambia lo que depende del código (funcionalidades, límites, URLs verificadas y contradicciones entre el código y la oferta); el resto se mantiene a mano.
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
| OKroot (app de nutrición para celíacos, diabéticos e intolerantes a la lactosa) | `live` (preventa activa, cupos limitados, según `es.ts` y `llms.txt`); reemplazó a Root (`soon`, `wavival.dev/root`) en el PR #21 de luminaw-page (2026-09-30) | `https://okroot.co` |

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
| `needs_guidance` | No sé exactamente, necesito orientación |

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

Mecánica del primer paso ("landing/formulario"), según el código de `luminaw-page` en `dev` (ver `product`). Desde el 2026-12-05 (#42) el formulario ya no usa `POST /api/contact`, Supabase ni Resend/Brevo; envía a Lumina OS:

1. El visitante llena el formulario: `name`, `company`, `email`, `phone`, `need`, `stage`, la casilla de `consent` (obligatoria, enlaza a la política de privacidad) y `message`, que desde #42 es opcional.
2. El campo `stage` clasifica al lead en una de tres etapas: `exploring` (explorando opciones, sin urgencia), `evaluating_vendors` (evaluando proveedores activamente), `ready_to_start` (listo para empezar pronto). Se envía como `declared_stage`; `need` se envía como `interest`.
3. El navegador envía el lead a `/api/public/v1/leads/` de Lumina OS, con un token de Cloudflare Turnstile, `locale`, `source` (ruta de origen) y un `submission_id`.
4. Qué guarda Lumina OS, cómo trata un correo repetido y a quién notifica: no verificado desde `luminaw-page`.
5. Solo funciona en builds de producción con las variables `PUBLIC_LEAD_*` y `PUBLIC_TURNSTILE_*` configuradas; en staging, Preview y local el botón queda deshabilitado con "El formulario no está disponible en este entorno.".

Para el camino de Desarrollo a Medida, la primera etapa documentada de "discovery/calificación" es Discovery (2 semanas, ver "Oferta").

**[PENDIENTE]:** qué pasa entre la calificación y la propuesta (formato de propuesta, quién la elabora), qué define el paso de propuesta a proyecto, tasa de conversión, criterios de calificación más allá de `need`/`stage`.

## CTAs

Regla de priorización (decisión, 2026-09-29): para contenido de alta intención comercial, priorizar "Agenda una reunión" como CTA cuando exista una URL válida documentada.

Estado de esa condición: desde el PR #21 de luminaw-page (2026-09-30) las páginas `/contacto` y `/en/contact` incrustan Calendly en `https://calendly.com/contact-luminaw/30min` (verificado en `src/pages/contacto.astro`), y el CTA del navbar "Agenda llamada" apunta a `/contacto` (ver `product`). Otros puntos de contacto: el formulario de `luminaw.co` (envía a Lumina OS) y WhatsApp `+57 310 828 3088`. Si esa URL de Calendly responde en vivo: no verificado.

Regla de diseño ya documentada (`design-2026-09-24.md`, `CLAUDE.md`/`AGENTS.md` de `luminaw-page`), compatible con lo anterior: los CTAs son siempre texto plano, sin flechas ni iconos, tanto en botones como en enlaces tipo CTA.

**[PENDIENTE]:** copy exacto de los CTAs (textos de botones) usados en `luminaw.co`, el contenido de `src/i18n/es.ts`/`en.ts` no forma parte de este repo, solo se referencia desde `product-2026-09-24.md`.

## URLs

| URL | Qué es | Fuente |
|---|---|---|
| `https://luminaw.co` (`/`, es) y `/en` (en) | Sitio corporativo | `product-2026-09-24.md` |
| `/productos`, `/en/products` | Página de productos | `product-2026-09-24.md` |
| `/terms`, `/en/terms` | Términos y condiciones | `product-2026-09-24.md` |
| `/privacy`, `/en/privacy` | Política de privacidad | `product-2026-09-24.md` |
| `/cookies`, `/en/cookies` | Política de cookies | `product-2026-09-24.md` |
| `/contacto`, `/en/contact` | Página de contacto con agenda | `product` (`src/pages/` de luminaw-page) |
| `https://calendly.com/contact-luminaw/30min` | Agenda de reunión de 30 min (incrustada en `/contacto`) | `src/pages/contacto.astro` de luminaw-page |
| `https://blog.luminaw.co` | Blog | `product-2026-09-24.md` |
| `https://terracoreapp.co` | TerraCore | `product-2026-09-24.md` |
| `https://okroot.co` | OKroot (reemplaza a `https://wavival.dev/root`, que ya no aparece en `es.ts`) | `src/i18n/es.ts` de luminaw-page |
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
| TerraCore está en producción / preventa con cupos limitados | `live` | `status-2026-09-26.md`: "no verificado en vivo" si el formulario ya llegó a `main` y si `leads.sql` ya se aplicó en Supabase de producción. **[PENDIENTE]** Esa verificación ya no aplica al formulario de `dev`, que desde #42 (2026-12-05) envía a Lumina OS y no usa `leads.sql` |
| Root está próximamente | `soon` | **[PENDIENTE]** El código ya no lo dice: desde el PR #21 de luminaw-page (2026-09-30) `es.ts` lista OKroot como `live` ("Preventa activa · Cupos limitados", `https://okroot.co`) y Root desapareció. Decidir el claim vigente |
| `luminaw.co` funciona en Vercel desde `main` | - | `product-2026-09-24.md`: "no verificado en vivo" |

Regla de uso (decisión, 2026-09-29): no inventar métricas, clientes, testimonios, resultados, cifras, certificaciones ni casos de éxito. Todo claim verificable debe poder respaldarse con la documentación disponible.

**[PENDIENTE]:** métricas de resultados de clientes, testimonios, casos de estudio publicados (existía la categoría `casos-estudio` en `blog-w`; hoy `src/lib/categories.ts` solo tiene `ia`, `producto`, `diseno`, `desarrollo` y `seguridad`, así que el blog no tiene categoría de casos de estudio), cifras de clientes o de negocio, cualquier claim numérico de desempeño del producto.

---
*Sincronizado: 2026-12-05 | Commits revisados: luminaw-page 43c69b3, blog-w fa73a54*
