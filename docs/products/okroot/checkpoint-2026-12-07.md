# OKroot - Checkpoint

> Última actualización: 2026-12-07
> Copia del checkpoint de cada repo fuente, generada por el sync. Si difiere, manda el del repo.

## okroot-back

Fuente: `.claude/CHECKPOINT.md` en `dev`.

# Checkpoint

## Current state

- Branch `docs/adopt-engineering-standards-v1-7-0`, PR into `dev` for issue #164 (adopt engineering-standards v1.7.0).
- `ruff check .`, `ruff format . --check`, `makemigrations --check --dry-run` clean; 581 tests passing.

## What this change did

- Added `CONTRIBUTING.md` (the repo had none) from `templates/docs/CONTRIBUTING.md` of engineering-standards v1.7.0. The "Branches and commits" section is copied unchanged; Setup, Making a change, Checks and Review are filled in for this repo (base `dev`, the four `ci.yml` gate checks, no CODEOWNERS yet).
- The table of contents was written by hand to match the headings; `docs_toc.py --fix` could not be run by the dev agent.

## Pending

- Run `docs_toc.py CONTRIBUTING.md` once to confirm the table of contents (expected no change).
- `docs / toc` check from the template is not listed: this repo has no docs TOC workflow yet.
- Workflow refs to v1.7.0 are upgraded separately in PR #163.
- Owner: make sure the `AUTOMERGE_APP_PRIVATE_KEY` secret (and the `AUTOMERGE_APP_CLIENT_ID` variable) reach this repo; then delete `DEV_STANDARDS_DEPLOY_KEY` and `PROMOTE_TOKEN` (from #148).
- Not adopted yet: `update-behind-prs.yml` from v0.36.0.
- Phase 2 fridge matcher still planned.

## okroot-front

Fuente: `.claude/CHECKPOINT.md` en `dev`.

# Checkpoint

## Current state
- Branch `docs/adopt-engineering-standards-v1-7-0`, based on `dev` at bf74692 (engineering-standards v1.6.0, #155).
- UI runs on OKroot design system v2.0 (`docs/DESIGN-SYSTEM.md`).
- Four gates green locally: typecheck, lint, test (64 files, 337 tests), build.

## What this change did (issue #159)
- Added `CONTRIBUTING.md`, created from `templates/docs/CONTRIBUTING.md` of
  `lumina-w/engineering-standards` because the repo had none. The "Branches and commits" section is
  copied unchanged; the other sections are filled with this repo's values (base `dev`, the CI check
  names from `ci.yml`, `pr-title.yml`, `validate-pr-base.yml` and the gitleaks job).
- The table of contents was written by hand in the exact `docs_toc.py` format: the agent could not run
  `docs_toc.py --fix` in its sandbox.
- The template's `docs / toc` check row was left out: this repo has no docs TOC workflow.
- Workflow ref upgrade to v1.7.0 is handled separately in PR #158.

## Pending
- Run `python3 docs_toc.py CONTRIBUTING.md` (check mode) to confirm the hand-written TOC.
- If a `docs / toc` check is added to CI later, add it to the table in `CONTRIBUTING.md`.
- Previous pending items (issue #60): visual check of bottom nav on a real device; confirm with product
  that the nav stays hidden on onboarding and auth screens.
- Owner: make sure the `AUTOMERGE_APP_PRIVATE_KEY` secret is available to this repo.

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
