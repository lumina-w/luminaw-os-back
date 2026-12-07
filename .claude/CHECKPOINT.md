# Checkpoint

## Current state
- Branch `docs/adopt-engineering-standards-v1-7-0`, PR against `dev` for issue #190 (adopt engineering-standards v1.7.0).
- `CONTRIBUTING.md` now exists, created from `templates/docs/CONTRIBUTING.md` of engineering-standards v1.7.0. Its "Branches and commits" section is copied unchanged; the other sections are filled in for this repo (setup in the dev image, branch from `dev`, commands in `CLAUDE.md`, CI checks from `ci.yml` and `product-ci.yml`, review through `automerge-dev.yml` and `.github/CODEOWNERS`). Its table of contents follows the `docs_toc.py` format.
- `.agents/agent-standard.md` is a byte-for-byte copy of `docs/agent-standard.md` at engineering-standards v1.6.0 (v1.7.0 does not change it); `AGENTS.md` and `CLAUDE.md` name `v1.6.0`.
- Earlier: v1.6.0 recopy (issue #187, PR #188), v1.4.0 recopy (issue #183, PR #184); `.claude/shared-git-flow.md` recopied for v1.0.0 (PR #161, issue #152).

## What this change did
- Adoption step 1 of v1.7.0: `CONTRIBUTING.md` with the "Branches and commits" section unchanged.
- The template links commands to `AGENTS.md#commands`; this repo keeps its commands in `CLAUDE.md`, so the link points to `CLAUDE.md#commands`. The template's `docs / toc` check row is left out: this repo's CI has no docs job.
- `docs_toc.py --fix` was not run by the agent (only the done-criteria commands are allowed); the table was written by hand in its exact output format and only `CONTRIBUTING.md` was touched.

## Pending
- Workflow refs are upgraded separately in PR #189.
- Run `docs_toc.py` to confirm the `CONTRIBUTING.md` table (it does not cover the rest of the repo's Markdown, which has no tables; adopting the v1.2.0 `docs` job is its own task).
- `package.json` (`@lumina-w/dev-standards` at `#v0.31.0`, with `pnpm-lock.yaml`) and `.devcontainer/install-standards.sh` (`STANDARDS_REF` default `v0.31.0`) still point at v0.31.0; bumping them needs a `pnpm install` lock refresh and is its own task.
- Not adopted from earlier releases (out of scope): the v1.2.0 `docs` job calling `shared-docs-check.yml`, and the rest of the v1.3.0 documentation file set (`SECURITY.md`, slimmer `CLAUDE.md`).
- Owner: from PR #161, once every caller is on 1.0.0, delete the `PROMOTE_TOKEN`, `BRANCH_PROTECTION_TOKEN` and `DEV_STANDARDS_DEPLOY_KEY` secrets.
