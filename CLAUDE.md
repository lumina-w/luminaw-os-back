# CLAUDE.md

Lúmina W OS: private Django panel (server-rendered templates, Tailwind CSS) for Lúmina W products, services, clients, sales, tools and process guides. Deployed on the shared Hostinger VPS: CD (`cd.yml`) builds the `Dockerfile` image on push to `stg`/`main`, pushes it to GHCR and deploys it by digest with `deploy/`; this repo also versions the VPS shared edge (`deploy/edge`, ports 80 and 443, installed by root into `/opt/shared-edge`) in front of Lúmina OS, TerraCore, Mikairo and OKroot. It is the destination of the Lumina OS commercial integration (product data pulled from TerraCore, OKRoot and Mikairo internal APIs), so treat it as a system that will hold consolidated commercial data.

## Commands

```bash
export DJANGO_DEBUG=true                            # settings fail closed; without it the app needs a secret key and DATABASE_URL
python manage.py test -v 2                          # test suite of os_ui and integrations (SQLite in-memory, no DATABASE_URL needed)
python manage.py check                              # system checks
python manage.py makemigrations --check --dry-run   # no missing migrations
npm run css:build                                   # Tailwind build into os_ui/static/os_ui/css/app.css
python manage.py load_portfolio_data                # idempotent catalogue seed, never in production
python manage.py sync_integrations due              # the due pulls by hand; the production-only `sync` worker runs them every 5 minutes as the `integrations.sync_due` queue task; other jobs: meta, events, incremental, full, activity, profile, metrics
python manage.py procrastinate worker --queues sync,work  # job queue worker (procrastinate, PostgreSQL only; on SQLite the queue migrations are skipped)
```

CI (`ci.yml` calling `product-ci.yml`) runs the test, check and makemigrations commands, `check --deploy --fail-level WARNING` with production-like settings, `npm ci && npm run css:build`, and gitleaks on every PR commit. A test key or secret must never appear as a literal in any commit, not only the final tree.

## Architecture

- `config/`: settings (environment-driven, see `.env.example`), URLs, WSGI. One settings module for every environment.
- `os_ui/`: the panel app, frozen: `luminaw-os-front` over `/api/v1/` is the only UI that gets new screens or features; `os_ui` templates take security and bug fixes only. `models.py` (catalogue, clients, opportunities, relationships, links, guides, `AuditEvent`), `forms.py` (validation and the transactional win flow), `views.py` (function views), `management/commands/` (`load_portfolio_data`, `reset_mfa`, `purge_audit_events`).
- `governance/`: business roles (`os-owner`, `os-development`, `os-commercial`, `os-read-only` groups) `Membership` (assigned products, sections, `can_request_changes`, pending/active/rejected status), `Invitation` (single-use, expiring, hashed token), `Approval` (pending change requests and their decisions) `ChangeRecord` (append-only change log with before/after diffs and person or agent actor, written through `audit.record`) and `Agent` / `AgentToken` (non-human principals with a role and scope, Bearer tokens stored hashed); `access.py` resolves a user's `Access` and scopes querysets. Spec: `docs/roles-and-permissions.md`.
- `work/`: task and automation engine. `Objective`, `Task` (person, agent or queue assignee, dependencies, evidence; a task with an `action` is run by the queue), `Run` (one attempt, retried with backoff up to `max_attempts`), `Event` (event bus: `events.publish` stores the event, validated against `events.CATALOG`), `Schedule` (cron) and `Trigger` (event name) that spawn tasks from a template. `actions.py` registers the deterministic actions the queue may run, `engine.py` holds the lifecycle and `tick()`, and `tasks.py` the `work` queue tasks: `work.tick` every minute (reap abandoned runs, fire due schedules, dispatch new events to triggers, defer due tasks) and `work.execute_task`. Modules publish `approval.*`, `integrations.sync_failed`, `task.*` and `objective.completed`.
- Access: every panel view takes `@role_required(Role.X)` from `os_ui/roles.py`; the frozen panel serves the owner only. A test fails if a URL lacks it. Templates show a link, form or nav item only when `{{ 'url-name'|allowed:user }}` holds (`os_ui/templatetags/roles.py`, a template builtin), so a role never sees a control that would answer 403. Sign-in is password plus TOTP (`RequireMFAMiddleware`, django-otp), throttled by django-axes. `os_ui/audit.py` records sign-ins, writes and refusals.
- `integrations/`: replica of product commercial data pulled from each product's `/internal/commercial/v1` (contract vendored in `contract/internal-commercial/v1`, checksum-tested). `signer.py` (one Ed25519 JWT assertion per request), `client.py` (httpx, retries, no redirects), `sync.py` (meta, events, incremental, checkpointed full reconciliation, activity, commercial profile, erasure, run counters), `metrics.py`, `scheduler.py` (what is due per source frequency, lease, circuit breaker, staleness), `selectors.py` (read services for other modules: product snapshot and integration health), `tasks.py` (job queue tasks on the `sync` queue: `integrations.sync_due`, periodic every 5 minutes with retries, and `integrations.refresh_source`, queued by the owner-only product refresh endpoint), `views.py` (`/integrations/`, owner only, reads the replica only). Pages never call a producer. Tests use `integrations/tests/fakes.py`, a fake producer that verifies every assertion and whose answers are checked against the contract. Reference: `docs/integrations.md`.
- `api/`: internal DRF JSON API (`/api/v1/`) for `luminaw-os-front`. Session + CSRF + TOTP MFA + `SectionPermission` (section-gated reads scoped to assigned products; owner writes apply, enabled collaborators' writes become pending approvals through `api/approvals.py`, decided at `/api/v1/approvals/`) and `IsOwner`; `api/people.py` serves owner invitations (`/api/v1/invitations/`), the public invitation acceptance (`/api/v1/auth/invitations/<token>/`) collaborator administration (`/api/v1/people/`) `api/audit.py` the owner's change log (`/api/v1/audit/`) and `api/agents.py` agent registration and tokens (`/api/v1/agents/`, authenticated by `api/authentication.py`), `api/work.py` objectives, tasks (assignee-scoped; the owner writes, the assignee starts, blocks and completes), schedules, triggers, events, runs and `/api/v1/work/catalog/`, JSON-only renderer, `api/exceptions.py` (a delete blocked by a PROTECT relation answers `409` with code `protected`), OpenAPI reference for Lúmina W developers at `/api/v1/schema/`, `/api/v1/docs/` (Swagger UI) and `/api/v1/redoc/` (drf-spectacular, sidecar assets, `IsLuminaDeveloper`: staff flag plus verified MFA), covering auth/MFA, dashboard, products (with replica snapshot), services, clients, opportunities (including transactional win), links, tools, process guides, public catalog overview, and owner-only integrations status.
- `public_api/`: strict read-only allowlist JSON API (`/api/public/v1/services/`, `/api/public/v1/products/`, `/api/public/v1/products/<slug>/`, `/api/public/v1/landing/`) for `luminaw-page`. Exposes only `state=active` and `is_public=True` catalog records with ES/EN copy (`?lang=es|en|all`), optionally gated by `PUBLIC_CATALOG_TOKEN`. Never exposes clients, internal notes, or private integration records.
- `os_ui/templates/`: Atomic Design (`atoms`, `molecules`, `organisms`, `layouts`, `pages`). Add a component at the lowest valid level, document it in `docs/components.md` and use the semantic tokens in `docs/design-tokens.md`, never raw colours.
- `docs/`: `architecture.md`, `operations.md` (VPS deploy, edge, backup, restore), `components.md`, `design-tokens.md`, `roadmap.md`, `business-os-roadmap.md` (phased plan of the 16-module business operating system), `business-os-ui-phase-1.md` (Phase 1 UI structure), `ipi-program/` (product-integration program records), and `products/terracore/` (TerraCore internal and commercial product documentation, moved from `terracore-docs`). Keep them true when the code changes.

## Conventions

- Code, commits, PRs, and documentation are in English. The panel UI supports English (default) and Spanish via Django i18n (`locale/es/LC_MESSAGES/django.po`).
- No em-dash (U+2014) anywhere.
- Every change ships with its test (Django `TestCase`): `os_ui/tests.py`, `api/tests.py`, `governance/tests/`, `integrations/tests/` or `work/tests/`.
- Never log or store a token, the signing key or a producer payload outside the replica tables.
- No credentials in the database or in Tool Links; the password manager is the system of record.

<!-- shared-git-flow:start -->

@.claude/shared-git-flow.md

<!-- shared-git-flow:end -->
