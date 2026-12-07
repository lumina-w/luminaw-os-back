# Checkpoint

## Current state

- `.agents/agent-standard.md` is a byte-for-byte copy of `docs/agent-standard.md`
  from `lumina-w/engineering-standards` v1.9.0 (issue #115).
- `AGENTS.md` and `CLAUDE.md` reference `v1.9.0` as the source of that copy.
- Workflow refs are on v1.9.0 (PR #114, merged).
- Renovate is the dependency bot: `renovate.json` extends the shared
  baseline `configs/renovate/default.json`. The repo never had
  `.github/dependabot.yml`.
- `CONTRIBUTING.md` exists (issue #111). `.prettierignore` skips it so
  prettier does not repad the template tables.
- `SECURITY.md` and `CHANGELOG.md` exist (issue #115). `CHANGELOG.md` has no
  version sections yet: the repo has no release tags, and the release
  workflow writes them.
- `README.md` opens with `# Lúmina W Landing Page` and repeats the GitHub
  description, as `docs_check.py` expects from `rules/repo-metadata.json`.
- `.env.example` lists only the four `PUBLIC_*` contact form variables. The
  unused `OS_API_URL` / `OS_CATALOG_TOKEN` were removed: no code reads them.

## What this change did (issue #115, adopt engineering-standards v1.9.0)

- Added `renovate.json` from `templates/renovate/renovate.json` (array wrapped
  to satisfy prettier).
- Recopied `.agents/agent-standard.md` and bumped the version mention in
  `AGENTS.md` and `CLAUDE.md`.
- Applied the `docs_check.py --enforce` rules by hand (the script could not be
  run in the agent sandbox): README title and description, `SECURITY.md` and
  `CHANGELOG.md` from the required file set, undocumented `.env.example` keys.

## Pending

- `LICENSE` is missing, and `README.md` links `./LICENSE` (a broken link for
  `docs_check.py`) while its License section claims MIT. The Documentation
  Standard puts Lúmina W's own sites under the proprietary license, and a
  license change needs its own PR approved by the owner. Owner decision.
- No `shared-docs-check.yml` caller exists in `.github/workflows/`, so there
  is nothing to set `enforce: true` on. Adding the caller (with
  `enforce: true`) is a workflow change, best done once `LICENSE` exists so
  the check passes.
- Run `python3 scripts/docs_check.py --enforce` (engineering-standards) once
  for real, including the external URL probe, which was not verified.
- README has no one-line "Security" section linking `SECURITY.md` as the
  Documentation Standard's README layout asks.
- Run `python3 docs_toc.py --fix CONTRIBUTING.md SECURITY.md` once to confirm
  the hand-written TOCs match its output.
- The site does not use `@lumina-w/w-ui`: its whole design system lives in
  `src/styles/global.css` with local Astro components. Migrating onto the
  library is an owner decision and a separate task.
- `CLAUDE.md` imports `@.agents/agent-standard.md` twice (top and before
  "Editing conventions"); harmless, left as is.
