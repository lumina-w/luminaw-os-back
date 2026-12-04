# Lúmina W OS Frontend

Private React SPA for **Lúmina W OS**, consuming the Django REST Framework API (`/api/v1/`) from `lumina-w/luminaw-os-back`.

## Stack

- React 19, TypeScript, and Vite 7. Tailwind CSS v4 compiles layout utilities and the WUI theme.
- Design system: `@lumina-w/w-ui` is the sole source of truth for components, styles, tokens, variables, icons, fonts, and brand assets. Use its published exports without local substitutes, visual overrides, or hardcoded design values.
- Routing: `react-router-dom` v7
- Testing: Vitest + Testing Library

## Local development

Use Node.js 24. Configure `@lumina-w:registry=https://npm.pkg.github.com` in your
user `.npmrc` and authenticate to GitHub Packages with a token that has
`read:packages` access to `@lumina-w/w-ui`.

Start the backend (`luminaw-os-back`) on `http://127.0.0.1:8000` (or set `VITE_API_TARGET=http://127.0.0.1:8090`), then run:

```bash
pnpm install
pnpm dev
```

Vite proxies `/api/*` to `VITE_API_TARGET` so session cookies and CSRF stay same-origin in local development.

## CI

The frontend workflow installs WUI with the repository's `GITHUB_TOKEN`. In the
`@lumina-w/w-ui` package settings, grant `lumina-w/luminaw-os-front` **Read**
access under **Manage Actions access**.

The lockfile applies the [upstream collapsed sidebar fix](https://github.com/lumina-w/w-ui/commit/49c775211ceca912d72f51c9a18f17273c24c528)
to WUI 1.0.0. Remove the pnpm patch when upgrading to a release that includes
the fix.

## Scripts

- `pnpm dev`: start Vite dev server on `http://localhost:5173`
- `pnpm build`: typecheck and production bundle to `dist/`
- `pnpm typecheck`: TypeScript check
- `pnpm lint`: ESLint (`--max-warnings=0`)
- `pnpm format:check`: Prettier check
- `pnpm test`: Vitest unit tests
