# Reporte del sync: 2026-11-29 (auditoría completa)

Sin commits nuevos en los 9 repos fuente desde el 2026-11-28. Se auditaron los 8 docs de la lista contra `dev` de los repos de código y `main` de `agents`.

## Docs

| Doc | Resultado |
|---|---|
| `context` | Actualizado: `context-2026-11-29.md` |
| `product` | Actualizado: `product-2026-11-29.md` |
| `roadmap` | Actualizado: `roadmap-2026-11-29.md` |
| `status` | Actualizado: `status-2026-11-29.md` |
| `design` | Sin cambios (tokens, `box-shadow` y desincronizaciones verificados) |
| `git-flow` | Sin cambios (callers, `md5sum` de los archivos compartidos, runners y tags verificados) |
| `secrets-organizacion` | Sin cambios (referencias `secrets.*` verificadas en los 8 repos y en `agents`) |
| `dev-agent` | Sin cambios (`claude.yml` de los 8, defaults de `dev-agent.yml` y tags verificados) |

## Desincronizaciones corregidas

| Doc | Qué decía | Qué dice el repo | Acción |
|---|---|---|---|
| `context` | Variables de correo de blog-w sin los nombres de remitente | `docs/ENVIRONMENT.md` lista también `BREVO_SENDER_NAME` y `BREVO_NEWSLETTER_SENDER_NAME` (usadas en `src/lib/senders.ts`) | Agregadas, como opcionales |
| `product` | OKroot con la etiqueta "Preventa activa" | `es.ts`: "Preventa activa · Cupos limitados" en el navbar, la landing y `/productos`; TerraCore usa esa misma etiqueta solo en `/productos` | Etiquetas detalladas por producto |
| `roadmap` | Fase 3 de blog-w con T1 2027 solo para el panel de analítica | `ROADMAP.md` marca T1 2027 en los cuatro ítems | Corregido |
| `roadmap` | Faltaban 3 pendientes de desarrollo de blog-w | `ROADMAP.md`: riesgos de seguridad (`docs/SECURITY.md`), CSP según la decisión de PWA, aclarar videos propios en el backlog | Agregados |
| `status` | Hallazgo del README de `agents` "no releído en este sync"; docstring de WhatsApp "no releída en `tasks.py`" | Releído: el README sigue diciendo `v4.7.0`; la docstring de `tasks.py` ya dice 1, 2, 4, 8 y 15 min | Hallazgo confirmado; docstring pasa a resuelto |

## Inconsistencias en los repos (solo reporte)

- `agents` `README.md`: "`v4` apunta a `v4.7.0`" (el tag apunta a `v4.14.2`, `0ededba`); además, "Until v4.7.0 the default was `squash`", cuando el cambio a `merge` entró en `v4.11.0` (nuevo, anotado en `status`).
- `agents` `README.md`: la tabla "Who calls what" (2026-09-25) y la excepción de terracore-page a `@feat/self-hosted-runner-support` siguen desactualizadas.
- luminaw-page: `DESIGN.md` (`--bg-soft`, `--bg-blur`, `--text-faint`, botón "filled blue", video de TerraCore) y `CLAUDE.md`/`README.md` (`--bg-page #fafafa`) no coinciden con `global.css`.
- blog-w: `claude.yml` sin `npm test`; `DESIGN.md` dice "Cero sombras" y `globals.css` tiene sombras de elevación (líneas 831 y 1677).
- `commit-lint.yml` y `pr-title.yml` de terracore-back difieren de los otros 7, aunque la sección compartida dice que son idénticos.
- `supabase/leads.sql` de luminaw-page y okroot-page sigue sin reflejar `wavival` en `leads_product_check`.
- `business-model` (protegido) sigue siendo un placeholder; nada en el código lo contradice.

## Dudas para la usuaria

- ¿Ya se creó `BRANCH_PROTECTION_TOKEN`? El README de `agents` sigue diciendo que no.
- ¿Ya se lanzó el workflow `Release` de blog-w con la 1.0.0 y se aplicó `supabase/leads.sql` en Supabase de producción? No se puede verificar desde `dev`.

## Generado por script

- Modo: full
- Docs asignados a Claude: context, status, roadmap, product, design, git-flow, secrets-organizacion, dev-agent
- Docs generados por script: ninguno
