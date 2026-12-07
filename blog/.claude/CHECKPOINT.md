# Checkpoint

> Last updated: 2026-12-07

## Current state

- Workflows still call engineering-standards `v0.36.0` on `dev`. PR #147 (v1.0.1 ref upgrade from `propagate-release.yml`) bumps the refs and already adapts the callers' `secrets:` to v1.0.0 (drops `DEV_STANDARDS_DEPLOY_KEY` and `PROMOTE_TOKEN`, adds `AUTOMERGE_APP_PRIVATE_KEY` to `promote-dev-to-stg.yml`).
- PR #148 (issue #146) recopies `.claude/shared-git-flow.md` from engineering-standards v1.0.0 and updates the Actions secrets list in `docs/ENVIRONMENT.md`.

## This change

- `.claude/shared-git-flow.md`: byte-identical to `docs/claude-git-flow.md` at v1.0.0 (App identities instead of `PROMOTE_TOKEN`).
- `docs/ENVIRONMENT.md`: secrets list now names `AUTOMERGE_APP_PRIVATE_KEY`.
- Not applicable: `RELEASE_APP_PRIVATE_KEY` (repo uses `shared-release.yml`, not the main-only one); `automerge-dev.yml` uses `secrets: inherit`.

## Pending

- Merge #147 so the workflow refs and secrets match v1.0.x.
- `.agents/agent-standard.md` has drifted from the canonical `docs/agent-standard.md` (CLAUDE.md still says v0.18.1); needs its own recopy PR.
- Owner: delete `PROMOTE_TOKEN` and `DEV_STANDARDS_DEPLOY_KEY` once every caller is on v1.0.0.
