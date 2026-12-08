# CLAUDE.md: w-ui

@AGENTS.md

### Critical

- Merging into `main` publishes a public npm release from the commit messages:
  a wrong type or a missing `!` ships the wrong version
  ([release.yml](/.github/workflows/release.yml)).
- Never hand-edit generated files (`src/styles/tokens.css`,
  `src/styles/typography.css`, `src/icons/icon-data.ts`); edit
  `src/tokens/tokens.json` and regenerate ([Conventions](/AGENTS.md#conventions)).
