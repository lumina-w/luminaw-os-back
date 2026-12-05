# Reporte del sync de docs: Lúmina W (2026-12-05, auditoría completa)

Primer sync en `luminaw-os-back/docs/lumina-w`. El estado empezó de cero (`_changes.md` marca los 9 repos como primer sync), así que el rango se tomó de los pies de los docs anteriores (agents `0ededba`, blog-w `40ec424`, luminaw-page `552aafe`, terracore-back `c117868`, terracore-front `447d3fe`, terracore-page `3091ba0`, okroot-back `a4d0070`, okroot-front `28918c7`, okroot-page `6e567d2`) hasta los SHA actuales.

## Docs

| Doc | Resultado |
|---|---|
| git-flow | Actualizado y renombrado a `git-flow-2026-12-05.md` |
| dev-agent | Actualizado y renombrado a `dev-agent-2026-12-05.md` |
| secrets-organizacion | Actualizado y renombrado a `secrets-organizacion-2026-12-05.md` |
| context | Actualizado y renombrado a `context-2026-12-05.md` |
| product | Actualizado y renombrado a `product-2026-12-05.md` |
| roadmap | Actualizado y renombrado a `roadmap-2026-12-05.md` |
| status | Actualizado y renombrado a `status-2026-12-05.md` |
| commercial | Actualizado (solo partes de código, doc acotado) y renombrado a `commercial-2026-12-05.md` |
| design | Sin cambios: no hubo cambios en estilos, `DESIGN.md` ni tokens de los dos sitios |

## Desincronizaciones

| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| git-flow, dev-agent | Workflows compartidos en `agents`, `v4` = `v4.14.2` | `agents` solo tiene los de IA; el resto se movió a `engineering-standards` (`b767661`); `v4` congelado en `v4.21.0`, vigente `v5.0.0`, releases automáticos | Reescrito |
| git-flow, dev-agent, context | Runner efímero `[self-hosted, build, lumina-w]` en los 8 repos | 7 repos en `ubuntu-latest`; terracore-page en `["self-hosted", "build", "terracore"]` | Corregido |
| git-flow | Tipos de rama: solo `feat`; sección compartida de dev-standards 0.6.2 para 11 repos | Lista `feat` y `feature`; copia de `engineering-standards` para 16 repos | Corregido |
| git-flow, secrets | Review de Claude en 5 repos | 7 (suma terracore-back y terracore-front) | Corregido |
| dev-agent | Sin QA agent, sin `AGENT_TRUSTED_BOTS`, sin `postgres`/`redis`/`setup_command`/`standards_repo`/`NPM_PACKAGES_TOKEN` | Todo eso existe desde `v4.16.0` a `v4.19.0`; los callers dan `packages: read` | Agregado |
| context, product, commercial | Formulario de luminaw-page por `api/contact.ts` a Supabase y Brevo | #42: envía a `/api/public/v1/leads/` de Lumina OS con Turnstile, solo en producción; mensaje opcional; `api/contact.ts` borrado | Corregido |
| context | Astro `^6.1.5`, 28 tests en blog-w | Astro `^7.4.14`; 30 archivos de test | Corregido |
| product, status | blog-w con 12 `route.ts` | 15: suma la referencia OpenAPI solo para la admin | Corregido |
| context | Sync en `luminaw-docs` con `docs-daily-sync.yml` | Docs en `luminaw-os-back/docs/lumina-w`, caller `docs-sync.yml` de este repo | Corregido |
| roadmap, status | Pendiente `docs.dir` en `docs-sync.yml` | Hecho en `v5.0.0` | Movido a resuelto |
| commercial | Root `soon` en `wavival.dev/root`; sin URL de agenda | `es.ts`: OKroot `live` en `okroot.co`; Calendly `calendly.com/contact-luminaw/30min` en `/contacto` | Producto y URLs corregidos; claim de Root marcado `[PENDIENTE]` |

## Inconsistencias en los repos (solo reporte)

- luminaw-page: `CLAUDE.md`, `README.md` y `AGENTS.md` siguen describiendo `api/contact.ts`, Supabase y Brevo, que #42 quitó. `docs/ROADMAP.md` tampoco se actualizó.
- luminaw-page: `.env.example` declara `OS_API_URL` y `OS_CATALOG_TOKEN` (catálogo de Lumina OS), pero ningún código los lee.
- 7 repos llaman todavía `lumina-w/agents/...@v4` para workflows que ya no existen en `main` de `agents`; funcionan solo mientras `v4` siga en `v4.21.0`.
- La sección compartida dice que seis workflows son idénticos byte a byte; difieren en blog-w, terracore-page, terracore-back y (solo por comillas) okroot-page.
- README de `agents`: dice que la review de Claude tiene 5 callers (son 7) y que un caller privado necesita runner self-hosted, mientras 4 repos de producto pasaron todo a `ubuntu-latest`.
- Los 8 `claude.yml` siguen pasando `docs_repo: <proyecto>-docs`, que ahora son guías públicas: el dev agent ya no lee los docs internos.
- terracore-back y terracore-page siguen con `dependabot.yml`; según terracore-front #271, la dueña decidió que TerraCore no usa Dependabot.
- Doc protegido `brand`: presenta Root con URL `https://wavival.dev/root` y docs en `okroot-docs`; el código lista OKroot en `https://okroot.co`. No se editó.

## Dudas para la usuaria

1. ¿terracore-back, terracore-front, okroot-back y okroot-front son repos públicos? El README de `agents` dice que un repo privado no tiene minutos de GitHub, y los cuatro corren todo en `ubuntu-latest`.
2. ¿Ya están cargadas en Vercel de producción `PUBLIC_LEAD_*` y `PUBLIC_TURNSTILE_*` (luminaw-page y okroot-page), y habilitado el origen en el endpoint de leads de Lumina OS? Sin eso los formularios quedan deshabilitados.
3. `supabase/leads.sql` ya no lo usa ningún código en luminaw-page ni okroot-page: ¿se reescribe, como dicen sus roadmaps, o se borra?
4. En `commercial`, el claim "Root está próximamente" choca con el código (OKroot `live`): ¿cuál es el claim vigente?

## Generado por script

- Modo: full
- Docs asignados a Claude: context, status, roadmap, product, design, git-flow, secrets-organizacion, dev-agent, commercial
- Docs generados por script: docs/lumina-w/changelog-2026-12-05.md
