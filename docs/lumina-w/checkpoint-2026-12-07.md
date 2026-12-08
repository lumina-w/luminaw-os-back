# Lúmina W - Checkpoint

> Última actualización: 2026-12-07
> Copia del checkpoint de cada repo fuente, generada por el sync. Si difiere, manda el del repo.

## blog-w

Fuente: `.claude/CHECKPOINT.md` en `dev`.

# Checkpoint

> Last updated: 2026-12-07

## Current state

- Workflows on `dev` call engineering-standards `v1.4.0` (PR #155, merged).
- `.claude/shared-git-flow.md` is byte-identical to `docs/claude-git-flow.md` of engineering-standards.
- PR for issue #156 recopies `.agents/agent-standard.md` from engineering-standards v1.4.0.

## This change

- `.agents/agent-standard.md`: byte-identical to `docs/agent-standard.md` at v1.4.0 (table of contents, repo-kind rule, Colombia time, no parent-relative paths, no agent arms auto-merge, tell the operator when a PR waits on a person, regenerate TOCs with `docs_toc.py --fix`). v1.5.0 does not change that file.
- `CLAUDE.md` and `AGENTS.md`: version reference `v0.18.1` -> `v1.4.0`, dates updated.
- Not applicable from v1.4.0: the license rule (repo has no LICENSE file; adoption only asks for the recopy).

## Pending

- Owner: delete `PROMOTE_TOKEN` and `DEV_STANDARDS_DEPLOY_KEY` once every caller is on v1.0.0 (if not done yet).
- Repo docs (`CLAUDE.md`, `AGENTS.md`, `docs/`) are in Spanish, while the agent standard asks for English in everything written into a repository; needs an owner decision.
- No `LICENSE` file; the standard says product repositories are proprietary (`templates/docs/licenses/PROPRIETARY`). Own task.
- No Docker environment yet (Develop inside the container section). Own task.

## luminaw-page

Fuente: `.claude/CHECKPOINT.md` en `dev`.

# Checkpoint

## Current state

- `.agents/agent-standard.md` is a byte-for-byte copy of `docs/agent-standard.md`
  from `lumina-w/engineering-standards` v1.11.1 (upgrade PR #128). `AGENTS.md`
  now names `v1.11.1` as its source.
- Workflow refs are on v1.11.1. Every workflow runs on `ubuntu-latest`.
- Renovate is the dependency bot (`renovate.json`); there is no
  `.github/dependabot.yml`.
- `CONTRIBUTING.md`, `SECURITY.md` and `CHANGELOG.md` exist.
- Documentation layout follows the Documentation Standard (issue #129,
  v1.3.0 step 1):
  - `AGENTS.md` uses the template sections (Mandatory standard, Project,
    Commands table, Architecture map, Conventions, Testing, Constraints,
    Related repositories) plus a "Deployment and CI" section. It holds all
    repo-specific content that used to live in `CLAUDE.md`, and is the only
    place the commands are written.
  - `CLAUDE.md` follows `templates/agents/CLAUDE.md`: imports `@AGENTS.md`,
    `@.agents/agent-standard.md` and the shared git flow block, plus a
    Critical section of eight items. No "Claude Code" section (the repo has
    no MCP servers, skills or hooks of its own).
  - `README.md` links the commands in `AGENTS.md`, has Contributing and
    Security sections, and a `## Contents` table between toc markers.
  - `AGENTS.md`, `README.md`, `DESIGN.md` and `docs/ROADMAP.md` carry
    `<!-- toc -->` tables written by hand following `docs_toc.py` rules.

## What this change did (issue #129, adopt engineering-standards)

- Restructured `AGENTS.md` / `CLAUDE.md` as above; removed the stale
  "CI runner" section (it claimed self-hosted runners, but every workflow
  runs on `ubuntu-latest`) and the duplicated `@.agents/agent-standard.md`
  import.
- README: commands moved out (link to `AGENTS.md#commands`), Contributing and
  Security lines added, stale "`api/` functions" hosting claim fixed, git flow
  link points to `.claude/shared-git-flow.md`.
- Added tables of contents to `DESIGN.md` and `docs/ROADMAP.md`.

## Pending

- `LICENSE` is missing. README's License section claims MIT and links
  `./LICENSE`; the Documentation Standard puts Lúmina W's own sites under the
  proprietary license, and a license change needs its own PR approved by the
  owner. Owner decision.
- No `shared-docs-check.yml` caller exists in `.github/workflows/`, so there
  is nothing to set `enforce: true` on. Adding it is a workflow change, best
  done once `LICENSE` exists so the check passes.
- `docs_check.py --enforce` and `docs_toc.py` could not run in the agent
  sandbox (python blocked); run them once for real.
- `.claude/CHECKPOINT.md` has three `##` sections and no table of contents;
  `docs_toc.py` would flag it.
- README is not fully on the template layout (no Overview, Environments,
  Deployment-per-environment or Documentation sections; title is not
  `# <Product> <Component>`).
- README troubleshooting still has a "Ghost-num shows the wrong number" row
  that predates ghost words.
- No Docker environment (`compose.yml`, devcontainer) yet: its own task.
- The site does not use `@lumina-w/w-ui`; migrating is an owner decision.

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
- v1.9.0 paso 2: no hay caller de `shared-docs-check.yml` (ni job `toc`); `docs_check.py --enforce` no se pudo ejecutar. Lectura estática previa (checkpoint anterior): faltan en la raíz `AGENTS.md` (PR #290 abierto), `SECURITY.md`, `CONTRIBUTING.md` (hoy en `docs/`), `CHANGELOG.md`; `docs/architecture.md` en minúsculas; título y descripción del README; el job `toc` fallaría en todo Markdown con dos o más `##` sin `## Contents`. Necesita su propio PR, que toca `.github/workflows/` y pide revisión de la dueña.
- El repo sigue sin `AGENTS.md` (PR #290) y `CLAUDE.md` no importa `@AGENTS.md`.

Pendiente: la dueña instala la App de Renovate en la organización `lumina-w` y borra los secrets `PROMOTE_TOKEN` y `DEV_STANDARDS_DEPLOY_KEY`. Siguen pendientes de antes: configuración de Meta para WhatsApp por la dueña, webhook de estado de entrega de Meta, los formatos de encabezado de Excel difieren entre front y back, y los topes de tamaño y filas están duplicados a mano.

## terracore-page

Fuente: `.claude/CHECKPOINT.md` en `dev`.

Estado al 2026-12-07: el repo usa engineering-standards v1.11.1 (PR #252 recopió `.agents/agent-standard.md`, borró `.github/dependabot.yml` y fijó el preset de Renovate); la rama `chore/adopt-engineering-standards-v1-7-v1-9` (issue #253) añade a `docs/CONTRIBUTING.md` la sección "Branches and commits" del template con su tabla de contenidos y reduce `renovate.json` al template, conservando como `packageRules` los ignores de mayores de `typescript` y `prettier-plugin-astro`.
La rama `chore/remove-dependabot` actualiza las menciones a Dependabot en `docs/CONTRIBUTING.md`, `SECURITY.md` y `docs/GOVERNANCE.md`.
Pendiente del issue #253 (v1.9.0, paso 2): correr `docs_check.py --enforce` y corregir lo que reporte (faltan `AGENTS.md`, `CHANGELOG.md` y `CONTRIBUTING.md` en la raíz, y el README debe abrir con "# TerraCore Landing Page" y la descripción de GitHub), crear el caller de `shared-docs-check.yml` que el repo no tiene (adopción v1.2.0 sin hacer) y ponerle `enforce: true`.
Pendiente en la landing: FAQ "¿Funciona sin internet?" y FAQ "¿Puedo migrar desde Excel?" más `public/llms.txt` (ahora también se importa .xlsx), en `constants.ts`.
Pendiente de dependencias: `braces` sigue ignorado con `auditConfig.ignoreGhsas` en `pnpm-workspace.yaml` hasta que exista el parche; revisar si el override de `http-cache-semantics` ya quedó aplicado.

## okroot-back

Fuente: `.claude/CHECKPOINT.md` en `dev`.

# Checkpoint

## Current state

- Branch `chore/adopt-engineering-standards-v1-0-0`, PR into `dev` for issue #148 (adopt engineering-standards v1.0.0).
- `make lint`, `ruff format . --check`, `makemigrations --check --dry-run` clean; 581 tests passing.

## What this change did

- Recopied `.claude/shared-git-flow.md` from engineering-standards v1.0.0 (`docs/claude-git-flow.md`, identical in v1.0.1). It now describes the `lumina-w-automerge` App instead of `PROMOTE_TOKEN`.
- `docs/DEPLOYMENT.md`: dropped `DEV_STANDARDS_DEPLOY_KEY` (unused since 0.27.0, undeclared in 1.0.0) and documented `AUTOMERGE_APP_PRIVATE_KEY`.

## Pending

- Adoption steps 1 and 2 (caller secrets) are done in PR #149 (`propagate-release.yml`, refs to v1.0.1), which must merge for the workflows to match the recopied docs. They cannot land apart from the ref bump: v0.36.0 promotion still needs `PROMOTE_TOKEN`.
- `shared-release-main-only.yml` / `RELEASE_APP_PRIVATE_KEY`: does not apply (flow repo with `dev`).
- Owner: make sure the `AUTOMERGE_APP_PRIVATE_KEY` secret (and the `AUTOMERGE_APP_CLIENT_ID` variable) reach this repo; then delete `DEV_STANDARDS_DEPLOY_KEY` and `PROMOTE_TOKEN`.
- Not adopted yet: `update-behind-prs.yml` from v0.36.0 (outside this issue).
- Phase 2 fridge matcher still planned.

## okroot-front

Fuente: `.claude/CHECKPOINT.md` en `dev`.

# Checkpoint

## Current state
- Branch `chore/adopt-engineering-standards-v1-0-0`, based on `dev` at 3820fbf (engineering-standards v0.36.0, #140).
- UI runs on OKroot design system v2.0 (`docs/DESIGN-SYSTEM.md`).
- Four gates green locally: typecheck, lint, test (64 files, 337 tests), build.

## What this change did (issue #143)
- Recopied `.claude/shared-git-flow.md` byte-for-byte from `docs/claude-git-flow.md` of
  `lumina-w/engineering-standards` v1.0.0 (identical in v1.0.1). It now describes the
  `lumina-w-automerge` and `lumina-w-release` GitHub Apps instead of `PROMOTE_TOKEN`, and drops the
  old local "Canonical source" header comment that the canonical file does not carry.
- Workflow secret changes (adoption steps 1 and 2) are not in this change: PR #144
  (`ci(ci): use engineering-standards v1.0.1`) already drops `DEV_STANDARDS_DEPLOY_KEY` from
  `commit-lint.yml` and `pr-title.yml` and replaces `PROMOTE_TOKEN` with `AUTOMERGE_APP_PRIVATE_KEY`
  in `promote-dev-to-stg.yml`. `automerge-dev.yml` uses `secrets: inherit`, so it needs no edit.
  `shared-release-main-only.yml` is not used here (flow repo, not main-only).

## Pending
- Merge PR #144 (breaking upgrade, waits for owner review); until then the callers still pass the
  removed secrets to the v0.36.0 workflows, which is fine.
- Owner: make sure the `AUTOMERGE_APP_PRIVATE_KEY` secret is available to this repo.
- Previous pending items (issue #60): visual check of bottom nav on a real device; confirm with product
  that the nav stays hidden on onboarding and auth screens.

## okroot-page

Fuente: `.claude/CHECKPOINT.md` en `dev`.

# Checkpoint

## Current state

- Static Astro landing for OKRoot on the `dev -> stg -> main` flow; CI calls lumina-w/engineering-standards shared workflows at `v1.11.1` (upgrade PR #134).
- `.agents/agent-standard.md` is the byte-for-byte copy of `docs/agent-standard.md` at `v1.11.1`, recopied by the release upgrade PR; `AGENTS.md` and `CLAUDE.md` now name that version.
- `renovate.json` exists (preset pinned to `v1.11.1` by the upgrade PR); there is no `.github/dependabot.yml`.
- `CONTRIBUTING.md` exists with the "Branches and commits" section from `templates/docs/CONTRIBUTING.md` (issue #135, this change).

## What this change did (issue #135, Adopt engineering-standards)

- v1.4.0, v1.6.0 and v1.9.0 step 3 (recopy `.agents/agent-standard.md`): already done by the release upgrade PR; only the stale `v1.6.0` version note in `AGENTS.md` and `CLAUDE.md` was updated to `v1.11.1`.
- v1.7.0: created `CONTRIBUTING.md` from the template, with the "Branches and commits" section copied unchanged and the repo-specific parts (setup, base branch `dev`, checks, review) filled in. TOC written by hand in the template's format.
- v1.9.0 step 1: already done on `dev` by the upgrade PR (`renovate.json` present, no Dependabot config).
- `npm run lint` and `npm run build` pass.

## Pending

- v1.9.0 step 2: `docs_check.py --enforce` was not run (the agent could not run Python in its sandbox), and the repo has no `shared-docs-check.yml` caller to set `enforce: true` on. Needs: add a `docs` caller workflow, run the check, fix findings. Known gaps from the script's required-files list: `SECURITY.md`, `LICENSE` (owner decides the license), `CHANGELOG.md`; README title must be `# OKroot Landing Page` plus the GitHub description.
- `docs_toc.py --fix` not run on `CONTRIBUTING.md` (same reason); the hand-written TOC follows the template.
- Earlier adoption steps (v1.2.0 docs job, v1.3.0 documentation file set, slimming `CLAUDE.md` to import `@AGENTS.md`) overlap with the item above.
- Once every caller is on 1.0.0+, the owner deletes `PROMOTE_TOKEN`, `BRANCH_PROTECTION_TOKEN` and this repo's `DEV_STANDARDS_DEPLOY_KEY` secret (carried over from #109).

## agents

Fuente: `.claude/CHECKPOINT.md` en `main`.

# Checkpoint

## Contents

<!-- toc -->
- [Current state](#current-state)
- [Last change (issue #132)](#last-change-issue-132)
- [Pending](#pending)
<!-- tocstop -->

## Current state

- Reusable AI agent workflows (`dev-agent.yml`, `docs-sync.yml`, `qa-agent.yml`,
  `shared-claude-code-review.yml`) released automatically from `main`.
- The repo carries `.agents/agent-standard.md`, a byte-for-byte copy of
  `docs/agent-standard.md` from `lumina-w/engineering-standards` (identical to
  v1.11.2), and `AGENTS.md` points to it.
- Dependency updates go through Renovate (`renovate.json`). The repo never had
  `.github/dependabot.yml`.
- Every file the Documentation Standard requires for a Tooling repo exists:
  `README.md`, `AGENTS.md`, `CLAUDE.md`, `SECURITY.md`, `LICENSE` (MIT),
  `CONTRIBUTING.md`, `CHANGELOG.md`.

## Last change (issue #132)

Adoption of the pending engineering-standards sections (v1.3.0, v1.4.0,
v1.6.0, v1.7.0, v1.9.0):

- Added `CLAUDE.md` (imports `@AGENTS.md` and `@.agents/agent-standard.md`,
  plus a Critical section), `SECURITY.md` from the template and `LICENSE`
  (MIT, 2026, as the standard's table says for `agents`).
- `README.md` now opens with `# Lúmina W Agents` and repeats the GitHub
  description from `rules/repo-metadata.json`; added Contributing, Security
  and License sections.
- `CONTRIBUTING.md` carries the template's "Branches and commits" section
  unchanged (v1.7.0).
- `AGENTS.md` got a Commands section (the YAML lint commands moved there from
  `CONTRIBUTING.md`) and links the commit rules instead of repeating them.
- Tables of contents written by hand, following `docs_toc.py`'s format, in
  `README.md`, `AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md` and this file.
- The agent standard recopies (v1.4.0, v1.6.0, v1.9.0) and `renovate.json`
  were already done by earlier upgrade PRs.

## Pending

- Run `python3 scripts/docs_toc.py` and `python3 scripts/docs_check.py
  --enforce` from engineering-standards on this repo: the dev agent could not
  run them. External URLs were not checked.
- Decide whether this repo gets a `shared-docs-check.yml` caller with
  `enforce: true` (none exists today, so there was nothing to set).
- `AGENTS.md` still does not follow the template's section layout (Project,
  Architecture map, Testing, Constraints, Related repositories), and the
  README does not have the template's badges or Overview/Stack/Getting started
  sections.
- `.claude/settings.json` with the layer 2 hooks.
- Close issue #132 once the PR merges and the checks above pass.
