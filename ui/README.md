# w-ui

`@lumina-w/w-ui`: the shared design system of wavival.dev, Lúmina W, Blog W and Lúmina W OS.
It owns design tokens, base styles, fonts, icons, brand files and reusable React components.
It follows the [React Design System Standard](https://github.com/lumina-w/engineering-standards/blob/main/docs/engineering-standard/react-design-system-standard.md).

Token reference and the decisions behind each value: [docs/tokens.md](docs/tokens.md).

## Install

The package is public on the npm registry; it installs without a token.

```sh
pnpm add @lumina-w/w-ui
```

## Use

| Export                                 | For                                                                                                                                                                                                            |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@lumina-w/w-ui/tokens.css`            | Any stack (Astro, Next.js, Django). CSS custom properties `--w-*`                                                                                                                                              |
| `@lumina-w/w-ui/theme.css`             | Tailwind v4 consumers, after `tokens.css`. Utilities such as `bg-canvas`, `text-fg`, `text-heading-xl`                                                                                                         |
| `@lumina-w/w-ui/styles.css`            | Precompiled component styles when the consumer does not run Tailwind v4 over the library                                                                                                                       |
| `@lumina-w/w-ui/fonts.css`             | Self-hosted Raleway and Poppins (`fonts/*`)                                                                                                                                                                    |
| `@lumina-w/w-ui/tokens.json`           | Raw token source for scripts                                                                                                                                                                                   |
| `@lumina-w/w-ui/icons/<name>.svg`      | 62 `currentColor` icons as files (catalog and product mapping in [docs/icons.md](docs/icons.md))                                                                                                               |
| `@lumina-w/w-ui/brands/<brand>/<file>` | Logo, favicon and PWA icons for `wavival` and `lumina-w`                                                                                                                                                       |
| `@lumina-w/w-ui`                       | React 19 atoms and molecules (see [docs/components.md](docs/components.md)), page loader helpers (`internalNavigation`, `pageLoaderTiming`), `useToasts` and typed lists (`iconNames`, `brands`, `brandFiles`) |

```css
@import 'tailwindcss';
@import '@lumina-w/w-ui/fonts.css';
@import '@lumina-w/w-ui/tokens.css' layer(base);
@import '@lumina-w/w-ui/theme.css';
@source '../node_modules/@lumina-w/w-ui/dist'; /* allow-parent-path: path in the consumer project, relative to its CSS file */
```

Theme is set on `<html>` (or any subtree): no attribute is light; `.dark` or
`data-theme="dark"` is dark; `data-theme="system"` follows `prefers-color-scheme`. All products
share one palette. Brands only differ in their files: wavival.dev uses `wavival`; the Lúmina W
page, Blog W and Lúmina W OS use `lumina-w`.

Brand files are not bundled into JavaScript. Import them through your bundler
(`import logo from '@lumina-w/w-ui/brands/lumina-w/logo.webp'`) or copy them to `public/` or
Django `static/`.

## Develop

Node 24 and pnpm 11.10.0 (`corepack enable`).

```sh
pnpm install
pnpm run tokens:build     # regenerate tokens.css and icon data after editing sources
pnpm run storybook        # http://localhost:6006, light/dark in the toolbar
pnpm run format:check && pnpm run lint && pnpm run typecheck
pnpm run test:coverage    # unit, SSR, generated-file sync and WCAG contrast checks
pnpm run build && pnpm run build-storybook && pnpm run test:a11y
pnpm pack --dry-run
```

Edit `src/tokens/tokens.json`, never `src/styles/tokens.css` or `src/icons/icon-data.ts`; a test
fails when the generated files drift from their sources. New icons go to `src/assets/icons/` as
24px SVGs with `currentColor` fills.

## Release

The first public release of `@lumina-w/w-ui` will be created after a change is merged to `main`.
GitHub Actions runs `semantic-release`, which derives the version and release notes from
Conventional Commits since the previous release, creates a `vX.Y.Z` tag and publishes the package
to the public npm registry through npm trusted publishing (OIDC), so no npm token is stored. The release workflow runs only in the canonical `lumina-w/w-ui` repo.

## Licenses

Raleway and Poppins are under the SIL Open Font License 1.1. Icons come from Phosphor
(MIT, Copyright (c) 2023 Phosphor Icons). Brand marks belong to their owners
and are not licensed for reuse.
