# Informe del sync de docs: OKroot

Fecha: 2026-12-07 | Modo: full | Commits revisados: okroot-back 97730a4, okroot-front 5e744ce, okroot-page 8226b77

## Docs

| Doc | Resultado |
|---|---|
| context | Actualizado (`context-2026-12-07.md`) |
| status | Actualizado (`status-2026-12-07.md`) |
| roadmap | Actualizado (`roadmap-2026-12-07.md`) |
| data-model | Actualizado (`data-model-2026-12-07.md`) |
| product | Actualizado (`product-2026-12-07.md`) |
| commercial | Actualizado solo en lo que depende del código (`commercial-2026-12-07.md`) |
| design | Sin cambios: no hubo cambios en `okroot-front/src` ni en los tokens de la landing |

Desde el sync anterior hay unos 1300 commits en los tres repos; casi todos son actualizaciones de `engineering-standards` y de dependencias. Sin cambios en modelos, migraciones ni pantallas de la app.

## Desincronizaciones corregidas

| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| context, product, data-model, commercial | Waitlist a `/api/lead` (`api/lead.ts`) que guarda en Supabase `public.leads` | `api/lead.ts` se borró; el formulario envía a la API pública de leads de Lumina OS (`/api/public/v1/leads/`) con Turnstile, un campo de mensaje opcional y otro texto de consentimiento (`25b4489`) | Actualizado |
| product | OpenAPI en `api/schema/swagger/` y `api/schema/redoc/`, públicas | Solo para staff en `api/schema/`, `api/docs/` y `api/redoc/`; las rutas viejas dan 404; nuevo `GET /api/health/` (`6109024`) | Actualizado |
| context | Django 5.1, DRF 3.15; runners self-hosted; imágenes construidas en el VPS; archivos de Railway; Dependabot en page | Django 5.2.20, DRF 3.18.2, `uv`; CI en `ubuntu-latest`; el VPS solo despliega (`b96ec37`); Railway y Dependabot eliminados | Actualizado |
| context, status | Backups en gzip sin cifrar | Cifrados con `age` (`22c9d59`) | Actualizado |
| status | Tests del back: 566 contados vs 553 documentados | 581 contados y 581 documentados | Marcado como resuelto en parte (#16) |
| commercial | API prod `https://api.okroot.co/api`; la app bajo `/root/` | `https://app.okroot.co/api`; la app en `/`, y `/root/*` redirige con 301 | Actualizado |
| commercial | Límite Free pendiente de PR; cobro en USD o ARS | 30 por mes en los tres repos; solo USD 4.99 por Stripe | Actualizado en la tabla "Bloqueos" (el valor decidido no se tocó) |
| commercial | Exclusión de recetas por triggers "no disponible"; `/confirm-email` inexistente; URLs y `expire_subscriptions` rotos | Ya existen en el código | Se mantuvo "No comunicar" y se marcó `[PENDIENTE]` con la evidencia |

## Inconsistencias en los repos (solo reportar)

- okroot-page: `README.md`, `CLAUDE.md` y `CONTRIBUTING.md` siguen describiendo `api/lead.ts` y las variables de Supabase (`status` #23).
- okroot-page: hay dos CSP. La de `vercel.json` es amplia (`https:`) y la de `Base.astro` es estricta (`status` #24).
- okroot-back: sus workflows usan `engineering-standards` v1.12.0 y v1.13.0; front y page usan v1.14.1 (`status` #25).
- okroot-back: no expone `/internal/commercial/v1` ni `/internal/catalog/v1`, así que Lumina OS todavía no puede integrar OKroot (`status` #26).
- Siguen abiertos: macros `kcal` vs `calories` (#1), precio Pro (#2), docstring de `scans_used` (#9), voseo en el back (#10), título "Root Backend" en `okroot-back/CLAUDE.md` (#17), "both payment providers" en el README del back (#22), README del front con 205 tests (#16).
- Doc protegido: `commercial` cita `brand-2026-09-29.md`, pero el archivo actual es `brand-2026-10-02.md`. No lo cambié porque es texto editorial del doc acotado.

## Dudas para la usuaria

1. ¿Se quitó a propósito el enlace a la Política de Habeas Data del consentimiento de la waitlist? Ahora solo enlaza la Política de privacidad. El footer sigue enlazando `/habeas-data/`.
2. ¿Ya están configuradas en Vercel Production `PUBLIC_LEAD_API_URL`, `PUBLIC_LEAD_SITE_ORIGIN` y las dos variables de Turnstile? Sin ellas, la waitlist de producción queda deshabilitada.
3. ¿Se retira el pendiente de reescribir `supabase/leads.sql` en okroot-page, ahora que OKroot ya no escribe en esa tabla?
4. En `commercial`: ¿se levanta el "No comunicar" de la confirmación de email, la exclusión de recetas por triggers y los pagos, ahora que el código los resolvió?

## Generado por script

- Modo: full
- Docs asignados a Claude: context, status, roadmap, data-model, product, design, commercial
- Docs generados por script: docs/products/okroot/changelog-2026-12-07.md, docs/products/okroot/checkpoint-2026-12-07.md
