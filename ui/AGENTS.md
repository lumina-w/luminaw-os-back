# AGENTS.md: w-ui

Instructions for any AI coding agent working in this repository. What goes in
each section is in the Documentation Standard of `lumina-w/engineering-standards`
(`docs/engineering-standard/documentation-standard.md`, "AGENTS.md").

## Contents

<!-- toc -->

- [Mandatory standard](#mandatory-standard)
- [Project](#project)
- [Commands](#commands)
- [Architecture map](#architecture-map)
- [Conventions](#conventions)
- [Testing](#testing)
- [Constraints](#constraints)
- [Related repositories](#related-repositories)

<!-- tocstop -->

## Mandatory standard

Before any change, read `.agents/agent-standard.md` and follow it. It is the
Lúmina W agent standard, a byte-for-byte copy of `docs/agent-standard.md` in
`lumina-w/engineering-standards`: branches, commits, verification, collision
checks, pull requests, merging limits and documentation. Never edit the copy
here; change the canonical file and recopy it. This file adds only what is
specific to this repository and wins over the standard where they overlap.

This repository is main-only: branch from `main` as `<type>/<short-description>`
and open the pull request into `main`.

## Project

`@lumina-w/w-ui` is the shared React design system of Lúmina W, a library: design
tokens, base styles, fonts, icons, brand files and reusable React components for
wavival.dev, the Lúmina W page, Blog W and Lúmina W OS. It follows the
[React Design System Standard](https://github.com/lumina-w/engineering-standards/blob/main/docs/engineering-standard/react-design-system-standard.md)
and is published to the public npm registry by `release.yml`.

## Commands

Every command runs inside the `dev` image, from the devcontainer or through
Compose (`NODE_VERSION=$(cat .nvmrc)` exported first). This table is the only
place they are written; the README links here.

| Task                        | Command                                                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Install                     | `docker compose build ui` (dependencies install only when the image is built)                                |
| Run locally                 | `docker compose up ui` (Storybook at `http://ui.luminaw.localhost:6006`)                                     |
| Test (full suite)           | `docker compose run --rm ui pnpm run test:coverage`                                                          |
| Accessibility               | `docker compose run --rm ui sh -c 'pnpm run build-storybook && pnpm run test:a11y'`                          |
| Typecheck                   | `docker compose run --rm ui pnpm run typecheck`                                                              |
| Lint                        | `docker compose run --rm ui pnpm run lint`                                                                   |
| Format                      | `docker compose run --rm ui pnpm run format:check`                                                           |
| Build                       | `docker compose run --rm ui pnpm run build`                                                                  |
| Package dry run             | `docker compose run --rm ui pnpm pack --dry-run`                                                             |
| Regenerate tokens and icons | `docker compose run --rm ui pnpm run tokens:build`                                                           |
| Runtime preview             | `docker build --target runtime -t w-ui-storybook . && docker run --rm -p 127.0.0.1:6006:8080 w-ui-storybook` |
| Tables of contents          | `python3 <engineering-standards>/scripts/docs_toc.py --fix`                                                  |

A `package.json` or `pnpm-lock.yaml` change needs `docker compose up --build --renew-anon-volumes`.

## Architecture map

| Folder                                                        | What lives there                                                                          |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `src/components/atoms`, `molecules`, `organisms`, `templates` | React components by atomic layer, with their stories                                      |
| `src/tokens/tokens.json`                                      | Token source; `scripts/generate-tokens.mjs` writes the CSS from it                        |
| `src/styles/`                                                 | `tokens.css` and `typography.css` (generated), `theme.css`, `components.css`, `fonts.css` |
| `src/icons/`                                                  | Icon component and `icon-data.ts` (generated from `src/assets/icons/`)                    |
| `src/assets/`                                                 | Fonts, icon SVGs and brand files shipped as raw files under `dist/`                       |
| `src/lib/`                                                    | Helpers shared by components                                                              |
| `scripts/`                                                    | Token, icon and style build scripts                                                       |
| `tests/`, `e2e/`                                              | Vitest unit and SSR tests; Playwright and axe accessibility suite                         |
| `.storybook/`                                                 | Storybook configuration                                                                   |

Details in [docs/architecture.md](/docs/architecture.md).

## Conventions

- Tokens: edit `src/tokens/tokens.json`, then regenerate. Never hand-edit
  `src/styles/tokens.css`, `src/styles/typography.css` or `src/icons/icon-data.ts`;
  a test fails when they drift.
- Components read only semantic `--w-color-*` tokens, never `--w-palette-*` or hex values.
- Breakpoints are literal in `src/styles/theme.css`; change them together with `tokens.json`.
- Icons keep their exact Phosphor name, `logo-<brand>` for third-party marks
  ([icons](/docs/icons.md)). New icons go to `src/assets/icons/` as 24px SVGs with
  `currentColor` fills.
- Buttons: every tier carries an icon before the label, except `tertiary`, which
  never has one. Side by side they sit by variant from right to left (primary on the right,
  then secondary, ghost, tertiary); in forms they always sit on the right in that order;
  stacked, the primary goes on top. Labels start with
  their verb (infinitive in Spanish, imperative in English). State labels name the state on display. Rules in [components](/docs/components.md).
- Disabled controls and options require a meaningful `disabledReason`, shown in a tooltip.
- Selects, checkboxes, radios and menus are always styled by w-ui, fade and slide
  when they open and close; selected or important elements use the action blue.
- Brand files stay out of the JS bundle and ship as files under `dist/brands/`.
- One component per folder, with its own stories file titled `<Layer>/<Component>`;
  never a folder or story file per category (marketing, publishing).
- Atomic layers: `atoms` -> `molecules` -> `organisms` -> `templates`; no business
  logic, routers, i18n or browser globals during render.
- React Server Components: a component module that calls a React hook or creates its own
  event handler starts with `'use client'`, and no other module does
  (`tests/client-directives.test.ts`); the build keeps it in `dist/`.
- Stories render every atom on a light and a dark surface (`data-surface`).
- Merging into `main` releases from the commit messages: each commit names its
  change precisely, with `!` when it breaks the API.

## Testing

- `tests/`: Vitest with jsdom, unit and SSR tests, generated-file sync and WCAG
  contrast checks; the coverage gate is in `vite.config.ts`.
- `e2e/`: Playwright with axe against the static Storybook, light and dark themes.
  It needs `pnpm run build-storybook` first; Chromium is in the `dev` image.
- One file: `docker compose run --rm ui pnpm exec vitest run tests/<file>`.
- Nothing needs a database or another service.

## Constraints

- Language of end-user-facing text: none of its own; stories use English and Spanish.
- Never create product-specific components with custom styles; a missing pattern
  becomes a reusable w-ui component.
- Never install on the workstation; everything runs in the `dev` image.

## Related repositories

| Repository              | What crosses between them                               |
| ----------------------- | ------------------------------------------------------- |
| `luminaw-os-front`      | Consumes the package: components, tokens and styles     |
| `luminaw-os-back`       | Django templates mirror the atoms with `styles.css`     |
| `luminaw-page`          | Consumes the package                                    |
| `blog-w`                | Consumes the package                                    |
| `wavival.dev`           | Consumes the package with the `wavival` brand           |
| `engineering-standards` | Standards, shared workflows and the agent standard copy |
