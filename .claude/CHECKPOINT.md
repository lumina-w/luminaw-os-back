# Checkpoint

## Current state
- Branch `chore/adopt-engineering-standards-v1-4-0`, PR against `dev` for issue #183 (adopt engineering-standards v1.4.0).
- `.agents/agent-standard.md` is a byte-for-byte copy of `docs/agent-standard.md` at engineering-standards v1.4.0 (taken from the v1.5.0 checkout; v1.5.0 does not change the file, see its changelog). It now carries a `## Contents` table, the Colombia time rule, the no parent-relative path rule, the "PR waits on a person" rule and the `docs_toc.py --fix` rule.
- `AGENTS.md` and `CLAUDE.md` name the copy's version as `v1.4.0`.
- Earlier: `.claude/shared-git-flow.md` recopied for v1.0.0 (PR #161, issue #152).

## What this change did
- Adoption step 1 of v1.4.0 (recopy `.agents/agent-standard.md`), plus the version reference in `AGENTS.md` and `CLAUDE.md`.

## Pending
- Workflow refs are upgraded separately in PR #182.
- `package.json` (`@lumina-w/dev-standards` at `#v0.31.0`, with `pnpm-lock.yaml`) and `.devcontainer/install-standards.sh` (`STANDARDS_REF` default `v0.31.0`) still point at v0.31.0; bumping them needs a `pnpm install` lock refresh and is its own task.
- Not adopted from earlier releases (out of this issue's scope): the v1.2.0 `docs` job calling `shared-docs-check.yml` with `docs_toc.py --fix` tables in this repo's Markdown, and the v1.3.0 documentation file set (`SECURITY.md`, `CONTRIBUTING.md`, slimmer `CLAUDE.md`).
- Owner: from PR #161, once every caller is on 1.0.0, delete the `PROMOTE_TOKEN`, `BRANCH_PROTECTION_TOKEN` and `DEV_STANDARDS_DEPLOY_KEY` secrets.
