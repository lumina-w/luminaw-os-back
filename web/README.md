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

Start `luminaw-os-back` on `http://luminaw-os-back.localhost:8001`, then run:

```bash
pnpm install
bash node_modules/@lumina-w/dev-standards/setup.sh --claude  # git hooks and Claude Code hooks, once per clone
cp .env.local.example .env.local
pnpm dev
```

Open `http://luminaw-os-front.localhost:5173`. The ignored `.env.local` points the Vite proxy to the local OS API.

Vite proxies `/api/*` to `VITE_API_TARGET` so session cookies and CSRF stay same-origin in local development.

## CI

The frontend workflow installs WUI with the repository's `GITHUB_TOKEN`. In the
`@lumina-w/w-ui` package settings, grant `lumina-w/luminaw-os-front` **Read**
access under **Manage Actions access**.

## Deployment

Production only (`os.luminaw.co`; Lúmina OS has no staging). `Dockerfile` builds the SPA and serves `dist/` from an unprivileged nginx on 8080 (`deploy/nginx.conf`: client-side routes fall back to `index.html`, fingerprinted `assets/` are cached for a year). CD (`.github/workflows/cd.yml`), on push to `main`, builds the image with a GitHub Packages read token as a build secret (for `@lumina-w/w-ui`), scans it with Trivy, pushes it to `ghcr.io/lumina-w/luminaw-os-front` and deploys it by digest from the `lumina-os-vps` runner through the entry point of `lumina-w/luminaw-os-back` (`deploy/front`, `deploy/scripts/deploy-front.sh`; `docs/operations.md` there). The shared edge sends `/api/`, `/admin/` and `/static/` to Django and everything else to this image.

## Scripts

- `pnpm dev`: `http://luminaw-os-front.localhost:5173`
- `pnpm build`: typecheck and production bundle to `dist/`
- `pnpm typecheck`: TypeScript check
- `pnpm lint`: ESLint (`--max-warnings=0`)
- `pnpm format:check`: Prettier check
- `pnpm test`: Vitest unit tests
