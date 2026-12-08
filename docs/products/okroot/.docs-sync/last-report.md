# Reporte del sync de docs: OKroot

Fecha: 2026-12-06 | Modo: full | Commits revisados: okroot-back bebc428, okroot-front d8e6a7d, okroot-page 1027c04 (desde a4d0070, 28918c7, 6e567d2)

`_changes.md` marcó "primer sync o historial reescrito", pero los HEAD del sync anterior son ancestros de los actuales: se auditó todo y se revisó el diff desde ellos. La mayoría de los commits nuevos (140 back, 126 front, 147 page) solo suben la versión de `engineering-standards`.

## Docs

| Doc | Estado |
|---|---|
| context | Actualizado (`context-2026-12-06.md`) |
| status | Actualizado (`status-2026-12-06.md`) |
| roadmap | Actualizado (`roadmap-2026-12-06.md`) |
| data-model | Actualizado (`data-model-2026-12-06.md`) |
| product | Actualizado (`product-2026-12-06.md`) |
| commercial | Actualizado, solo líneas que dependen del código (`commercial-2026-12-06.md`) |
| design | Sin cambios (no hubo cambios de UI ni de tokens) |

## Desincronizaciones

| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| context, product, data-model, commercial | Waitlist con `api/lead.ts` hacia Supabase `public.leads` | La waitlist postea a la API pública de leads de Lúmina OS (`/api/public/v1/leads/`) con Turnstile; `api/lead.ts` eliminado (`25b4489`) | Corregido |
| context | CI en `[self-hosted, build, lumina-w]`, deploy en `[self-hosted, okroot-vps]` | CI y CD en `ubuntu-latest`; solo `deploy` en `[okroot-vps]` con token de solo lectura | Corregido |
| context | Workflows de `lumina-w/agents@v4`; git flow v0.6.2 en once repos; Railway heredado; Dependabot en page | `engineering-standards@v0.29.2`; git flow v0.18.1 en dieciséis repos; Railway, `Procfile` y `requirements/` eliminados; uv; Dependabot retirado; Renovate solo en back | Corregido |
| product | OpenAPI en `api/schema/swagger/` y `api/schema/redoc/` | `api/docs/` y `api/redoc/`, solo staff; `api/health/` público | Corregido |
| status | Tests back 566 vs 553 en docs | 581 contados y 581 en docs | Corregido |
| commercial | Basename `/root/`, API en `api.okroot.co`, `/confirm-email` inexistente, URLs y cron de suscripciones pendientes, exclusión por triggers inexistente, límite Free sin alinear, cobro en USD o ARS | Base `/`, API en `app.okroot.co/api`, `/confirm-email` existe, cron 02:15, exclusión por triggers existe, Free 30 en los tres, solo USD 4.99 por Stripe | Corregido en las líneas no protegidas |
| commercial | [DECISIÓN] D2: "Falta implementarlo en el back y en la app" | El límite Free ya está implementado; falta el precio Pro en COP y el plan anual | Línea [DECISIÓN] intacta; nota [PENDIENTE] añadida |

## Inconsistencias en los repos (solo reportar)

- `okroot-page/README.md` y `CLAUDE.md` siguen describiendo `api/lead.ts`, Supabase y el consentimiento con Habeas Data (`status` #23).
- `okroot-back/CLAUDE.md` y `okroot-front/CLAUDE.md` dicen que los repos `*-page` siguen en el runner self-hosted; `okroot-page` usa `ubuntu-latest`. `okroot-back/CLAUDE.md` todavía nombra `lumina-w/agents` como origen de los workflows (`status` #24).
- Versión del estándar de agentes: `v0.16.1` en `CLAUDE.md`/`AGENTS.md`, v0.18.1 en `shared-git-flow.md`, `v0.29.2` en los workflows (`status` #25).
- La CSP de cabecera en `okroot-page/vercel.json` quedó abierta a cualquier `https:`; la estricta va en un `<meta>` (`status` #26).
- Siguen abiertos: macros `kcal` vs `calories` (#1), precio Pro (#2), voseo en el back (#10), "both payment providers" en el README del back (#22).
- El `README.md` de esta carpeta dice que `docs-sync.yml` llama a `lumina-w/agents`; no se verificó ni se editó (fuera de alcance).

## Dudas para la usuaria

- ¿Ya están configuradas en Vercel Production las variables `PUBLIC_LEAD_*` y `PUBLIC_TURNSTILE_*`, y está habilitada en Lúmina OS la entrada de leads para `okroot.co`? Sin eso la waitlist queda deshabilitada.
- Con la waitlist fuera de Supabase, ¿sigue siendo pendiente de OKroot reescribir `supabase/leads.sql`, o se elimina el archivo de `okroot-page`?
- El consentimiento de la waitlist ya no enlaza la Política de Habeas Data. ¿Es intencional?

## Generado por script

- Modo: full
- Docs asignados a Claude: context, status, roadmap, data-model, product, design, commercial
- Docs generados por script: docs/products/okroot/changelog-2026-12-06.md
