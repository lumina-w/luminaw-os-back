# Checkpoint

## Current state

- `.agents/agent-standard.md` is a byte-for-byte copy of `docs/agent-standard.md`
  from `lumina-w/engineering-standards` v1.4.0 (issue #104).
- `AGENTS.md` and `CLAUDE.md` reference `v1.4.0` as the source of that copy.
- Workflow refs are upgraded separately in PR #103.

## What this change did

- Recopied the agent standard (adds the Contents table, the rule that applies
  it to every repository, Colombia time for people-facing dates, no
  parent-relative paths, no agent merges or arms auto-merge, tell the owner
  when a PR waits on a person, regenerate TOCs after heading changes).
- Bumped the version reference in `AGENTS.md` and `CLAUDE.md`.

## Pending

- v1.2.0 / v1.3.0 adoption (docs TOC check in CI, `docs_toc.py --fix` across
  Markdown files, Documentation Standard file set and `SECURITY.md`) is not
  part of #104 and has not been done in this repo.
- `CLAUDE.md` imports `@.agents/agent-standard.md` twice (top and before
  "Editing conventions"); harmless, left as is.
