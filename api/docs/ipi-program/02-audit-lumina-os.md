# Audit 02: Lumina OS (luminaw-os)

Read-only integration audit of the internal back-office. All references are to `origin/main` (`517f3a6`) unless a branch is named. Repo prefix `os:` = `luminaw-os`. No `.sqlite3` file was opened.

## 1. Summary

- [VERIFIED] Lumina OS is a small, server-rendered Django 5.x monolith with a single app (`os_ui`), 8 models, ~30 function-based views, Django templates and Tailwind CSS. It is a manually maintained "Phase 0" panel: products, services, clients, sales opportunities, tool links and process guides (`os:os_ui/models.py`, `os:api/docs/architecture.md:5`).
- [VERIFIED] There is no external integration of any kind today: no HTTP client library, no API endpoints, no webhooks, no scheduled jobs, no task queue (`os:requirements.txt:1-4`; repo-wide grep of origin/main found no `requests`, `httpx`, `csrf_exempt`, `celery`, `cron`, `webhook`, `hmac`). The architecture doc states this explicitly (`os:api/docs/architecture.md:5`).
- [VERIFIED] There are no models for plans, subscriptions, trials, payments, invoices, revenue, users-of-products, organizations-of-products or activity. The only commercial entities are `Client`, `CommercialRelationship` (client to product or service) and `Opportunity` (a 5-stage sales pipeline). No monetary field exists anywhere.
- [VERIFIED] The dashboard shows real (database-backed) but purely manual data: active products/services with client counts, and today/overdue follow-ups (`os:os_ui/views.py:26-32`). There are no KPIs, charts or time series.
- [VERIFIED] Access control is a single tier: every panel view uses `@login_required`, so any active Django user (staff or not) has full read and write access to every module. No roles, groups, MFA, rate limiting on login, or IP restrictions exist (`os:os_ui/views.py`, `os:config/settings.py`).
- [VERIFIED] Security settings are environment-driven but fail open: `DEBUG` defaults to `true` and `SECRET_KEY` has a hard-coded development fallback (`os:config/settings.py:6-7`). `AUTH_PASSWORD_VALIDATORS` and `LOGGING` are not defined.
- [VERIFIED] Deployment target is Railway via a two-stage Dockerfile (Node builds Tailwind, Python 3.11 runs Gunicorn), migrations run at container start, static files are served by WhiteNoise, PostgreSQL via `DATABASE_URL` with SQLite fallback (`os:Dockerfile`, `os:entrypoint.sh`, `os:config/settings.py:22-32`). No CI workflows and no Railway config file in the repo.
- [VERIFIED] The unmerged branch `feature/portfolio-links-and-sync-roadmap` (`c4847a3`, also pushed to origin) adds `api/docs/roadmap.md`, which already plans the integration: per-product read-only integration API, dedicated service identity with short-lived credentials, signed `client.created/updated/deleted` webhooks with timestamp and event-id verification, idempotent upsert keyed on (product, external client id), processed-event store, scheduled reconciliation, credentials in env vars only. None of it is implemented yet.
- [VERIFIED] `db.sqlite3` exists in the local working tree (about 260 KB) but is NOT tracked by git (`git ls-files` returns nothing) and is covered by `.gitignore:5` and `.dockerignore:6`.

## 2. Repository, refs audited (SHA), branches and their deltas

| Item | Value |
| --- | --- |
| Local path | `/home/wavival/Documents/ChatGPT/Lúmina W OS/luminaw-os` |
| Remote | `lumina-w/luminaw-os` (GitHub) |
| Audited baseline | `origin/main` = `517f3a6` (2026-11-15), a merge commit of `390e959` into `ef97623`; its tree is identical to `390e959` (`git diff 390e959 517f3a6` is empty) |
| Checked-out branch | `work/ui-adjustments` = `c4847a3`, working tree clean |
| Fetch state | Local fetch is stale (no fetch possible in this phase); results reflect the last fetched remote state [PENDING: confirm remote has no newer commits] |

Branches:

| Branch | SHA | Relation to `origin/main` | Delta |
| --- | --- | --- | --- |
| `origin/main` | `517f3a6` | baseline | Phase 0 panel + Railway runtime |
| `main` (local) | `ef97623` | 2 commits behind `origin/main` | Lacks the Railway runtime commit (Dockerfile, entrypoint, env-driven security settings). Stale, not a source of truth |
| `chore/railway-production-runtime` | `390e959` | fully contained in `origin/main`; upstream is gone | Already merged. Candidate for cleanup |
| `feature/portfolio-links-and-sync-roadmap` (local and origin) | `c4847a3` | 1 commit ahead, parent `390e959` | See below |
| `work/ui-adjustments` | `c4847a3` | same commit as the feature branch | No additional changes |

Delta of `c4847a3` vs `origin/main` (28 files, +355/-97), names only plus purpose:

- Model changes: `ProductAsset` renamed to `Product`; `kind` replaced by `product_type` (`web_application`, `mobile_application`, `landing_page`, `api_backend`, `ai_chatbot`); URL fields `domain`, `repository_url`, `administration_url`, `documentation_url` removed and migrated into new model `ExternalLink` (name, url, description, FK to exactly one of product or service). `ToolLink.product_asset` renamed `product`. Files: `os_ui/models.py`, `os_ui/migrations/0002_product_types.py`, `os_ui/migrations/0003_external_links.py` (includes a `RunPython` data migration).
- New routes and views: `profile/`, `products/<pk>/links/new/`, `services/<pk>/links/new/`, `links/<pk>/edit/` (`config/urls.py`, `os_ui/views.py`, `os_ui/forms.py`, `os_ui/templates/pages/profile.html`).
- Data loading: `load_demo_data` removed, `load_portfolio_data` added; it loads 5 products (TerraCore, OKroot, NullBreach, Wavival portfolio, Lumina W) and 8 services. Mikairo is NOT in the list.
- Docs: new `api/docs/roadmap.md` (integration plan, see section 1), updates to `README.md`, `api/docs/architecture.md`, `api/docs/components.md`, `deploy/docs/operations.md`.
- UI: templates and `app.css`/`demo.js` (sidebar collapse, logo loaded from the public company site at runtime per `api/docs/architecture.md` on the branch).
- Tests: `os_ui/tests.py` updated plus one new test for profile and external links.

[INFERRED] Merging this branch is a prerequisite for any integration design because it renames the `Product` model that a sync app would reference. Migration `0003` drops columns after copying them, so it is not trivially reversible.

## 3. Architecture and stack

- [VERIFIED] Python 3.11 (`os:.python-version`, `os:Dockerfile:11`). Django `>=5.1,<6.0`, Gunicorn `>=23,<24`, psycopg 3 binary, WhiteNoise `>=6.8` (`os:requirements.txt:1-4`). No lock file for Python; exact Django patch version in production is [PENDING: check the built image or Railway build log].
- [VERIFIED] Settings: a single flat module `config/settings.py`, no dev/stg/prod split. All environment differences are driven by env vars (`os:config/settings.py:6-9,22-32,45-52`). `DJANGO_SETTINGS_MODULE` is `config.settings` (`os:config/wsgi.py:3`).
- [VERIFIED] DB engine: PostgreSQL when `DATABASE_URL` is set, parsed manually with `urlparse` into ENGINE/NAME/USER/PASSWORD/HOST/PORT; otherwise SQLite at `BASE_DIR/db.sqlite3` (`os:config/settings.py:22-32`). Query parameters (for example `sslmode`) are discarded by this parser and `CONN_MAX_AGE` is not set. [PENDING] Production uses Railway PostgreSQL per docs (`os:README.md:30-32`), not verifiable from the repo.
- [VERIFIED] Timezone `America/Bogota`, `USE_TZ = True`, language `en-us` (`os:config/settings.py:33-36`).
- [VERIFIED] Static/Tailwind pipeline: Tailwind CSS 3.4 CLI as a Node dev dependency (`os:package.json`), source `os_ui/static/os_ui/css/input.css`, output `app.css` (committed and also rebuilt in the Docker `assets` stage, `os:Dockerfile:1-9,20`). `collectstatic` at build time into `staticfiles/`, served by `whitenoise.storage.CompressedStaticFilesStorage` (`os:config/settings.py:37-39`, `os:Dockerfile:21`). Content scan only covers `os_ui/templates/**/*.html` (`os:tailwind.config.js:3`).
- [VERIFIED] Front-end JS is a single vanilla file `os_ui/static/os_ui/js/demo.js` (nav toggle, client-side table filter, demo-form validation). No SPA, no bundler for JS.

## 4. Frontend and backend structure

- [VERIFIED] Apps: Django contrib (admin, auth, contenttypes, sessions, messages, staticfiles) plus `os_ui` (`os:config/settings.py:10-13`).
- [VERIFIED] URL conf: a single flat `config/urls.py` with no namespaces, no versioning, no `api/` prefix (`os:config/urls.py:6-15`). Route groups: `admin/`, `login/`, `logout/`, `/` (dashboard), `catalog/`, `terracore/`, `products/...`, `services/...`, `clients/...`, `opportunities/...` (including `<pk>/win/`), `tools/...`, `processes/...`.
- [VERIFIED] Views: function-based, all in `os:os_ui/views.py`; a generic `save_form` helper handles create/edit (`os:os_ui/views.py:37-45`). `terracore/` is a redirect to the product named "TerraCore" (`os:os_ui/views.py:75-79`).
- [VERIFIED] Forms: `os:os_ui/forms.py` (`StyledModelForm` base, `OpportunityForm` with a composite `interest_id` choice, `WinOpportunityForm.save_for` transactional win flow at lines 115-125, `ProcessGuideForm` that rewrites steps on save).
- [VERIFIED] Templates follow Atomic Design: `atoms/` (button, field, icon-button, link, status-badge, text), `molecules/` (alert, page-header, resource-row, search-filter, summary-card), `organisms/` (follow-up-agenda, opportunity-form, process-guide, record-list, sidebar), `layouts/` (base, panel), `pages/` (13 pages), `registration/login.html`. Component contracts in `os:api/docs/components.md`.
- [VERIFIED] Admin: all 8 models registered with default `ModelAdmin` (`os:os_ui/admin.py:4`).
- [VERIFIED] Management commands: only `load_demo_data` (fictional seed data) on origin/main (`os:os_ui/management/commands/load_demo_data.py`).
- [VERIFIED] Tests: 3 tests in one `TestCase` (`os:os_ui/tests.py`). No CI runs them (no `.github/` directory).

## 5. Existing modules, components and features

| Module | Routes / views | Data | Reference |
| --- | --- | --- | --- |
| Login / logout | `login_view`, Django `LogoutView` (POST form) | Django `User` | `os:os_ui/views.py:18-24`, `os:config/urls.py:7`, `os:os_ui/templates/layouts/panel.html` |
| Home dashboard | `dashboard` | Active products/services with `client_count`, today and overdue open follow-ups | `os:os_ui/views.py:26-32`, `os:os_ui/templates/pages/dashboard.html` |
| Products and web assets | list, create, detail, edit, add client relationship | `ProductAsset`, `CommercialRelationship` | `os:os_ui/views.py:47-74`, `pages/product-list.html`, `pages/terracore-detail.html` |
| TerraCore shortcut | `terracore_detail` redirect; TerraCore detail shows an "Original account" column from `terra_account_url` | `CommercialRelationship.terra_account_url` | `os:os_ui/views.py:59,75-79`, `pages/terracore-detail.html` |
| Services | list, create, detail, edit | `Service` | `os:os_ui/views.py:81-92` |
| Clients | list, create, edit (no detail, no delete) | `Client` | `os:os_ui/views.py:94-101` |
| Sales (opportunities) | list, create, detail, edit, win | `Opportunity`, creates `Client` and `CommercialRelationship` on win | `os:os_ui/views.py:103-122`, `os:os_ui/forms.py:100-125` |
| Tools | list, create, edit | `ToolLink` | `os:os_ui/views.py:124-131` |
| Processes | list, create, detail, edit | `ProcessGuide`, `ProcessStep` | `os:os_ui/views.py:133-144` |
| Component catalog | `catalog` | static | `os:os_ui/views.py:34-35`, `pages/catalog.html` |
| Django admin | `admin/` | all models | `os:os_ui/admin.py` |

[VERIFIED] No delete operations exist in the panel UI (only via Django admin). No export, import, search API, or audit trail.

## 6. Data models related to products, customers, sales, portfolio

All in `os:os_ui/models.py`.

- `PublishState` choices: `active`, `paused`, `archived` (lines 6-9).
- `Client` (12-24): `name` (unique, 160), `contact_name`, `email`, `phone`, `notes`, `created_at`. [INFERRED] This is a manually entered company or person record, not linked to any product-side user, organization or tenant id. Contains PII (contact name, email, phone).
- `ProductAsset` (27-45): `name` (unique), `kind` (`product` / `web_asset`), `description`, `state`, `domain`, `repository_url`, `administration_url`, `documentation_url`. (Renamed `Product` with `product_type` on the feature branch.)
- `Service` (48-58): `name`, `description`, `scope`, `state`.
- `CommercialRelationship` (61-81): `client` FK, `product` FK nullable, `service` FK nullable, `terra_account_url` (URLField), `source` (`manual` / `opportunity_won`), `created_at`. Check constraint `relationship_one_target`; unique `(client, product)` and `(client, service)`.
- `Opportunity` (84-115): `party_name`, `client` FK nullable, `product` / `service` FK (exactly one, constraint `opportunity_one_interest`), `stage` (`new`, `conversation`, `proposal`, `won`, `lost`), `next_action`, `follow_up_date`, `created_at`, `updated_at`.
- `ToolLink` (118-128), `ProcessGuide` (131-140), `ProcessStep` (143-154): non-commercial.

Explicit absences [VERIFIED by full model listing]: no `Plan`, `Subscription`, `Trial`, `Payment`, `Invoice`, `Revenue`, `Price`/amount/currency field, `Organization`/`Tenant`, product-side `User`, activity/event, churn, or external identifier field (`external_id`, `source_system`). The only cross-system link is the free-text URL `CommercialRelationship.terra_account_url`, specific to TerraCore. No "portfolio" model exists on origin/main beyond `ProductAsset`; Mikairo is not represented in any seed data on either branch.

## 7. Existing interfaces for commercial information

- [VERIFIED] Home dashboard (`pages/dashboard.html`): two lists (active products/web assets and active services, each with a client count from `Count("commercial_relationships")`), two follow-up agendas (today, overdue), and quick-access buttons. Data is real database data, entered manually.
- [VERIFIED] Product detail (`pages/terracore-detail.html`): three `summary-card` tiles (Status, Clients count, Type), external links, a client table (client, contact, source, original TerraCore account link) and a form to associate a client.
- [VERIFIED] Lists: products, services, clients, opportunities (pipeline as a table), with client-side text filter (`molecules/search-filter.html`, `demo.js:6-13`).
- [VERIFIED] No KPI, MRR, revenue, conversion, churn or chart views; no charting library. `molecules/summary-card.html` is the only metric-like component and is reusable for KPI tiles.
- [VERIFIED] `demo.js:15-27` contains a demo-only form handler (`data-demo-form`) that prevents submission and says "No record was saved in this demo"; it applies only to markup with that attribute (catalog/demo), not to persistent forms.

## 8. Authentication, authorization and access control

- [VERIFIED] Django session auth with the built-in `User` model; custom `login_view` using `AuthenticationForm` (`os:os_ui/views.py:18-24`). Logout via POST form with CSRF token (`layouts/panel.html`).
- [VERIFIED] Every panel view is `@login_required`; `LOGIN_URL = "login"` (`os:config/settings.py:41-43`). No `is_staff`, `permission_required`, `user_passes_test`, groups or object-level permissions anywhere (grep on origin/main). Any active user can create and edit all records. Django admin additionally requires `is_staff` (Django default).
- [VERIFIED] No MFA/OTP, no login throttling or lockout (no `django-axes` or similar), no IP allow-list, no SSO.
- [VERIFIED] `AUTH_PASSWORD_VALIDATORS` is not defined, so Django applies no password strength validation for `createsuperuser` or password changes.
- [VERIFIED] `login_view` redirects to `request.POST.get("next")` without `url_has_allowed_host_and_scheme` validation (`os:os_ui/views.py:23`). [INFERRED] Low-impact open redirect after a successful login (the login template has no `next` field, but a crafted POST can include one; CSRF protection limits cross-site abuse).
- [VERIFIED] No service-to-service authentication mechanism (API keys, tokens, HMAC, mTLS) exists.
- [PENDING] Number of users, whether all are superusers, and whether Cloudflare Access or any edge auth fronts `os.luminaw.co` (docs mention Cloudflare proxy only, `os:deploy/docs/operations.md:12`).

## 9. Capability to consume external APIs

- [VERIFIED] None. No HTTP client in `requirements.txt` (only Django, gunicorn, psycopg, whitenoise). The only `urllib` usage is `urlparse` for `DATABASE_URL` (`os:config/settings.py:3`). No settings for external base URLs, timeouts or credentials. No client modules.
- [VERIFIED] Product URLs exist only as display links (`ProductAsset.domain`, `administration_url`, etc.), not as API endpoints.
- [INFERRED] Python's stdlib `urllib.request` is available, but a proper client (httpx or requests) with timeouts and retries would need to be added.

## 10. Capability to receive and process webhooks

- [VERIFIED] None. No endpoint accepts non-browser POSTs; no `csrf_exempt`; no signature verification code; no processed-event model. `CsrfViewMiddleware` is global (`os:config/settings.py:16`), so any future webhook view must be explicitly exempted and protected by signature verification.
- [VERIFIED] The feature branch roadmap (`c4847a3:api/docs/roadmap.md:11-14`) specifies signed webhooks with signature, timestamp and event-id checks and a processed-event record. Design only.

## 11. Capability to run sync jobs

- [VERIFIED] No Celery, RQ, django-q, APScheduler, cron config, Railway cron config or GitHub Actions schedules (grep and file listing of origin/main; no `.github/`, no `railway.json`/`railway.toml`).
- [VERIFIED] Django management commands are supported and already used (`load_demo_data`), which is the natural hook for a sync/reconciliation command.
- [PENDING] Whether Railway cron services are available on the current plan/project (Railway dashboard).
- [VERIFIED] Roadmap on the feature branch plans "scheduled reconciliation from the source API" (`c4847a3:api/docs/roadmap.md:15`).

## 12. Infrastructure and storage

- [VERIFIED] Hosting: Railway, building the committed `Dockerfile` from `main` (`os:README.md:26-42`, `os:deploy/docs/operations.md:5-12`). Custom domain `os.luminaw.co` behind Cloudflare proxy with SSL mode Full (docs only). [PENDING] actual Railway project, environments and domain state.
- [VERIFIED] Dockerfile: stage 1 `node:20-bookworm-slim` runs `npm ci` and `css:build`; stage 2 `python:3.11-slim` installs requirements, copies source, copies built CSS, runs `collectstatic`, `CMD /app/entrypoint.sh` (`os:Dockerfile`). Runs as root (no `USER` directive).
- [VERIFIED] Entrypoint: `migrate --noinput` then Gunicorn on `0.0.0.0:$PORT`, `WEB_CONCURRENCY` workers (default 2), access and error logs to stdout (`os:entrypoint.sh`). [INFERRED] Running migrations on every start is fine for a single replica but racy with multiple replicas.
- [VERIFIED] Health check: docs say Railway checks `/login/` (`os:deploy/docs/operations.md:10`); no dedicated health endpoint in code.
- [VERIFIED] DB: PostgreSQL via `DATABASE_URL`; SQLite fallback only for local dev/tests.
- [VERIFIED] Static: WhiteNoise compressed storage. No media/file uploads (no `MEDIA_ROOT`, no `FileField`).
- [VERIFIED] Backups: manual `pg_dump`/`pg_restore` procedure documented, with "define retention and restore ownership before production use" (`os:deploy/docs/operations.md:18-41`). [PENDING] whether Railway automated backups are enabled and whether any backup was ever restored.
- [VERIFIED] Environments: only one documented (production on `main`). No staging, no `dev`/`stg` branches.
- [VERIFIED] CI/CD: none in the repo (no `.github/workflows`). Deploys are triggered by Railway on `main` [PENDING: confirm auto-deploy setting].

## 13. Secrets and credentials management

Env var names (from `os:.env.example` and `os:config/settings.py`, values not reproduced): `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_CSRF_TRUSTED_ORIGINS`, `DJANGO_TRUST_X_FORWARDED_PROTO`, `DJANGO_SECURE_SSL_REDIRECT`, `DJANGO_SECURE_HSTS_SECONDS`, `DATABASE_URL`; runtime: `PORT`, `WEB_CONCURRENCY` (`os:entrypoint.sh`).

- [VERIFIED] `SECRET_KEY` falls back to a hard-coded development string when `DJANGO_SECRET_KEY` is unset (`os:config/settings.py:6`). No startup guard.
- [VERIFIED] `DEBUG` defaults to `true` when `DJANGO_DEBUG` is unset (`os:config/settings.py:7`).
- [VERIFIED] `ALLOWED_HOSTS` defaults to `127.0.0.1,localhost` (`os:config/settings.py:8`), which fails closed in production if unset.
- [VERIFIED] `.env` is git-ignored and docker-ignored; `.env.example` contains only placeholder values (local-host DB URL with a `change-me` placeholder).
- [VERIFIED] No secrets found committed at origin/main (manual review of all tracked config files). `db.sqlite3` is untracked and ignored.
- [VERIFIED] Policy: "Do not store credentials in Tool Links or in the database; the password manager is the credential system of record" (`os:deploy/docs/operations.md:16`); roadmap: integration credentials only in deployment env vars (`c4847a3:api/docs/roadmap.md:16,22`).
- [PENDING] Actual Railway variable values (that `DJANGO_DEBUG=false`, a strong secret key, HSTS enabled).

## 14. Existing security controls

| Control | State | Reference |
| --- | --- | --- |
| CSRF | [VERIFIED] Global `CsrfViewMiddleware`; `{% csrf_token %}` in forms; `CSRF_TRUSTED_ORIGINS` from env | `os:config/settings.py:9,16` |
| Clickjacking | [VERIFIED] `XFrameOptionsMiddleware` (Django default `DENY`) | `os:config/settings.py:16` |
| HTTPS redirect, secure cookies | [VERIFIED] Only when `DJANGO_SECURE_SSL_REDIRECT=true`: sets `SECURE_SSL_REDIRECT`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE` | `os:config/settings.py:48-51` |
| HSTS | [VERIFIED] `SECURE_HSTS_SECONDS` from env (default 0) inside the same block; no `INCLUDE_SUBDOMAINS` or `PRELOAD` | `os:config/settings.py:52` |
| Proxy SSL header | [VERIFIED] Opt-in via `DJANGO_TRUST_X_FORWARDED_PROTO` | `os:config/settings.py:45-46` |
| Session cookie flags | [VERIFIED] Django defaults (HttpOnly, SameSite=Lax, 2-week age); no custom `SESSION_*` | settings absence |
| CSP | [VERIFIED] None (no django-csp, no headers) | settings absence |
| Rate limiting / brute force | [VERIFIED] None | requirements absence |
| Password validators | [VERIFIED] Not configured | settings absence |
| Logging / audit | [VERIFIED] No `LOGGING` config, no audit model; only Gunicorn access/error logs to stdout | `os:entrypoint.sh:8-9` |
| Dependency / SAST scanning | [VERIFIED] None (no CI) | repo listing |
| Authorization | [VERIFIED] `login_required` only | `os:os_ui/views.py` |
| Admin exposure | [VERIFIED] Django admin at default path `admin/` | `os:config/urls.py:7` |

## 15. Gaps and risks for becoming the integration hub

| # | Severity | Gap / risk | Reference |
| --- | --- | --- | --- |
| G1 | High | Single-tier authorization: any active user can read and write everything. Once revenue, payment and customer PII from three products are centralized, this is a broad data exposure; needs roles (at least read-only viewer vs admin) and staff-only gating | `os:os_ui/views.py` (all views) |
| G2 | High | No MFA, no login throttling, no password validators on a panel that would hold consolidated commercial data | `os:config/settings.py` (absence) |
| G3 | High | Fail-open defaults: `DEBUG=true` and a fallback `SECRET_KEY` when env vars are missing. A misconfigured deploy would leak tracebacks and allow session forgery | `os:config/settings.py:6-7` |
| G4 | High | No data model for commercial metrics (plans, subscriptions, trials, payments, revenue, activity, external ids). Everything must be built | `os:os_ui/models.py` |
| G5 | Medium | No outbound HTTP client, credential store pattern, job runner or webhook receiver. Sync infrastructure is entirely new work | `os:requirements.txt` |
| G6 | Medium | No audit logging of who viewed or changed data, and no structured application logging; no way to audit sync outcomes | settings absence |
| G7 | Medium | No CI: tests, lint, dependency and SAST scans are never run automatically; changes reach production on merge to `main` | repo listing |
| G8 | Medium | Unmerged schema refactor (`ProductAsset` to `Product`, `ExternalLink`) on the feature branch; integration work started on origin/main would conflict | `c4847a3` migrations 0002, 0003 |
| G9 | Medium | Single environment (production only), migrations auto-applied at start, forward-only. Risky for introducing many new integration tables | `os:entrypoint.sh:4`, `os:deploy/docs/operations.md:14` |
| G10 | Medium | `DATABASE_URL` parser drops query params such as `sslmode`; no `CONN_MAX_AGE`. Low risk on Railway private network, matters if the DB moves | `os:config/settings.py:22-29` |
| G11 | Low | Unvalidated `next` redirect after login | `os:os_ui/views.py:23` |
| G12 | Low | No CSP; HSTS without subdomains; container runs as root | settings, `os:Dockerfile` |
| G13 | Low | `Client` identity is a unique free-text `name`; product-side customers have no stable key in OS. Name collisions or renames would break matching | `os:os_ui/models.py:13` |
| G14 | Low | Product catalog is seeded by name; Mikairo is absent from seed data on both branches; `terracore_detail` matches by the literal name "TerraCore" | `os:os_ui/views.py:77`, `c4847a3:load_portfolio_data.py` |
| G15 | Low | Local `main` is stale and `chore/railway-production-runtime` is merged with its upstream gone; housekeeping only | git refs |

## 16. Recommended integration points (PROPOSAL)

All items below are PROPOSAL, not existing code.

1. Merge or rebase the `feature/portfolio-links-and-sync-roadmap` branch first, so the `Product` model and `ExternalLink` exist, and adopt `api/docs/roadmap.md` as the starting spec (extending it from clients to plans, subscriptions, payments, activity).
2. Add a new Django app (for example `integrations` or `sync`) alongside `os_ui`, registered in `INSTALLED_APPS` (`os:config/settings.py:10-13`). Keep `os_ui` as presentation only.
   - Models: `ProductSource` (FK to `Product`, base URL, enabled flag, credential env var name, last sync cursor), `ExternalAccount` / `ExternalCustomer` keyed by unique `(product, external_id)`, `ExternalSubscription`, `ExternalPayment` (amount in minor units plus currency), `ActivitySnapshot` (daily aggregates), `SyncRun` (start, end, status, counts, error), `ProcessedEvent` (unique event id, received_at) for webhook idempotency. Optional nullable FK from `ExternalCustomer` to `Client` to reconcile with manually managed clients and `CommercialRelationship`.
   - Pull client: a small module using httpx with timeouts, retries and pagination; one class per product contract.
   - Jobs: management commands (`sync_product <name>`, `reconcile_all`) run by a separate Railway cron service using the same Docker image with a different start command, so no Celery is needed initially.
   - Webhooks (optional, phase 2): a dedicated `integrations/urls.py` included under an unversioned internal prefix such as `hooks/`, `csrf_exempt` views that verify HMAC signature, timestamp window and event id before any write, returning 2xx fast.
3. Credentials: per-product read-only tokens or HMAC secrets only in Railway env vars (new names such as `TERRACORE_SYNC_TOKEN`, `OKROOT_SYNC_TOKEN`, `MIKAIRO_SYNC_TOKEN` and matching base URLs), listed in `.env.example`, never in the database (consistent with `os:deploy/docs/operations.md:16`).
4. Dashboards: new pages under `os_ui/templates/pages/` (for example a "Commercial overview" and per-product metrics tabs on the existing product detail) reusing `layouts/panel.html` and `molecules/summary-card.html`; add a nav entry in `NAV_ITEMS` (`os:os_ui/views.py:14`). Read from local synced tables only, never live-call products from a page request.
5. Hardening that should precede ingesting sensitive data: fail-closed `DEBUG`/`SECRET_KEY`, `AUTH_PASSWORD_VALIDATORS`, a role check (Django groups such as `os-viewer` / `os-admin` enforced by a decorator next to `login_required`), MFA (for example django-otp) and login throttling, a `LOGGING` config plus an audit model for sync runs and sensitive views, `next` validation, CSP, and a minimal GitHub Actions CI running `manage.py test`, `check --deploy`, and dependency scanning.
6. Environments: introduce a staging Railway environment (and a `dev`/`stg` flow if the team adopts it) before adding integration migrations, since production is currently the only environment.

## 17. Open questions and blockers

- Remote freshness: the local clone could not be fetched. Is `517f3a6` still the tip of `origin/main`, and is `feature/portfolio-links-and-sync-roadmap` intended to be merged as is? [PENDING]
- Production configuration: confirm Railway values for `DJANGO_DEBUG`, `DJANGO_SECRET_KEY` strength, `DJANGO_SECURE_SSL_REDIRECT`, `DJANGO_SECURE_HSTS_SECONDS`, number of replicas, and Railway backup policy. [PENDING: Railway dashboard access]
- Who has accounts in Lumina OS, are they all superusers, and is there any edge protection (Cloudflare Access, IP rules) in front of `os.luminaw.co`? [PENDING]
- Is Mikairo intentionally absent from the product catalog seed? [PENDING: product owner]
- Should consolidated data include customer PII (contact names, emails) or only aggregates and pseudonymous external ids? This drives the hardening level in section 16. [PENDING: business decision]
- Does the Railway plan support cron services, or should scheduling run from GitHub Actions? [PENDING]
- Should the local `db.sqlite3` contain any real data? It is untracked and ignored, but its content was not inspected by design. [PENDING: owner confirmation]

## Evidence index

- `os:config/settings.py`, `os:config/urls.py`, `os:config/wsgi.py`
- `os:os_ui/models.py`, `os:os_ui/views.py`, `os:os_ui/forms.py`, `os:os_ui/admin.py`, `os:os_ui/apps.py`, `os:os_ui/tests.py`
- `os:os_ui/management/commands/load_demo_data.py`, `os:os_ui/migrations/0001_initial.py`
- `os:os_ui/templates/pages/dashboard.html`, `pages/terracore-detail.html`, `layouts/base.html`, `layouts/panel.html`, `registration/login.html`, `organisms/sidebar.html`, `pages/catalog.html`
- `os:os_ui/static/os_ui/js/demo.js`, `os:tailwind.config.js`, `os:package.json`
- `os:requirements.txt`, `os:.python-version`, `os:Dockerfile`, `os:entrypoint.sh`, `os:.dockerignore`, `os:.gitignore`, `os:.env.example`
- `os:README.md`, `os:api/docs/architecture.md`, `os:deploy/docs/operations.md`, `os:api/docs/components.md`
- Branch `c4847a3`: `api/docs/roadmap.md`, `os_ui/models.py`, `os_ui/migrations/0002_product_types.py`, `os_ui/migrations/0003_external_links.py`, `os_ui/management/commands/load_portfolio_data.py`, `os_ui/views.py`, `config/urls.py`, `os_ui/tests.py`, `os_ui/templates/pages/profile.html`
- Git metadata: `git branch -a -vv`, `git log`, `git diff --stat origin/main...<branch>`, `git ls-files | grep sqlite`, `git check-ignore -v db.sqlite3`
