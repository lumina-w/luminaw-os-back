# Checkpoint

## Current state

- `.agents/agent-standard.md` is the byte-for-byte copy of `docs/agent-standard.md` from `lumina-w/engineering-standards` v1.9.0 (issue #130). `CLAUDE.md` and `AGENTS.md` name `v1.9.0`.
- `renovate.json` extends the shared preset and keeps its Node image `customManagers`; there is no `.github/dependabot.yml`.
- Every file the docs check requires of a frontend exists: `README.md` (opens with `# Lúmina W OS Frontend` and repeats the GitHub description), `AGENTS.md`, `CLAUDE.md`, `SECURITY.md`, `LICENSE` (proprietary, 2026), `CONTRIBUTING.md`, `CHANGELOG.md` (Keep a Changelog, only `[Unreleased]`) and `docs/architecture.md`.
- The engineering-standards refs in `package.json` (`@lumina-w/dev-standards`), `pnpm-lock.yaml`, `.devcontainer/install-standards.sh` and some workflows still read older versions. Workflow refs are upgraded in PR #129.
- The repo has no `shared-docs-check.yml` caller, so no docs check runs in CI.

## This change

- Recopied `.agents/agent-standard.md` from v1.9.0 (new "User interface" section and the docs check rules under "Documentation"), checked with `cmp`.
- Added `SECURITY.md`, `LICENSE`, `CHANGELOG.md` and `docs/architecture.md` from the templates, filled in for this repo.
- README: added the description line, a table of contents and the Architecture, Contributing, Security and License sections.
- `docs_check.py` and `docs_toc.py` could not be run in the agent environment; their rules (required files, README title and description, relative links and anchors, documented scripts) were applied by reading the script.

## Pending

- Add a `shared-docs-check.yml` caller with `enforce: true` (it needs an `exclude` for `.agents/` and `.claude/shared-git-flow.md`, whose links point into engineering-standards), as its own `ci` PR once PR #129 lands. Run `docs_check.py --enforce` and `docs_toc.py` there to confirm.
- `.env.example`: the app's only variable, `VITE_API_TARGET`, lives in `.env.local.example`; decide whether to rename it to `.env.example` as the standard names it.
- Bump `@lumina-w/dev-standards` in `package.json` and the lockfile, and `STANDARDS_REF` in `.devcontainer/install-standards.sh`, once the workflow ref PRs land.
- Earlier release adoptions not yet done here: the `docs` table-of-contents check (1.2.0), the `@/` path rule and `paths` job (0.35.0).
- Owner: install the Renovate GitHub App on the organization (v1.9.0, Owner step 1).
