# Checkpoint

## Current state

- `.agents/agent-standard.md` is a byte-for-byte copy of `docs/agent-standard.md`
  from `lumina-w/engineering-standards` v1.6.0 (issue #108).
- `AGENTS.md` and `CLAUDE.md` reference `v1.6.0` as the source of that copy.
- Workflow refs are upgraded separately in PR #107.

## What this change did

- Recopied the agent standard. v1.6.0 adds the "User interface" section: the
  product's UI library (`@lumina-w/w-ui` for Lúmina W-branded surfaces) is the
  only source of the interface; no custom components, own CSS or style
  overrides in a product; a missing component is proposed as an issue in the
  library and built there after the owner approves it.
- Bumped the version reference in `AGENTS.md` and `CLAUDE.md`.

## Pending

- The site does not use `@lumina-w/w-ui`: its whole design system lives in
  `src/styles/global.css` with local Astro components. Migrating onto the
  library (and reconciling the "Single CSS source of truth" section of
  `CLAUDE.md` / `DESIGN.md` with the new rule) is an owner decision and a
  separate task, not part of #108.
- v1.7.0 adoption (the "Branches and commits" section in `CONTRIBUTING.md`) is
  not part of #108.
- v1.2.0 / v1.3.0 adoption (docs TOC check in CI, `docs_toc.py --fix` across
  Markdown files, Documentation Standard file set and `SECURITY.md`) has not
  been done in this repo.
- `CLAUDE.md` imports `@.agents/agent-standard.md` twice (top and before
  "Editing conventions"); harmless, left as is.
