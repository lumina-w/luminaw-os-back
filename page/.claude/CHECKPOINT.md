# Checkpoint

## Current state

- `.agents/agent-standard.md` is a byte-for-byte copy of `docs/agent-standard.md`
  from `lumina-w/engineering-standards` v1.6.0 (issue #108).
- `AGENTS.md` and `CLAUDE.md` reference `v1.6.0` as the source of that copy.
- `CONTRIBUTING.md` exists (issue #111, engineering-standards v1.7.0). It was
  built from `templates/docs/CONTRIBUTING.md`, and its "Branches and commits"
  section is copied unchanged. `.prettierignore` skips the file so prettier
  does not repad the copied tables.
- Workflow refs to v1.7.0 are upgraded separately in PR #110.

## What this change did

- Added `CONTRIBUTING.md`. The "Branches and commits" section and the TOC
  layout are identical to the template. The repo-specific sections (Setup,
  Making a change, Checks, Review) describe this repo: base `dev`, the CI
  checks `Format & build`, `gitleaks / Secret scan (gitleaks)` and `ci / gate`,
  and the owner-only merge of `stg -> main`.
- Wrote the TOC by hand in the format `docs_toc.py --fix` generates. The
  script could not be run in the agent sandbox.
- Linked `CONTRIBUTING.md` from the README's related docs line.

## Pending

- Run `python3 docs_toc.py --fix CONTRIBUTING.md` (engineering-standards
  `scripts/`) once to confirm the hand-written TOC matches its output.
- The site does not use `@lumina-w/w-ui`: its whole design system lives in
  `src/styles/global.css` with local Astro components. Migrating onto the
  library (and reconciling the "Single CSS source of truth" section of
  `CLAUDE.md` / `DESIGN.md` with the new rule) is an owner decision and a
  separate task.
- v1.2.0 / v1.3.0 adoption (docs TOC check in CI, `docs_toc.py --fix` across
  Markdown files, Documentation Standard file set and `SECURITY.md`) has not
  been done in this repo. Until then there is no `docs / toc` check, so the
  template's row for it was left out of `CONTRIBUTING.md`.
- `CLAUDE.md` imports `@.agents/agent-standard.md` twice (top and before
  "Editing conventions"); harmless, left as is.
