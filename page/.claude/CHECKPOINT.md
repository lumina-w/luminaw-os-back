# Checkpoint

## Current state

- `.agents/agent-standard.md` is a byte-for-byte copy of `docs/agent-standard.md`
  from `lumina-w/engineering-standards` v1.11.1 (upgrade PR #128). `AGENTS.md`
  now names `v1.11.1` as its source.
- Workflow refs are on v1.11.1. Every workflow runs on `ubuntu-latest`.
- Renovate is the dependency bot (`renovate.json`); there is no
  `.github/dependabot.yml`.
- `CONTRIBUTING.md`, `SECURITY.md` and `CHANGELOG.md` exist.
- Documentation layout follows the Documentation Standard (issue #129,
  v1.3.0 step 1):
  - `AGENTS.md` uses the template sections (Mandatory standard, Project,
    Commands table, Architecture map, Conventions, Testing, Constraints,
    Related repositories) plus a "Deployment and CI" section. It holds all
    repo-specific content that used to live in `CLAUDE.md`, and is the only
    place the commands are written.
  - `CLAUDE.md` follows `templates/agents/CLAUDE.md`: imports `@AGENTS.md`,
    `@.agents/agent-standard.md` and the shared git flow block, plus a
    Critical section of eight items. No "Claude Code" section (the repo has
    no MCP servers, skills or hooks of its own).
  - `README.md` links the commands in `AGENTS.md`, has Contributing and
    Security sections, and a `## Contents` table between toc markers.
  - `AGENTS.md`, `README.md`, `DESIGN.md` and `docs/ROADMAP.md` carry
    `<!-- toc -->` tables written by hand following `docs_toc.py` rules.

## What this change did (issue #129, adopt engineering-standards)

- Restructured `AGENTS.md` / `CLAUDE.md` as above; removed the stale
  "CI runner" section (it claimed self-hosted runners, but every workflow
  runs on `ubuntu-latest`) and the duplicated `@.agents/agent-standard.md`
  import.
- README: commands moved out (link to `AGENTS.md#commands`), Contributing and
  Security lines added, stale "`api/` functions" hosting claim fixed, git flow
  link points to `.claude/shared-git-flow.md`.
- Added tables of contents to `DESIGN.md` and `docs/ROADMAP.md`.

## Pending

- `LICENSE` is missing. README's License section claims MIT and links
  `./LICENSE`; the Documentation Standard puts Lúmina W's own sites under the
  proprietary license, and a license change needs its own PR approved by the
  owner. Owner decision.
- No `shared-docs-check.yml` caller exists in `.github/workflows/`, so there
  is nothing to set `enforce: true` on. Adding it is a workflow change, best
  done once `LICENSE` exists so the check passes.
- `docs_check.py --enforce` and `docs_toc.py` could not run in the agent
  sandbox (python blocked); run them once for real.
- `.claude/CHECKPOINT.md` has three `##` sections and no table of contents;
  `docs_toc.py` would flag it.
- README is not fully on the template layout (no Overview, Environments,
  Deployment-per-environment or Documentation sections; title is not
  `# <Product> <Component>`).
- README troubleshooting still has a "Ghost-num shows the wrong number" row
  that predates ghost words.
- No Docker environment (`compose.yml`, devcontainer) yet: its own task.
- The site does not use `@lumina-w/w-ui`; migrating is an owner decision.
