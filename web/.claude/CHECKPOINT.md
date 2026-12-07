# Checkpoint

## Current state

- `.agents/agent-standard.md` is the byte-for-byte copy of `docs/agent-standard.md` from `lumina-w/engineering-standards` v1.4.0 (issue #116). `CLAUDE.md` and `AGENTS.md` name `v1.4.0`.
- The engineering-standards refs in `package.json` (`@lumina-w/dev-standards`), `pnpm-lock.yaml`, `.devcontainer/install-standards.sh` and the workflows (`pr-title.yml`, `commit-lint.yml`) still read `v0.31.0`. Workflow refs are upgraded in PR #115.

## This change

- Recopied the agent standard from v1.4.0 (adds the "Merging" rule about telling the operator when a PR waits on a person, plus the 1.1.0 to 1.3.0 changes: Colombia time, no parent-relative paths, table of contents).
- Updated the version mention in `CLAUDE.md` and `AGENTS.md`.

## Pending

- Bump `@lumina-w/dev-standards` in `package.json` and the lockfile, and `STANDARDS_REF` in `.devcontainer/install-standards.sh`, once PR #115 lands.
- Earlier release adoptions not yet done here: the `docs` table-of-contents check (1.2.0), the documentation files of 1.3.0 (`SECURITY.md`, `CONTRIBUTING.md`, `LICENSE` set to proprietary), the `@/` path rule and `paths` job (0.35.0).
