# Checkpoint: luminaw-docs

## Current state

- Public documentation repository for Lúmina W. No public guide yet; internal docs live in
  `lumina-w/luminaw-os-back` under `docs/lumina-w/`.
- Flow: `dev -> stg -> main`. CI workflows call `lumina-w/engineering-standards` at `v1.6.0`
  (PR #72, merged).
- `.agents/agent-standard.md` is a byte-for-byte copy of `docs/agent-standard.md` from
  engineering-standards `v1.6.0`; `AGENTS.md` names that version.

## What this change did (issue #73)

- Recopied `.agents/agent-standard.md` from engineering-standards `v1.6.0` (adds the
  "User interface" section, the Colombia time and path rules, the no-agent-merge rule, the
  handover rule for PRs waiting on a person, the table of contents and the `docs_toc.py` note).
- Updated the version reference in `AGENTS.md` from `v0.16.1` to `v1.6.0`.

## Pending

- The standard says `dev -> stg -> main` repos, docs repos included, carry `.claude/settings.json`
  and a `CLAUDE.md` that imports `@.claude/shared-git-flow.md`. This repo has neither; adopting
  them is a separate task.
- engineering-standards `v1.7.0` asks for a "Branches and commits" section in `CONTRIBUTING.md`;
  this repo has no `CONTRIBUTING.md` yet. Separate task.
- The "User interface" section does not apply until the repo renders a docs site; when it does,
  the site uses `@lumina-w/w-ui`.
