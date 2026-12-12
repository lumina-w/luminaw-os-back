# Lúmina W OS Backend

Lúmina W OS Backend: Django API that runs Lúmina W's clients, sales, services and AI agents.

Private Django panel for managing Lúmina W products, services, clients, sales, tools, and internal processes. It uses PostgreSQL, Django templates, and Tailwind CSS.

This repository is the Lúmina W monorepo (monorepo standard of engineering-standards): one pnpm and Turborepo workspace at the root (Node from `.nvmrc`, pnpm from `packageManager`), with one folder per component:

| Folder | Component | Runs on |
| --- | --- | --- |
| `api/` | Django API and panel (this README's subject), internal docs in `api/docs/` | VPS, image `ghcr.io/lumina-w/luminaw-api` |
| `web/` | Lúmina OS front (Vite, React), formerly `luminaw-os-front` | VPS, image `ghcr.io/lumina-w/luminaw-web` |
| `ui/` | `@luminaw/ui` design system and Storybook, formerly `w-ui` | workspace package; tarball per `ui-vX.Y.Z` release |
| `page/` | luminaw.co landing (Astro), formerly `luminaw-page` | Vercel |
| `docs/` | public documentation site, formerly `luminaw-docs` | Vercel |
| `blog/` | Blog W (Next.js, Prisma), formerly `blog-w` | Vercel |
| `deploy/` | VPS Compose projects, shared edge and runbooks (`deploy/docs/`) | VPS |

`pnpm run help` lists the root commands; `pnpm exec turbo run lint typecheck test build --filter=<package>` checks one JS package. `ci.yml` runs only the jobs whose folders changed and ends in `gate`, the one required check. `api/docs/monorepo-inventory.md` records the imports and the owner's cutover actions.

## Local setup

Prerequisites: Docker and git. Nothing else is installed on the workstation (container dependencies standard): Python comes from `.python-version`, Node from `.nvmrc`, the Python dependencies from `uv.lock` and the Tailwind build from `pnpm-lock.yaml`, all inside the image.

```bash
cp .env.example .env.local                             # .env.dev for the dev branch; same variables
docker compose --env-file .env.local up --build        # migrate (plus seed), api, worker, PostgreSQL 18 and Mailpit
```

The environment standard of engineering-standards drives this: `APP_ENV` (`local`, `dev`, `stg` or `prod`) says where the app runs and Django `DEBUG` follows from it (on in `local` and `dev` only); a missing or unknown value stops the app. Every `.env.<env>` holds exactly the variables of `.env.example`, the only env file in git. The Compose project is `os-api` on the `os-net` network, which `web/` joins. Ports and hostnames come from the registry (`rules/environments.json`, product `os`), published on loopback only: the API at `api.os.localhost:8001`, PostgreSQL at `db.os.localhost:55410`, the Mailpit inbox at `mail.os.localhost:55412` (SMTP `mailpit:1025` inside the network). `local` and `dev` keep separate database volumes (`os-api-local-db-data`, `os-api-dev-db-data`); `docker compose --env-file .env.local down -v` drops one and `seed` refills it. Local data is always fictitious. `seed`, which the `migrate` service runs on every `up`, keeps the owner account of `SEED_OWNER_EMAIL` (`wavival.dev@luminaw.co`) with `SEED_OWNER_PASSWORD` (set it in your own env files, never in git) plus the catalogue, the office agents and fictitious data for every module (`os_ui/seed_data/`); with `SEED_OWNER_TOTP_KEY` empty the owner enrolls an authenticator from the QR the app shows at the first sign-in, so the account survives `down -v`; it refuses to run in `stg` or `prod`. After `seed` the `migrate` service runs `connect_local_producers`: a product stack that joined `os-net` as `<slug>-api` (mikairo-back's `docker-compose.os.yml`) replaces that source's seeded replica, and the next sync pulls it for real; sources without a local stack keep the replica. Pulling needs the local signing key in `.env.integration.json` (`integrations` with `signing_key`, `key_id`; outside git) and its public entry, `python manage.py integrations_signing_key`, in the product's `INTERNAL_COMMERCIAL_PUBLIC_KEYS` (`api/docs/integrations.md`, "Local product stacks"). Every container runs with `TZ=America/Bogota` and logs one JSON object per line with the environment, `APP_VERSION` and the request id (`X-Request-ID`).

The editor attaches to the same `api` service through `.devcontainer/devcontainer.json`. A change to `pyproject.toml`, `uv.lock` or `pnpm-lock.yaml` needs `docker compose up --build`. The dev container's `postCreateCommand` installs the git and Claude Code hooks of engineering-standards (`.devcontainer/install-standards.sh`: it fetches the pinned release into the gitignored `.lumina/` and runs its `setup.sh --claude`). Without the dev container, run `docker compose run --rm api bash .devcontainer/install-standards.sh` once per clone.

Settings fail closed. In `stg` and `prod` the app refuses to start without `DJANGO_SECRET_KEY` and `DATABASE_URL`. `local` and `dev` allow a development secret key, and without `DATABASE_URL` (the test runner outside Compose) Django uses SQLite. `DATABASE_URL` query parameters such as `?sslmode=require` are passed to PostgreSQL. Passwords need at least 12 characters and must not be common or numeric only.

## Deployment

Lúmina OS runs on the shared Hostinger VPS, one Docker Compose project per environment (`luminaw-os-production` from `main`, `luminaw-os-staging` from `stg`): PostgreSQL 18, `web` (Gunicorn; the entrypoint applies migrations; the API and admin) and, in production only, `sync` (job queue worker: product pulls every 5 minutes over a private network per product, and the scheduled and event-triggered automations). CD (`.github/workflows/cd.yml`) builds and scans the image, pushes it to GHCR and deploys it by digest. The UI is `web/`, deployed by the same CD (main only) into the Compose project of `deploy/front`; the edge sends `/api/`, `/admin/` and `/static/` to Django and every other path to it. This repo also versions the VPS shared edge (`deploy/edge`, installed by root into `/opt/shared-edge`): the only nginx on ports 80 and 443, terminating TLS for Lúmina OS, TerraCore, OKroot and Mikairo. Setup, variables, cutover and recovery: `deploy/docs/operations.md`. Template of the per-environment variables: `deploy/env.example`.

Variables (in `deploy/.env.<env>` on the VPS, never committed):

- `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`: the environment's database; Compose builds `DATABASE_URL` from them.
- `DJANGO_SECRET_KEY`: a long random secret.
- `APP_ENV` and `APP_VERSION` are not in the file: `deploy-app.sh` exports `APP_ENV` (`stg` or `prod`) and Compose sets `APP_VERSION` to the image digest.
- `DJANGO_ALLOWED_HOSTS`: `os.luminaw.co` (or `os-stg.luminaw.co`).
- `DJANGO_CSRF_TRUSTED_ORIGINS=https://os.luminaw.co`
- `DJANGO_TRUST_X_FORWARDED_PROTO=true`
- `DJANGO_SECURE_SSL_REDIRECT=true`
- `DJANGO_SECURE_HSTS_SECONDS=31536000` after HTTPS is verified.
- `WEB_CONCURRENCY=2`
- Product integrations: `INTEGRATIONS_ENVIRONMENT` (`dev`, `stg` or `prod`; default `dev`), `INTEGRATIONS_SIGNING_KEY` (Ed25519 private key, PEM), `INTEGRATIONS_SIGNING_KEY_ID`, `INTEGRATIONS_ALLOWED_HOSTS` (hosts a producer base URL may use; empty allows none), `INTEGRATIONS_ALERT_EMAILS`; production only, see `deploy/docs/operations.md`.
- Public catalog API: `PUBLIC_CATALOG_TOKEN` (optional bearer token for `/api/public/v1/`; empty serves published catalog records read-only).
- Agents and integrations hub: `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_APP_INSTALLATION_ID`, `GITHUB_WEBHOOK_SECRET` (GitHub App for repositories, PRs, security alerts and agent dispatch), `ANTHROPIC_API_KEY` (orchestrator and Claude agents), `OS_BRIEFING_EMAILS` (daily briefing recipients). Client project repositories: `GITHUB_PROJECT_TEMPLATES` (dev-standards template repositories, owner/name, comma separated) and `GITHUB_PROJECT_OWNER`. Finance: `TRM_SOURCE_URL` (official TRM on datos.gov.co; empty disables the daily fetch). Platform status: `VERCEL_TOKEN`, `VERCEL_TEAM_ID`, `CLOUDFLARE_API_TOKEN`, `HOSTINGER_API_TOKEN`. Each is optional: without it the feature reports itself as not configured.
- Sales WhatsApp through Bird (optional): `BIRD_API_KEY`, `BIRD_API_URL`, `BIRD_WEBHOOK_SECRET`, `WHATSAPP_FROM_NUMBER`. Bird sends `whatsapp.*` events to `/api/public/v1/whatsapp/webhook/`; without the key, the number and the secret the webhook refuses every call and nothing is sent.
- Web Push to the installed front (optional): `WEBPUSH_ENABLED`, `WEBPUSH_VAPID_PUBLIC_KEY`, `WEBPUSH_VAPID_PRIVATE_KEY`, `WEBPUSH_VAPID_SUBJECT`, `WEBPUSH_ALLOWED_HOSTS`. `python manage.py generate_vapid_keys` prints a key pair; until it is enabled with both keys, notifications stay in-app (`deploy/docs/operations.md`, "Web Push").
- Public catalog API: `PUBLIC_CATALOG_TOKEN` (optional bearer token for the read-only catalog endpoints). The separate lead submission endpoint is disabled until its origin and Turnstile settings are configured; see [operations](deploy/docs/operations.md#lead-intake-configuration).
- Sales emails to inbound leads (optional): `SALES_FROM_EMAIL` (sender, `Name <ventas@luminaw.co>`; empty keeps every email a draft for the owner), `SALES_REPLY_TO`, `SALES_SIGNATURE` (name and role that close each email, one per line) and `OS_PUBLIC_URL` (public base URL of this API, for the unsubscribe link).
- Email (alerts): `EMAIL_HOST` (Brevo SMTP relay in production; empty prints to the console), `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL`.
- Backups (`deploy/.env.<env>` only): `BACKUP_GPG_RECIPIENT_FILE`, `BACKUP_RCLONE_REMOTE`, `BACKUP_RCLONE_CONFIG`.
- Optional: `DJANGO_SESSION_COOKIE_AGE` (seconds, default 28800), `DJANGO_LOG_LEVEL` (default `INFO`), `DJANGO_CONN_MAX_AGE` (seconds, default 60), `DJANGO_LOGIN_FAILURE_LIMIT` (default 5), `DJANGO_LOGIN_COOLOFF_MINUTES` (default 15).

Every account signs in with a password and a TOTP code from an authenticator app; the first sign-in enrols the app. Access is by business role (`os-owner`, `os-development`, `os-commercial`, `os-read-only` groups plus assigned products and sections, described in `api/docs/architecture.md`); an account without a group sees nothing. Recovery steps (lost phone, locked username) are in `deploy/docs/operations.md`.

The container runs as the unprivileged `app` user (uid 10001). Every response carries a Content Security Policy that allows only the panel's own origin plus the logo from `https://www.luminaw.co`; adding a script, style or image from elsewhere needs a change to `CONTENT_SECURITY_POLICY` in `config/settings.py`.

After the first healthy deployment, create the administrator on the VPS: `docker exec -it luminaw-os-production-web-1 python manage.py createsuperuser`.

Open `http://luminaw-os-back.localhost:8001/login/`, sign in with the administrator account, then open:

- Home: `/`
- TerraCore detail: `/terracore/`
- Opportunity form: `/opportunities/new/`
- Component catalog: `/catalog/`
- Integrations status (admin role): `/integrations/`

Rebuild the CSS with the `assets` stage command under Verification after editing templates.

## Application structure

```text
config/                         Django configuration and protected routes
os_ui/
  models.py                     Persistent product, service, and sales data model
  forms.py                      Server-side validation and transactional win flow
  management/commands/          Idempotent published portfolio data
  templates/atoms/              Atomic controls and text
  templates/molecules/          Compact component compositions
  templates/organisms/          Reusable screen sections
  templates/layouts/            Shared authenticated panel shell
  templates/pages/              Module pages and reference screens
  static/os_ui/css/             Tailwind source and generated stylesheet
integrations/                   Product data replica, signed pulls, sync jobs and their status page
public_api/                     Read-only public catalog, lead intake and the WhatsApp webhook (/api/public/v1/)
contract/internal-commercial/   Vendored internal commercial API contract (OpenAPI, checksum)
api/docs/                       Design system, architecture, and internal guides; ipi-program/ holds the product-integration program records; products/ holds internal product documentation
```

Add a component at the lowest valid Atomic Design level, accept explicit include parameters, document it in `api/docs/components.md`, and add it to `/catalog/` if no product screen renders it. Do not introduce raw color values in components; use the semantic tokens documented in `api/docs/design-tokens.md`.

Products and services accept custom-named external links. Use them for public sites, repositories, documentation, deployment URLs, and provider dashboards without placing credentials in the panel.

## Verification

```bash
docker compose --env-file .env.local run --rm --no-deps -e DATABASE_URL= api python manage.py test -v 2
docker compose --env-file .env.local run --rm --no-deps api python manage.py check
docker build --target assets --build-arg PYTHON_VERSION=$PYTHON_VERSION --build-arg NODE_VERSION=$NODE_VERSION -o type=local,dest=/tmp/os-assets . \
  && cp /tmp/os-assets/app/os_ui/static/os_ui/css/app.css os_ui/static/os_ui/css/app.css   # rebuild the committed Tailwind CSS
```

The test flow signs in, creates a TerraCore opportunity, verifies its same-day visibility on Home, marks it won twice, confirms one commercial relationship and product client entry, checks the administration link, reads a guide, and confirms protected read and write routes redirect without a session. The integrations tests pull from a fake producer that verifies each signed assertion and answers in contract shapes: replay, cursor expiry, erasure, reconciliation drift, outage and catch-up, interrupted reconciliation, overlapping runs and data freshness.

## Documentation

- `api/docs/design-tokens.md`: semantic colors, contrast, typography, spacing, and responsive rules.
- `api/docs/components.md`: Atomic Design component contracts and accessibility.
- `api/docs/architecture.md`: application architecture, data model, access control, and workflows.
- `deploy/docs/operations.md`: deployment, PostgreSQL backup, and restore procedures.
- `deploy/docs/runbooks/`: one operational procedure per file, starting with [restoring the database](deploy/docs/runbooks/restore-database.md).
- `api/docs/integrations.md`: product integrations reference (data dictionary, flows, rollback, limitations).
- `api/docs/roadmap.md`: product data synchronization status and what remains.
- `api/docs/products/terracore/`: internal and commercial product documentation for TerraCore (moved from `terracore-docs`), including `roadmap-2026-12-03.md` and the protected `business-model-2026-10-04.md`.
