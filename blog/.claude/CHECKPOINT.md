# Checkpoint

> Last updated: 2026-12-07

## Current state

- Workflows on `dev` call engineering-standards `v1.4.0` (PR #155, merged).
- `.claude/shared-git-flow.md` is byte-identical to `docs/claude-git-flow.md` of engineering-standards.
- PR for issue #156 recopies `.agents/agent-standard.md` from engineering-standards v1.4.0.

## This change

- `.agents/agent-standard.md`: byte-identical to `docs/agent-standard.md` at v1.4.0 (table of contents, repo-kind rule, Colombia time, no parent-relative paths, no agent arms auto-merge, tell the operator when a PR waits on a person, regenerate TOCs with `docs_toc.py --fix`). v1.5.0 does not change that file.
- `CLAUDE.md` and `AGENTS.md`: version reference `v0.18.1` -> `v1.4.0`, dates updated.
- Not applicable from v1.4.0: the license rule (repo has no LICENSE file; adoption only asks for the recopy).

## Pending

- Owner: delete `PROMOTE_TOKEN` and `DEV_STANDARDS_DEPLOY_KEY` once every caller is on v1.0.0 (if not done yet).
- Repo docs (`CLAUDE.md`, `AGENTS.md`, `docs/`) are in Spanish, while the agent standard asks for English in everything written into a repository; needs an owner decision.
- No `LICENSE` file; the standard says product repositories are proprietary (`templates/docs/licenses/PROPRIETARY`). Own task.
- No Docker environment yet (Develop inside the container section). Own task.
