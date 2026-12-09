# Architecture: w-ui

`@lumina-w/w-ui` is a build-time library: it has no server and no runtime state of its own.
It turns one token source and a set of React components into an npm package that every
Lúmina W surface installs. Its constraints are a stable public API (semantic versioning from
the commit messages), WCAG 2.2 AA in light and dark themes, and server-side rendering without
browser globals.

## Contents

<!-- toc -->

- [Components](#components)
- [Data flow](#data-flow)
- [External services](#external-services)
- [Data and storage](#data-and-storage)
- [Security](#security)
- [Decisions](#decisions)

<!-- tocstop -->

## Components

| Component     | Folder                            | Responsibility                                                                                              |
| ------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Tokens        | `src/tokens/`                     | `tokens.json`, the single source of colours, type, spacing and motion                                       |
| Styles        | `src/styles/`                     | Generated `tokens.css` and `typography.css`; `theme.css` (Tailwind v4 theme), `components.css`, `fonts.css` |
| Icons         | `src/icons/`, `src/assets/icons/` | Icon component and the data generated from the SVG files                                                    |
| Components    | `src/components/`                 | Atoms, molecules and organisms with their stories                                                           |
| Brand files   | `src/assets/brands/`              | Logos, favicons and PWA icons, shipped as files                                                             |
| Build scripts | `scripts/`                        | Token, icon and style generation and the copy into `dist/`                                                  |
| Catalog       | `.storybook/`                     | Storybook, built per release and attached to it                                                             |

## Data flow

```mermaid
flowchart LR
  tokens[tokens.json] --> gen[generate-tokens / generate-icons]
  gen --> css[tokens.css, typography.css, icon-data.ts]
  css --> vite[Vite library build]
  src[components] --> vite
  vite --> dist[dist/: JS, styles.css, d.ts, fonts, icons, brands]
  dist --> npm[npm registry]
  src --> sb[Storybook build] --> release[GitHub release asset]
```

1. `pnpm run build` regenerates tokens and icons, builds one ES module per source file,
   restores the `'use client'` directive of each client module in its built file
   (`scripts/client-directives.mjs`, since the bundler drops module directives), emits the
   declarations with `tsc` and rewrites their `@/` paths with `tsc-alias`.
2. `scripts/copy-styles.mjs` copies the stylesheets, `tokens.json`, fonts, icons and
   brand files into `dist/`.
3. A merge into `main` runs `release.yml`, a caller of `shared-release-design-system.yml`
   of engineering-standards: it builds the `build` stage of the Dockerfile and runs
   semantic-release inside the `dev` stage (nothing is installed on the runner), which
   computes the version, tags it, publishes to the npm registry through trusted publishing
   and attaches the Storybook build.

## External services

| Service         | Used for                              | Configured by                                             |
| --------------- | ------------------------------------- | --------------------------------------------------------- |
| npm registry    | Publishing the package                | npm trusted publisher for `release.yml` (no stored token) |
| GitHub releases | Release notes and the Storybook build | `GITHUB_TOKEN` of `release.yml`                           |

## Data and storage

None: the package holds no data. Generated files live in the repository and are checked
against their sources by the tests.

## Security

The package ships no secrets and reads no environment variables. Releases are published only
from `release.yml` on `main` through npm trusted publishing (OIDC). Dependencies are audited on
every pull request and weekly.

## Decisions

Decision records go in `docs/adr/` once a decision is made.
