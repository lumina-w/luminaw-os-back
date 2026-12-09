# Lúmina W UI

Lúmina W UI: shared React design system with tokens, brand assets and components.

[![CI](https://github.com/lumina-w/w-ui/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/lumina-w/w-ui/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@lumina-w/w-ui)](https://www.npmjs.com/package/@lumina-w/w-ui)
[![Release](https://img.shields.io/github/v/release/lumina-w/w-ui)](https://github.com/lumina-w/w-ui/releases)
[![License](https://img.shields.io/badge/license-Proprietary-blue)](https://github.com/lumina-w/w-ui/blob/main/LICENSE)

## Contents

<!-- toc -->

- [Overview](#overview)
- [Stack](#stack)
- [Getting started](#getting-started)
- [Architecture](#architecture)
- [Usage](#usage)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)

<!-- tocstop -->

## Overview

`@lumina-w/w-ui` owns the design tokens, base styles, fonts, icons, brand files and reusable
React components of every Lúmina W-branded surface. It follows the
[React Design System Standard](https://github.com/lumina-w/engineering-standards/blob/main/docs/engineering-standard/react-design-system-standard.md).

| Repository                                              | Relationship                                        |
| ------------------------------------------------------- | --------------------------------------------------- |
| `luminaw-os-front`                                      | Consumes the components, tokens and styles          |
| `luminaw-os-back`                                       | Django templates mirror the atoms with `styles.css` |
| `luminaw-page`                                          | Consumes the package with the `lumina-w` brand      |
| `blog-w`                                                | Consumes the package with the `lumina-w` brand      |
| [`wavival.dev`](https://github.com/wavival/wavival.dev) | Consumes the package with the `wavival` brand       |

## Stack

| Layer      | Technology                  | Version       |
| ---------- | --------------------------- | ------------- |
| Language   | TypeScript                  | 6.0           |
| Components | React (peer dependency)     | 19            |
| Styles     | Tailwind CSS                | 4.3           |
| Build      | Vite (library mode)         | 8.3           |
| Catalog    | Storybook                   | 10.6          |
| Tests      | Vitest, Playwright with axe | 5.1, 1.65     |
| Runtime    | Node                        | 24 (`.nvmrc`) |

## Getting started

Prerequisites: Docker and an editor with Dev Containers support.

1. Clone the repository and open it in its devcontainer (or run `docker compose up --build`
   with `NODE_VERSION=$(cat .nvmrc)`).
2. Storybook opens at `http://ui.luminaw.localhost:6006`, with light and dark in the toolbar.

Every command (install, tests, lint, build, run) is in
[`AGENTS.md`, Commands](https://github.com/lumina-w/w-ui/blob/main/AGENTS.md#commands).

## Architecture

Components are layered atoms, molecules, organisms and templates that read only semantic tokens generated
from `src/tokens/tokens.json`. Vite builds them in library mode with one module per file, `tsc`
emits the declarations and the build scripts copy the stylesheets, fonts, icons and brand files
into `dist/`. Details in [docs/architecture.md](https://github.com/lumina-w/w-ui/blob/main/docs/architecture.md).

## Usage

```sh
npm install @lumina-w/w-ui
# or
pnpm add @lumina-w/w-ui
```

The package is public on the [npm registry](https://www.npmjs.com/package/@lumina-w/w-ui); it
installs without a token. It ships ES modules with TypeScript declarations and expects:

- React and React DOM 19 as peer dependencies (only for the components; the CSS, fonts, icons
  and brand files work in any stack).
- Tailwind CSS 4 if you want the `theme.css` utilities; otherwise import `styles.css`.

| Export                                 | For                                                                                                                                                                                                                                                       |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@lumina-w/w-ui/tokens.css`            | Any stack (Astro, Next.js, Django). CSS custom properties `--w-*`                                                                                                                                                                                         |
| `@lumina-w/w-ui/theme.css`             | Tailwind v4 consumers, after `tokens.css`. Utilities such as `bg-canvas`, `text-fg`, `text-heading-xl`                                                                                                                                                    |
| `@lumina-w/w-ui/styles.css`            | Precompiled component styles when the consumer does not run Tailwind v4 over the library                                                                                                                                                                  |
| `@lumina-w/w-ui/fonts.css`             | Self-hosted Raleway and Poppins (`fonts/*`)                                                                                                                                                                                                               |
| `@lumina-w/w-ui/tokens.json`           | Raw token source for scripts                                                                                                                                                                                                                              |
| `@lumina-w/w-ui/icons/<name>.svg`      | 62 `currentColor` icons as files (catalog and product mapping in [docs/icons.md](https://github.com/lumina-w/w-ui/blob/main/docs/icons.md))                                                                                                               |
| `@lumina-w/w-ui/brands/<brand>/<file>` | Logo, favicon and PWA icons for `wavival` and `lumina-w`                                                                                                                                                                                                  |
| `@lumina-w/w-ui`                       | React 19 atoms and molecules (see [docs/components.md](https://github.com/lumina-w/w-ui/blob/main/docs/components.md)), page loader helpers (`internalNavigation`, `pageLoaderTiming`), `useToasts` and typed lists (`iconNames`, `brands`, `brandFiles`) |

```css
@import 'tailwindcss';
@import '@lumina-w/w-ui/fonts.css';
@import '@lumina-w/w-ui/tokens.css' layer(base);
@import '@lumina-w/w-ui/theme.css';
@source '../node_modules/@lumina-w/w-ui/dist'; /* allow-parent-path: path in the consumer project, relative to its CSS file */
```

```tsx
import { Button } from '@lumina-w/w-ui';

export function Save() {
  return <Button icon="check">Save changes</Button>;
}
```

React Server Components (Next.js App Router): every stateful or interactive component
(hooks, its own event handlers) is a Client Component and its module starts with
`'use client'`, so it can be imported straight from a Server Component; the presentational
ones (`Card`, `Badge`, `Stat` and similar) stay server-renderable. Functions such as
`onClick` can only be passed from a Client Component.

Theme is set on `<html>` (or any subtree): no attribute is light; `.dark` or
`data-theme="dark"` is dark; `data-theme="system"` follows `prefers-color-scheme`. All products
share one palette. Brands only differ in their files: wavival.dev uses `wavival`; the Lúmina W
page, Blog W and Lúmina W OS use `lumina-w`.

Brand files are not bundled into JavaScript. Import them through your bundler
(`import logo from '@lumina-w/w-ui/brands/lumina-w/logo.webp'`) or copy them to `public/` or
Django `static/`.

## Documentation

- [docs/architecture.md](https://github.com/lumina-w/w-ui/blob/main/docs/architecture.md): components, build and release flow.
- [docs/tokens.md](https://github.com/lumina-w/w-ui/blob/main/docs/tokens.md): token catalog and the decisions behind each value.
- [docs/components.md](https://github.com/lumina-w/w-ui/blob/main/docs/components.md): when to use each component.
- [docs/icons.md](https://github.com/lumina-w/w-ui/blob/main/docs/icons.md): icon catalog and product mapping.
- [docs/roadmap.md](https://github.com/lumina-w/w-ui/blob/main/docs/roadmap.md): everything still pending.
- Releases and their Storybook builds: [GitHub releases](https://github.com/lumina-w/w-ui/releases).

## Contributing

See [CONTRIBUTING.md](https://github.com/lumina-w/w-ui/blob/main/CONTRIBUTING.md).

## Security

Report vulnerabilities privately as [SECURITY.md](https://github.com/lumina-w/w-ui/blob/main/SECURITY.md) explains, never in a public issue.

## License

The code is under the [Apache License 2.0](https://github.com/lumina-w/w-ui/blob/main/LICENSE):
you can use it in any project, commercial or not.

The Lúmina W and wavival brand assets (names, logos and icons in `brands/`) are not part of that
license: all rights reserved. Using the library does not let a product carry those marks. See
[NOTICE](https://github.com/lumina-w/w-ui/blob/main/NOTICE).

Raleway and Poppins are under the SIL Open Font License 1.1. Icons come from Phosphor (MIT,
Copyright (c) 2023 Phosphor Icons).
