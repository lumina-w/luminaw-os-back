# Checkpoint

## Current state
- Branch `chore/adopt-engineering-standards-v1`, PR #161 against `dev` for issue #152 (adopt engineering-standards v1.0.0).
- `.claude/shared-git-flow.md` recopied from `docs/claude-git-flow.md` of engineering-standards (v1.0.1 checkout; the file is unchanged since 1.0.0): auto-merge and promotion run only as the `lumina-w-automerge` App, no `PROMOTE_TOKEN` fallback.
- CI fix round 1: `attention/tests/test_attention.py` now builds task due dates with `timezone.localdate(NOW)`, the same local (America/Bogota) date `attention/services.py` `_own_tasks` compares against, so the two `CollectTests` no longer fail between 00:00 and 05:00 UTC.

## What this change did
- Adoption step 3 (recopy the shared git flow).
- Steps 1 and 2 need no change here: `automerge-dev.yml` uses `secrets: inherit`, so it already passes `AUTOMERGE_APP_PRIVATE_KEY`; the `PROMOTE_TOKEN` removal from `promote-dev-to-stg.yml` ships in the upgrade PR #156 (refs to v1.0.1, which adapts the secrets itself). No `shared-release-main-only.yml` caller and no `DEV_STANDARDS_DEPLOY_KEY` in this repo.
- Fixed the time-of-day dependent attention tests that failed CI on this PR (test-only change; the service already used the local date correctly).

## Pending
- Merge PR #156 (refs to v1.0.1 and the `PROMOTE_TOKEN` removal).
- Owner: once every caller is on 1.0.0, delete the `PROMOTE_TOKEN`, `BRANCH_PROTECTION_TOKEN` and `DEV_STANDARDS_DEPLOY_KEY` secrets.
