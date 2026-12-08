# Lúmina W OS Frontend

Lúmina W OS Frontend: offline-first React app for operating Lúmina W.

Private React SPA for **Lúmina W OS**, consuming the Django REST Framework API (`/api/v1/`) from `lumina-w/luminaw-os-back`.

## Contents

<!-- toc -->
- [Stack](#stack)
- [Local development](#local-development)
- [CI](#ci)
- [Architecture](#architecture)
- [Deployment](#deployment)
- [Scripts](#scripts)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)
<!-- tocstop -->

## Stack

- React 19, TypeScript, and Vite 7. Tailwind CSS v4 compiles layout utilities and the WUI theme.
- Design system: `@lumina-w/w-ui` is the sole source of truth for components, styles, tokens, variables, icons, fonts, and brand assets. Use its published exports without local substitutes, visual overrides, or hardcoded design values.
- Routing: `react-router-dom` v7
- Testing: Vitest + Testing Library

## Local development

Prerequisites: Docker and git. Node (version in `.nvmrc`) and the dependencies from `pnpm-lock.yaml` live in the image (container dependencies standard). The build reads `@lumina-w/w-ui` from GitHub Packages, so export a token with `read:packages` as `NPM_TOKEN`; it is passed as a build secret and never lands in a layer.

Start `luminaw-os-back` first (`docker compose --env-file .env.local up --build` there): it creates the `os-net` network that this project (Compose project `os-app`) joins, and the Vite proxy sends `/api` to its `api` service (`http://api:8001`), keeping the browser's Host. Then:

```bash
cp .env.example .env.local                        # .env.dev for the dev branch; same variables
export NPM_TOKEN=<read:packages token>            # build secret, never in an env file
docker compose --env-file .env.local up --build   # Vite dev server (dev stage) on 127.0.0.1:5173
```

Environment standard (engineering-standards): `APP_ENV` (`local`, `dev`, `stg` or `prod`) says where the app runs and the dev server refuses to start without a known value; every `.env.<env>` holds exactly the variables of `.env.example`, the only env file in git. The registry (`rules/environments.json`, product `os`) gives the app `app.os.localhost:5173`, the only Host the dev server answers. The container runs with `TZ=America/Bogota`; `node_modules` is an anonymous volume, so after a manifest change run `up --build --renew-anon-volumes`. The front never starts a database.

The editor attaches to the same `web` service through `.devcontainer/devcontainer.json`. A change to `package.json` or `pnpm-lock.yaml` needs `docker compose --env-file .env.local up --build --renew-anon-volumes`. The dev container's `postCreateCommand` installs the git and Claude Code hooks of engineering-standards (`.devcontainer/install-standards.sh`: it fetches the pinned release into the gitignored `.lumina/` and runs its `setup.sh --claude`). Without the dev container, run `docker compose --env-file .env.local run --rm web bash .devcontainer/install-standards.sh` once per clone.

Open `http://app.os.localhost:5173` and sign in with the owner that `python manage.py seed` creates in luminaw-os-back.

Vite proxies `/api/*` to `VITE_API_TARGET` so session cookies and CSRF stay same-origin in local development.

## CI

The frontend workflow installs WUI with the repository's `GITHUB_TOKEN`. In the
`@lumina-w/w-ui` package settings, grant `lumina-w/luminaw-os-front` **Read**
access under **Manage Actions access**.

## Architecture

The app reads and writes only through `/api/v1/` of `luminaw-os-back`, on the
same origin in production. It works offline: reads are kept on the device and
writes queue until the connection returns. Components, data flow and storage
are in [docs/architecture.md](/docs/architecture.md).

## Deployment

Production only (`os.luminaw.co`; Lúmina OS has no staging). `Dockerfile` (stages `deps`, `dev`, `build`, `runtime`, `NODE_VERSION` from `.nvmrc`) builds the SPA and serves `dist/` from an unprivileged nginx on 8080 with a `HEALTHCHECK` on `/healthz` (`deploy/nginx.conf`: client-side routes fall back to `index.html`, fingerprinted `assets/` are cached for a year). CD (`.github/workflows/cd.yml`), on push to `main`, builds the image with a GitHub Packages read token as a build secret (for `@lumina-w/w-ui`), scans it with Trivy (fixable CRITICAL and HIGH fail it), pushes it to `ghcr.io/lumina-w/luminaw-os-front` and deploys it by digest from the `lumina-os-vps` runner through the entry point of `lumina-w/luminaw-os-back` (`deploy/front`, `deploy/scripts/deploy-front.sh`; `docs/operations.md` there). The shared edge sends `/api/`, `/admin/` and `/static/` to Django and everything else to this image.

## Scripts

Run every command in the dev image, `docker compose --env-file .env.local run --rm web <command>`:

- `pnpm dev`: `http://app.os.localhost:5173` (what the `web` service runs)
- `pnpm build`: typecheck and production bundle to `dist/`
- `pnpm typecheck`: TypeScript check
- `pnpm lint`: ESLint (`--max-warnings=0`)
- `pnpm format:check`: Prettier check
- `pnpm test`: Vitest unit tests

## Contributing

See [CONTRIBUTING.md](/CONTRIBUTING.md).

## Security

Report vulnerabilities privately as [SECURITY.md](/SECURITY.md) explains.

## License

Proprietary, all rights reserved: see [LICENSE](/LICENSE).
