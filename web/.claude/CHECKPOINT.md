# Checkpoint

## Current state

- `.agents/agent-standard.md` is the byte-for-byte copy of `docs/agent-standard.md` from `lumina-w/engineering-standards` v1.4.0 (issue #116). `CLAUDE.md` and `AGENTS.md` name `v1.4.0`.
- The engineering-standards refs in `package.json` (`@lumina-w/dev-standards`), `pnpm-lock.yaml`, `.devcontainer/install-standards.sh` and the workflows (`pr-title.yml`, `commit-lint.yml`) still read `v0.31.0`. Workflow refs are upgraded in PR #115 and PR #124.
- `CONTRIBUTING.md` exists (issue #125, engineering-standards v1.7.0): built from `templates/docs/CONTRIBUTING.md`, with its "Branches and commits" section copied unchanged and the rest filled in for this repo.

## This change

- Added `CONTRIBUTING.md` from the v1.7.0 template: the "Branches and commits" section verbatim; setup, making a change, checks and review written for this repo; the table of contents written by hand to match what `docs_toc.py --fix` generates (the script could not be run in the agent environment).
- Left out the template's `docs / toc` row under checks, since this repo has no such CI job yet.

## Pending

- Run `docs_toc.py` on the repo to confirm the table of contents of `CONTRIBUTING.md` (and of the other Markdown files).
- Bump `@lumina-w/dev-standards` in `package.json` and the lockfile, and `STANDARDS_REF` in `.devcontainer/install-standards.sh`, once the workflow ref PRs land.
- Earlier release adoptions not yet done here: the `docs` table-of-contents check (1.2.0), the rest of the documentation files of 1.3.0 (`SECURITY.md`, `LICENSE` set to proprietary), the `@/` path rule and `paths` job (0.35.0).
