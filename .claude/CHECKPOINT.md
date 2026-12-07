# Checkpoint

## Current state
- Branch `chore/adopt-engineering-standards-v1-6-0`, PR against `dev` for issue #187 (adopt engineering-standards v1.6.0).
- `.agents/agent-standard.md` is a byte-for-byte copy of `docs/agent-standard.md` at engineering-standards v1.6.0 (taken from the v1.7.0 checkout; v1.7.0 does not change the file, see its changelog). It now carries the "User interface" section: the product's UI library is the only source of its interface, including backend templates and emails.
- `AGENTS.md` and `CLAUDE.md` name the copy's version as `v1.6.0`.
- Earlier: v1.4.0 recopy (issue #183, PR #184); `.claude/shared-git-flow.md` recopied for v1.0.0 (PR #161, issue #152).

## What this change did
- Adoption step 1 of v1.6.0 (recopy `.agents/agent-standard.md`), plus the version reference in `AGENTS.md` and `CLAUDE.md`.
- No code change: `os_ui` templates are frozen (security and bug fixes only) and new UI goes to `luminaw-os-front`, so the "User interface" rule needs no change here today. It applies to any future template or email work in this repo.

## Pending
- Workflow refs are upgraded separately in PR #186.
- v1.7.0 (`CONTRIBUTING.md` "Branches and commits" section) is not part of issue #187; it comes with its own adoption issue.
- `package.json` (`@lumina-w/dev-standards` at `#v0.31.0`, with `pnpm-lock.yaml`) and `.devcontainer/install-standards.sh` (`STANDARDS_REF` default `v0.31.0`) still point at v0.31.0; bumping them needs a `pnpm install` lock refresh and is its own task.
- Not adopted from earlier releases (out of scope): the v1.2.0 `docs` job calling `shared-docs-check.yml` with `docs_toc.py --fix` tables in this repo's Markdown, and the v1.3.0 documentation file set (`SECURITY.md`, `CONTRIBUTING.md`, slimmer `CLAUDE.md`).
- Owner: from PR #161, once every caller is on 1.0.0, delete the `PROMOTE_TOKEN`, `BRANCH_PROTECTION_TOKEN` and `DEV_STANDARDS_DEPLOY_KEY` secrets.
