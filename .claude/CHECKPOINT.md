# Checkpoint

## Current state
- Branch `chore/adopt-engineering-standards-v1`, draft PR against `dev` for issue #152 (adopt engineering-standards v1.0.0).
- `.claude/shared-git-flow.md` recopied from `docs/claude-git-flow.md` of engineering-standards (v1.0.1 checkout; the file is unchanged since 1.0.0): auto-merge and promotion run only as the `lumina-w-automerge` App, no `PROMOTE_TOKEN` fallback.

## What this change did
- Adoption step 3 (recopy the shared git flow).
- Steps 1 and 2 need no change here: `automerge-dev.yml` uses `secrets: inherit`, so it already passes `AUTOMERGE_APP_PRIVATE_KEY`; the `PROMOTE_TOKEN` removal from `promote-dev-to-stg.yml` ships in the upgrade PR #156 (refs to v1.0.1, which adapts the secrets itself). No `shared-release-main-only.yml` caller and no `DEV_STANDARDS_DEPLOY_KEY` in this repo.

## Pending
- Merge PR #156 (refs to v1.0.1 and the `PROMOTE_TOKEN` removal).
- Pre-existing flaky tests: `attention.tests.test_attention.CollectTests.test_filters_by_product_and_area` and `test_owner_sees_every_area_ordered_by_severity_then_age` fail between 00:00 and 05:00 UTC because the test builds due dates from `NOW.date()` (UTC) while `attention/services.py` `_own_tasks` compares with `timezone.localdate(now)` (America/Bogota). Needs its own fix.
- Owner: once every caller is on 1.0.0, delete the `PROMOTE_TOKEN`, `BRANCH_PROTECTION_TOKEN` and `DEV_STANDARDS_DEPLOY_KEY` secrets.
