# TerraCore - Checkpoint

> Última actualización: 2026-12-07
> Copia del checkpoint de cada repo fuente, generada por el sync. Si difiere, manda el del repo.

## terracore-back

Fuente: `.claude/CHECKPOINT.md` en `dev`.

State as of 2026-12-07. Change in progress: issue #380 (adopt engineering-standards, pending sections v1.4.0, v1.6.0, v1.7.0, v1.9.0) on branch chore/adopt-engineering-standards, cut from dev at f8fbce4, draft PR into dev.

What this change did:
- `.agents/agent-standard.md` recopied from `docs/agent-standard.md` of the engineering-standards checkout (v1.11.1), byte-for-byte (checked with `diff`). Covers the recopy step of v1.4.0, v1.6.0 and v1.9.0.
- `CONTRIBUTING.md` created from `templates/docs/CONTRIBUTING.md`, with the "Branches and commits" section unchanged and the rest filled for this repo (v1.7.0). TOC written by hand to match the headings; `docs_toc.py --fix` was not run.
- `renovate.json` added: preset pinned to `v1.11.1`, `pip-compile` manager over `backend/requirements/{base,dev}.txt`, and the caps `dependabot.yml` enforced (Django <6.1, redis <9, no major/minor of the `python` image) as `packageRules` (v1.9.0 step 1).
- `CLAUDE.md` documents Renovate and the two new root files.

Pending:
- `.github/dependabot.yml` is not deleted: the agent run could not delete files. The v1.11.x upgrade PR from `propagate-release.yml` deletes it; until then Dependabot and Renovate may open the same updates.
- v1.9.0 step 2: `docs_check.py --enforce` was not run (outside the commands allowed to the agent) and this repo has no `shared-docs-check.yml` caller, so there is no `enforce: true` to set. Adding that caller is a separate task.
- `make -C backend test`, `make -C backend check` and `makemigrations --check` could not run in the agent environment (no `SECRET_KEY`); the change touches no Python.
- Still open from the previous checkpoint: no `AGENTS.md` (the Spanish `agents.md` would clash on case-insensitive filesystems) and `CLAUDE.md` does not import `@AGENTS.md`, which needs an owner decision. Also per docs/ROADMAP.md: Meta setup for WhatsApp by the owner, differing Excel header formats between front and back, and size/row caps duplicated by hand.

## terracore-front

Fuente: `.claude/CHECKPOINT.md` en `dev`.

Estado al 2026-12-07. Cambio en curso: adopción de engineering-standards (issue #356, "Adopt engineering-standards", que agrupa v1.4.0, v1.6.0, v1.7.0 y v1.9.0) en la rama chore/adopt-engineering-standards, cortada de dev en 1c10e2a (ya con el PR #355, upgrade a v1.11.1, mergeado). PR #360 (draft, base dev).

Qué hizo este cambio: paso de v1.7.0. `docs/CONTRIBUTING.md` lleva la sección "Branches and commits" de `templates/docs/CONTRIBUTING.md` sin cambios, reemplaza la tabla "Estructura de branches" y la lista "Mensajes de commit" que la duplicaban (lo propio del repo, rama base `dev` y qué workflows validan commits y títulos, pasó a "Flujo de trabajo") y agrega `## Contents`, escrito a mano con las reglas de `docs_toc.py` (el script no se pudo ejecutar en el entorno del agente).

Arreglo de CI (ronda 1 de fix): `ci / Lint, build & test` falló en `src/test/profilePassword.test.tsx` ("creates the first password of a Google account..."), ajeno al diff de docs. Era una carrera del test: `ProfileModal` arranca con `hasPassword = true` (muestra "Contraseña actual") y la quita cuando llega `/auth/users/me/`; el test afirmaba la ausencia apenas aparecía "Guardar cambios", que ya existe antes de esa respuesta. Ahora espera la ausencia con `waitFor`; la afirmación es la misma. Los cinco comandos de done pasan en local (321 archivos, 2915 tests).

Ya resuelto en dev por el PR #355, sin cambio en #360:
- `.agents/agent-standard.md` (v1.4.0, v1.6.0, v1.9.0 paso 3): idéntico byte a byte a v1.11.1 (`cmp`).
- `renovate.json` (v1.9.0 paso 1): preset fijado en `#v1.11.1`; no hay `.github/dependabot.yml`.

Pendiente del issue #356 (debe quedar abierto):
- v1.9.0 paso 2: no hay caller de `shared-docs-check.yml` (ni job `toc`); `docs_check.py --enforce` no se pudo ejecutar. Lectura estática previa (checkpoint anterior): faltan en la raíz `AGENTS.md` (PR #290 abierto), `SECURITY.md`, `CONTRIBUTING.md` (hoy en `docs/`), `CHANGELOG.md`; `api/docs/architecture.md` en minúsculas; título y descripción del README; el job `toc` fallaría en todo Markdown con dos o más `##` sin `## Contents`. Necesita su propio PR, que toca `.github/workflows/` y pide revisión de la dueña.
- El repo sigue sin `AGENTS.md` (PR #290) y `CLAUDE.md` no importa `@AGENTS.md`.

Pendiente: la dueña instala la App de Renovate en la organización `lumina-w` y borra los secrets `PROMOTE_TOKEN` y `DEV_STANDARDS_DEPLOY_KEY`. Siguen pendientes de antes: configuración de Meta para WhatsApp por la dueña, webhook de estado de entrega de Meta, los formatos de encabezado de Excel difieren entre front y back, y los topes de tamaño y filas están duplicados a mano.

## terracore-page

Fuente: `.claude/CHECKPOINT.md` en `dev`.

Estado al 2026-12-07: el repo usa engineering-standards v1.11.1 (PR #252 recopió `.agents/agent-standard.md`, borró `.github/dependabot.yml` y fijó el preset de Renovate); la rama `chore/adopt-engineering-standards-v1-7-v1-9` (issue #253) añade a `docs/CONTRIBUTING.md` la sección "Branches and commits" del template con su tabla de contenidos y reduce `renovate.json` al template, conservando como `packageRules` los ignores de mayores de `typescript` y `prettier-plugin-astro`.
La rama `chore/remove-dependabot` actualiza las menciones a Dependabot en `docs/CONTRIBUTING.md`, `SECURITY.md` y `docs/GOVERNANCE.md`.
Pendiente del issue #253 (v1.9.0, paso 2): correr `docs_check.py --enforce` y corregir lo que reporte (faltan `AGENTS.md`, `CHANGELOG.md` y `CONTRIBUTING.md` en la raíz, y el README debe abrir con "# TerraCore Landing Page" y la descripción de GitHub), crear el caller de `shared-docs-check.yml` que el repo no tiene (adopción v1.2.0 sin hacer) y ponerle `enforce: true`.
Pendiente en la landing: FAQ "¿Funciona sin internet?" y FAQ "¿Puedo migrar desde Excel?" más `public/llms.txt` (ahora también se importa .xlsx), en `constants.ts`.
Pendiente de dependencias: `braces` sigue ignorado con `auditConfig.ignoreGhsas` en `pnpm-workspace.yaml` hasta que exista el parche; revisar si el override de `http-cache-semantics` ya quedó aplicado.
