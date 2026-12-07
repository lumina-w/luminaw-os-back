# Checkpoint

## Current state
- Branch `docs/adopt-engineering-standards-v1-9-0`, draft PR against `dev` for issue #194 (adopt engineering-standards v1.9.0).
- `.agents/agent-standard.md` is a byte-for-byte copy of `docs/agent-standard.md` at engineering-standards v1.9.0 (checked with `cmp`); `AGENTS.md` and `CLAUDE.md` name `v1.9.0`.
- The repo now has every file the documentation standard requires of a backend: `README.md`, `AGENTS.md`, `CLAUDE.md`, `SECURITY.md`, `LICENSE` (proprietary, 2026), `CONTRIBUTING.md`, `CHANGELOG.md` (Keep a Changelog, `[Unreleased]` only: no release tags yet), `docs/architecture.md` and `docs/runbooks/` (first runbook: `restore-database.md`, from the Restore section of `docs/operations.md`, which now links to it).
- `README.md` opens with `# Lúmina W OS Backend` and repeats the GitHub description from `rules/repo-metadata.json`.
- Every `.env.example` key is documented in some Markdown file (`SALES_REPLY_TO`, `SALES_SIGNATURE`, `OS_PUBLIC_URL` were missing; now in the README variables list).
- Renovate was already adopted: `renovate.json` extends the shared preset and keeps the repo's two `customManagers` (Python and Node base image digests); there is no `.github/dependabot.yml`. Nothing changed for adoption step 1.
- Earlier: v1.7.0 `CONTRIBUTING.md` (issue #190, PR #191), v1.6.0 recopy (issue #187, PR #188), v1.4.0 recopy (issue #183, PR #184); `.claude/shared-git-flow.md` recopied for v1.0.0 (PR #161, issue #152).

## What this change did
- Adoption step 2 of v1.9.0, as far as it could be done without running the script: fixed the required files, README title and description, and undocumented `.env.example` keys that `docs_check.py` checks.
- Adoption step 3: recopied `.agents/agent-standard.md`.

## Pending
- `docs_check.py --enforce` was not run (the agent may only run the done-criteria commands). Its required files, README data and `.env.example` checks were applied by hand; its link, anchor, external URL and command checks over the 98 tracked Markdown files were not.
- Known link findings to expect: `.agents/agent-standard.md` links to `claude-instructions.md`, `engineering-standard/...` and `/docs/engineering-standard/...`, which exist only in engineering-standards. It cannot be edited (byte-for-byte copy), so the caller needs `exclude: '^\.agents/'` (and the same for `.claude/shared-git-flow.md` if it reports anything).
- There is no `shared-docs-check.yml` caller in this repo, so there is no `enforce: true` to set. Adding the `docs` job (calling `shared-docs-check.yml@v1.9.0` with `enforce: true`, after the link findings are fixed) is a workflow change: its own PR, after PR #193 upgrades the workflow refs, with code owner approval.
- Table of contents: the new `SECURITY.md` and `docs/runbooks/restore-database.md` carry the template tables; `README.md`, `docs/operations.md` and most other Markdown files have none. `docs_toc.py --fix` has not been run on the repo.
- `package.json` (`@lumina-w/dev-standards` at `#v0.31.0`, with `pnpm-lock.yaml`) and `.devcontainer/install-standards.sh` (`STANDARDS_REF` default `v0.31.0`) still point at v0.31.0; bumping them needs a lock refresh and is its own task.
- More runbooks could move out of `docs/operations.md` (backup setup, deploy, edge certificates, cutover).
- Owner: v1.9.0 asks to install the Renovate GitHub App on the `lumina-w` organization. From PR #161, once every caller is on 1.0.0, delete the `PROMOTE_TOKEN`, `BRANCH_PROTECTION_TOKEN` and `DEV_STANDARDS_DEPLOY_KEY` secrets.
