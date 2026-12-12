# Checkpoint: luminaw-docs

## Current state

- Public documentation repository for Lúmina W. No public guide yet; internal docs live in
  `lumina-w/luminaw-os-back` under `docs/lumina-w/`.
- Flow: `dev -> stg -> main`. CI workflows call `lumina-w/engineering-standards` at `v1.7.0`
  (PR #75, merged).
- `.agents/agent-standard.md` is a byte-for-byte copy of `docs/agent-standard.md` from
  engineering-standards `v1.6.0`; `AGENTS.md` names that version.
- `CONTRIBUTING.md` exists, with the "Branches and commits" section of the engineering-standards
  `v1.7.0` template copied unchanged.

## What this change did (issue #76)

- Created `CONTRIBUTING.md` from `templates/docs/CONTRIBUTING.md` of engineering-standards
  `v1.7.0`: "Branches and commits" copied unchanged, plus "Before you start" (links the agent
  standard) and "Making a change" (branch from and PR into `dev`).
- Left out the template's "Setup", "Checks a pull request needs" and "Review" sections and the
  links to `.claude/shared-git-flow.md` and `AGENTS.md#commands`: the repo has no setup beyond
  the README, no docs TOC check, no CODEOWNERS, no shared git flow file and no Commands section.
- The table of contents was written by hand in the template's format; `docs_toc.py --fix` could
  not be run in the agent environment.

## Pending

- Run `docs_toc.py --fix` on `CONTRIBUTING.md` to confirm the hand-written TOC matches.
- The standard says `dev -> stg -> main` repos, docs repos included, carry `.claude/settings.json`
  and a `CLAUDE.md` that imports `@.claude/shared-git-flow.md`. This repo has neither; adopting
  them is a separate task. Once it exists, `CONTRIBUTING.md` can link the git flow as the
  template does.
- The "User interface" section does not apply until the repo renders a docs site; when it does,
  the site uses `@lumina-w/w-ui`.
