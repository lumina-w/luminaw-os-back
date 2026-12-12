# Integration audit: Mikairo

Audit date: 01-12-2026. Phase: read-only. Audited ref: `origin/main` of each repository (see section 2). All references are `repo:path:line` at that ref unless labelled otherwise.

Brand note: the product was renamed from **Kairo** to **Mikairo** (commits `7394640` and `3c3f75e` in mikairo-back, `59f7ac0` in mikairo-page, `02e1830` in mikairo-docs). The rename covered display names and repository names only. The old brand survives in technical identifiers and domains, listed in section 18 (R-9).

## 1. Summary

- [VERIFIED] Mikairo is a single-user habit tracking PWA (habits, check-ins, focus sessions, Google Calendar read-only, coins gamification). Backend is Django 5.2 + DRF + django-allauth headless + Celery/Redis + PostgreSQL 16 (`mikairo-back:backend/requirements/base.txt`, `mikairo-back:backend/config/settings/base.py:29-59`).
- [VERIFIED] **No billing, plans, subscriptions, trials or payment provider exist anywhere in code.** Billing is explicitly deferred to "Phase 3 and later" (`mikairo-docs:docs/ROADMAP.md:105`, `mikairo-back:api/docs/architecture.md:200-201`, `mikairo-docs:docs/architecture/backend-modules.md:94`). The only "purchase" is a streak freeze bought with in-app coins, not money (`mikairo-back:backend/gamification/models.py:7-60`).
- [VERIFIED] **No organization or tenant model.** The tenant is the `accounts.User` (UUID pk); every resource is scoped by `user` via `core.permissions.OwnerScopedMixin` (`mikairo-back:backend/core/permissions.py:23-35`).
- [VERIFIED] Contract-first API: one OpenAPI 3.1 file authored in `mikairo-docs:docs/api/openapi.yaml`, vendored byte-identical into `mikairo-back:contract/` and `mikairo-front:contract/` (same SHA-256 in all three), enforced by a structural contract test in CI. This is the most reusable asset for the Lumina OS integration standard.
- [VERIFIED] Single API prefix `/api/v1/` with no internal or machine-to-machine endpoints. Only auth is session cookie + CSRF; there is no API key, HMAC, token or service account mechanism (`mikairo-back:backend/config/settings/base.py:240-242`).
- [VERIFIED] Activity signals exist: `User.last_login` (Django), `AuditLog` (login, failed_login, logout, deletion, restore...), allauth `UserSession` with activity tracking, and rich domain timestamps (`HabitLog`, `FocusSession`, `PeriodResult`).
- [VERIFIED] Account deletion is a soft delete with a 7-day grace period followed by a hard purge; audit rows survive only as an HMAC `user_ref` (`mikairo-back:backend/accounts/services/deletion.py:37-80`). Churn history is lost after purge unless captured externally.
- [VERIFIED] Hosting: Hostinger VPS, Docker Compose projects per environment (stg, prod) behind nginx, images in GHCR, CD via GitHub Actions; landing on Vercel with GA4 behind consent.
- [PENDING] Whether production is live with real users: docs ROADMAP keeps "Production deployment and first release tag" unchecked (`mikairo-docs:docs/ROADMAP.md:85`) and the landing says "the app is not open to the public yet" (`mikairo-page:README.md:15`).
- [VERIFIED] Habit data is classified as potentially **sensitive (health) data** under Colombian Law 1581 and GDPR art. 9 (`mikairo-docs:docs/privacy/privacy-requirements.md:27`). Any integration must exclude domain content.

## 2. Repositories and scope audited

| Repo | Ref audited | Short SHA | What it is | Local working tree note |
|---|---|---|---|---|
| mikairo-back | origin/main | `6078328` | Django REST API, Celery worker/beat, deploy scripts, nginx templates, vendored contract | Checked out on `dev`; `origin/dev` and `origin/stg` have no content diff vs `origin/main` |
| mikairo-front | origin/main | `1c5116c` | React 19 + Vite + TypeScript PWA (offline-first, Dexie), typed client from the contract | Checked out on `dev`; no content diff `origin/main..origin/dev` |
| mikairo-page | origin/main | `b87c219` | Astro static landing on Vercel, GA4 with consent, external waitlist form | Checked out on `feat/rename-brand-mikairo` (1 local commit, only `pnpm-lock.yaml` and `pnpm-workspace.yaml`); untracked `.pnpm-store/` |
| mikairo-docs | origin/main | `70933dd` | Canonical product, architecture, API contract, security and privacy docs | Checked out on `feat/rename-brand-mikairo` (1 local commit, lockfile only); untracked `.pnpm-store/` |

## 3. Stack and backend architecture

- [VERIFIED] Python 3.12, Django 5.2.19, DRF 3.18.3, django-allauth 65.21.1 (headless, socialaccount Google), drf-spectacular 0.30.0, django-filter, django-cors-headers, django-anymail (Brevo), Celery 5.7 + django-celery-beat 2.9, psycopg 3, gunicorn, whitenoise (`mikairo-back:backend/requirements/base.txt`).
- [VERIFIED] Apps: `core`, `accounts`, `categories`, `habits`, `tracking`, `integrations`, `focus`, `gamification`, `notifications`, `reports`, `imports` (`mikairo-back:backend/config/settings/base.py:48-58`).
- [VERIFIED] Layering convention: business rules in `<app>/services/`, read queries in `<app>/selectors/`, thin views and serializers, Celery tasks call services (`mikairo-back:CLAUDE.md`, "Layers"). Shared building blocks in `core`: `errors.ApiError`, `permissions.OwnerScopedMixin`, pagination, `idempotency.idempotent`, `concurrency.ensure_not_stale`, `audit.record`, `crypto` (MultiFernet), `registry` (export sections, deletion/purge hooks, cleaners).
- [VERIFIED] All models use UUID primary keys and `created_at`/`updated_at` via `core.models.BaseModel` (`mikairo-back:backend/core/models.py:8-16`). Offline sync uses a PostgreSQL sequence `kairo_change_seq` with an advisory lock (`mikairo-back:backend/core/models.py:19-101`, ADR 0013).
- [VERIFIED] PostgreSQL via `DATABASE_URL` or component vars; Redis for cache, Celery broker and results (`mikairo-back:backend/config/settings/base.py:98-123,304-306`).
- [VERIFIED] Errors are RFC 9457 problem details through one handler (`mikairo-back:backend/config/settings/base.py:249`, `mikairo-back:backend/core/views.py:62-79`).
- [VERIFIED] Frontend: React 19.3, react-router 7, TanStack Query (persisted), Dexie (IndexedDB outbox), openapi-fetch typed client, zod, zustand, i18next (`mikairo-front:package.json`).
- [VERIFIED] Landing: Astro static, Vercel (`mikairo-page:README.md:39`, `mikairo-page:vercel.json`).

## 4. API structure, organization and versioning

- [VERIFIED] Root URLconf mounts everything under `path("api/v1/", include(api_v1))`; all eleven app URLconfs are included with an empty prefix inside it; the Django admin is at `settings.ADMIN_URL_PATH` (`mikairo-back:backend/config/urls.py:12-29`).
- [VERIFIED] Versioning: URL path version `v1` only; no header or media-type versioning; `SPECTACULAR_SETTINGS.VERSION = "1.0.0"` and contract `info.version: 1.0.0-contract` (`mikairo-back:backend/config/settings/base.py:278-293`, `mikairo-back:contract/openapi.yaml:5-8`).
- [VERIFIED] Resource groups (contract tags and paths, `mikairo-back:contract/openapi.yaml:62-4971`): `meta` (`/health`, `/meta/enums`), `auth` (`/auth/csrf`, `/auth/restore`, allauth headless `/auth/browser/v1/...`, `/auth/accounts/google/login/callback/`), `account` (`/me`, `/me/export`, `/me/exports/{id}`), `categories`, `habits` (+ archive, stats, history, reminders), `logs`, `views` (`/today`, `/week`, `/calendar/...`), `sync` (`/sync/push`, `/sync/pull`), `dashboard` (7 aggregate endpoints), `integrations` (Google Calendar), `focus`, `gamification` (`/wallet`, `/wallet/transactions`, `/store/streak-freezes/purchase`, `/habits/{id}/streak-freeze`), `notifications`, `milestones`, `reports/weekly`, `imports`.
- [VERIFIED] Public (no auth) endpoints: `GET /api/v1/health` and `GET /api/v1/meta/enums` (`mikairo-back:backend/core/views.py:16-59`), plus allauth auth flows and `/auth/csrf`.
- [VERIFIED] **No internal, admin-API or machine-to-machine endpoints exist.** Every non-meta endpoint requires an end-user session and returns only that user's data.
- [VERIFIED] OpenAPI generation: drf-spectacular with a custom `core.schema.AutoSchema`; the runtime schema is **not served** (no schema URL in `config/urls.py`; `SERVE_INCLUDE_SCHEMA=False`, `SERVE_PERMISSIONS=IsAdminUser`) (`mikairo-back:backend/config/settings/base.py:278-293`).
- [VERIFIED] Contract pattern (reusable, see section 19):
  - Authored in `mikairo-docs:docs/api/openapi.yaml` with readable `endpoints.md` and conventions in `docs/api/README.md` (ADR 0012).
  - Vendored byte-identical into `mikairo-back:contract/openapi.yaml` with `contract/SHA256SUMS` and `contract/README.md`; into `mikairo-front:contract/openapi.yaml` with `contract/SOURCE.json` (repo, path, commit) and `scripts/sync-contract.mjs`. SHA-256 `bc6fa03d...` is identical across the three repos at origin/main.
  - `mikairo-back:backend/core/tests/test_contract.py` checks the checksum, that every served operation exists in the contract, and that parameters, request body and 2xx responses match by shape (`mikairo-back:backend/core/contract.py:1-152`). `CONTRACT_REQUIRE_COMPLETE=1` in CI makes missing operations fail.
  - Contract vendor extensions: `x-error-codes`, `x-throttle-scope`, `x-served-by` (`mikairo-back:contract/openapi.yaml:9-15`).
  - Frontend generates `src/shared/api/schema.gen.ts` from it and uses `openapi-fetch` (`mikairo-front:src/shared/api/client.ts:1-54`).
- [VERIFIED] Pagination: `core.pagination.PagePagination`, page size 50, plus cursor pagination on some lists (`mikairo-back:backend/config/settings/base.py:245-246`, contract `Cursor` parameter).

## 5. Authentication and authorization

- [VERIFIED] User auth: django-allauth headless, browser client only (`HEADLESS_ONLY=True`, `HEADLESS_CLIENTS=("browser",)`), email + password with mandatory email verification, plus Google sign-in with PKCE (`mikairo-back:backend/config/settings/base.py:170-225`).
- [VERIFIED] DRF auth class: only `core.authentication.SessionAuthentication` (Django session cookie, CSRF on unsafe methods; answers 401 with `WWW-Authenticate: Session realm="api"`) (`mikairo-back:backend/core/authentication.py:6-14`, `mikairo-back:backend/config/settings/base.py:241`). No token, JWT, API key or Basic auth classes are installed.
- [VERIFIED] Sessions: `cached_db`, 30-day sliding age, `HttpOnly`, `SameSite=Lax`, `Secure` (forced in production) (`mikairo-back:backend/config/settings/base.py:125-135`, `mikairo-back:backend/config/settings/production.py:6-7`).
- [VERIFIED] Passwords: Argon2 first, min length 12, reset timeout 1 h; progressive login lockout in `accounts/adapters.py`; allauth rate limits (`mikairo-back:backend/config/settings/base.py:155-194`).
- [VERIFIED] Authorization: default `IsAuthenticated`; owner scoping via `OwnerScopedMixin` (queryset filtered by `request.user`, foreign objects answer 404) and `IsOwner` (`mikairo-back:backend/core/permissions.py:15-35`). No roles, groups or plan gating beyond Django's `is_staff`/`is_superuser` for the admin.
- [VERIFIED] Admin: Django admin at env-configured `ADMIN_URL_PATH`, restricted at nginx to loopback and private ranges (SSH tunnel), and refused when the edge did not forward `X-Real-IP` (`mikairo-back:deploy/nginx/templates/kairo-locations.inc.template:34-43`, `mikairo-back:deploy/nginx/templates/20-edge.conf.template:20-25`).
- [VERIFIED] **Service-to-service: none.** The only HMAC in the codebase hashes IP/user agent for the audit log (`mikairo-back:backend/core/audit.py:16-23`). No inbound or outbound signed requests.
- [VERIFIED] Tenant isolation: per-user, enforced in querysets and tested with a two-user fixture per module (`mikairo-back:docs/security.md:57`).

## 6. Users, customers and organizations model

- [VERIFIED] `accounts.User` (`mikairo-back:backend/accounts/models.py:55-101`), custom `AbstractBaseUser + PermissionsMixin`:
  - Identity: `id` (UUID), `email` (unique, lower-cased, case-insensitive unique constraint), `display_name`.
  - Preferences: `locale` (`es`|`en`), `timezone`, `week_start_day` (0..6), `theme` (`light`|`dark`|`system`), `notify_focus_phase_end`, `notify_weekly_report`.
  - State: `email_verified`, `is_active`, `is_staff`, `is_superuser` (mixin), `last_login` (from `AbstractBaseUser`), `deleted_at`, `purge_after`.
  - Consent: `privacy_policy_version`, `privacy_accepted_at`, `sensitive_data_consent_at`.
  - Lifecycle: `onboarding_completed_at`, `last_period_evaluation_at`, `created_at`, `updated_at`.
  - Gamification: `coin_balance` (cached sum of `CoinTransaction`).
- [VERIFIED] No `Organization`, `Account`, `Workspace`, `Team`, `Tenant` or `Customer` model exists (search for `organization|tenant` in backend returned no model hits). Teams are deferred "through the permission layer" (`mikairo-docs:docs/architecture/backend-modules.md:94-95`).
- [INFERRED] For Lumina OS, the end user is simultaneously the account, the tenant and the (future) paying customer. There is no distinction today because nothing is paid.
- [VERIFIED] Related identity data: allauth `EmailAddress`, `SocialAccount` (Google), `UserSession` (`allauth.usersessions` installed, `USERSESSIONS_TRACK_ACTIVITY=True`) (`mikairo-back:backend/config/settings/base.py:42-47,225`).

## 7. Plans, subscriptions, payments and billing model

- [VERIFIED] **None exist.** Evidence of absence: `git grep -i` over mikairo-back origin/main (excluding migrations and `.po`) for `stripe|wompi|paddle|mercadopago|payu|epayco|lemonsqueez|subscription|billing|invoice|plan|trial|premium|checkout|price_id|webhook` returned only git-flow docs, CI `actions/checkout`, and the statement that billing is not built (`mikairo-back:api/docs/architecture.md:200-201`). Same search in mikairo-front src/package.json returned no payment or plan code. No payment SDK is in `backend/requirements/base.txt` or `mikairo-front:package.json`.
- [VERIFIED] Planned only: "Paid plans and per-plan limits (billing app, payment provider, plan gating)" in Phase 3+ (`mikairo-docs:docs/ROADMAP.md:105`). The permission layer is documented as the place where plans will plug in (`mikairo-back:backend/core/permissions.py:1-6`).
- [VERIFIED] Virtual currency (not money): `CoinTransaction` (`amount` int non-zero, `reason` in `minimum_met|target_met|streak_freeze_purchase|adjustment`, `idempotency_key` unique per user, `balance_after`) and `StreakFreeze` (`status` in `available|used`, `purchased_at`, `used_on_habit`, `used_for_period_start`, `used_at`) (`mikairo-back:backend/gamification/models.py:7-60`). Price `STREAK_FREEZE_PRICE` default 100 coins (`mikairo-back:backend/config/settings/base.py:384`).
- [VERIFIED] Landing copy mentions only "a special launch price for the waitlist" with no concrete prices (`mikairo-page:README.md:16-18`).

## 8. Subscription states and lifecycle

- [VERIFIED] No subscription states exist (see section 7).
- [VERIFIED] The only commercial-adjacent lifecycle is the **account** lifecycle:
  - Signup (allauth) -> `email_verified` false until confirmation (`mikairo-back:backend/accounts/signals.py:20-48`).
  - Active: `is_active=True`, `deleted_at IS NULL`.
  - Pending deletion: `DELETE /me` sets `deleted_at=now`, `purge_after=now+ACCOUNT_DELETION_GRACE_DAYS` (default 7), `is_active=False`, ends sessions, emails the user, audit `account_delete` (`mikairo-back:backend/accounts/services/deletion.py:37-71`).
  - Restored: sign-in during grace offers restore, audit `account_restore` (`mikairo-back:backend/accounts/services/restoration.py`, `mikairo-back:docs/security.md:72`).
  - Purged: daily `purge_deleted_accounts` hard-deletes users past `purge_after`; "Audit rows stay, anonymized" (`mikairo-back:backend/accounts/services/deletion.py:74-80`, `mikairo-back:backend/config/settings/base.py:315-318`).
- [VERIFIED] Other status enums (domain, not commercial): `ExportStatus` `pending|ready|failed|expired`; `ImportStatus` `uploaded|validated|failed|confirmed`; `FocusStatus` `in_progress|completed|interrupted`; `CalendarStatus` `active|revoked|error`; `HabitStatus` (in `habits/models.py:11`) (`mikairo-back:backend/accounts/models.py:104-108`, `mikairo-back:backend/imports/models.py:8-12`, `mikairo-back:backend/focus/models.py:10-13`, `mikairo-back:backend/integrations/models.py:12-15`).

## 9. Free trials

- [VERIFIED] None. No `trial` field, setting, enum or UI anywhere in the four repos at origin/main (same search as section 7).
- [INFERRED] Today every registered user has full access for free. "Trial" as a Lumina OS concept does not map to anything in Mikairo until Phase 3 billing exists.

## 10. User activity tracking

- [VERIFIED] `User.last_login` updated by Django/allauth on login (shown read-only in admin, `mikairo-back:backend/accounts/admin.py:13,19`).
- [VERIFIED] `core.AuditLog` (`mikairo-back:backend/core/models.py:104-135`): `user` (FK, SET_NULL), `user_ref` (HMAC of user id), `action` in `login|failed_login|logout|password_change|password_reset|calendar_connect|calendar_disconnect|data_export|account_delete|account_restore|import_confirm`, `ip_hash`, `user_agent_hash` (HMAC with `AUDIT_HASH_KEY`), `created_at` (indexed). Written by allauth signals (`mikairo-back:backend/accounts/signals.py:29-58`) and services; failed login in `mikairo-back:backend/accounts/adapters.py:104`.
- [VERIFIED] allauth `UserSession` with activity tracking enabled (`mikairo-back:backend/config/settings/base.py:225`); stores IP and user agent per session (allauth model, PII).
- [VERIFIED] Product engagement data with timestamps: `HabitLog` (`local_date`, `client_created_at`, `created_at`, `source`), `FocusSession` (`started_at`, `ended_at`, `focused_seconds`, `status`), `PeriodResult` (`met_minimum`, `met_target`, `evaluated_at`), `Milestone` (`achieved_at`), `WeeklyReport` (`generated_at`, `read_at`), `Notification` (`read_at`), `CoinTransaction`, `Habit` (`status`, `current_streak`, `best_streak`, `archived_at`) (`mikairo-back:backend/tracking/models.py`, `mikairo-back:backend/focus/models.py:61-101`, `mikairo-back:backend/reports/models.py:7-22`, `mikairo-back:backend/habits/models.py:53-98`).
- [VERIFIED] Onboarding funnel marker: `User.onboarding_completed_at`.
- [VERIFIED] **No analytics SDK in the app** (front): no GA, PostHog, Sentry, Mixpanel, Segment, Hotjar or Clarity in `mikairo-front` src, `index.html` or `package.json`. Policy: "No analytics, advertising or profiling third parties in the app" (`mikairo-docs:docs/privacy/privacy-requirements.md:36`).
- [VERIFIED] Landing: GA4 via gtag, loaded only after cookie consent, `anonymize_ip: true`; events `waitlist_click` (param `location`), `founder_portfolio_click`, `contact_click` (`channel`), `language_change` (`from`, `to`, `location`) (`mikairo-page:src/scripts/analytics.ts:26-63`, `mikairo-page:src/scripts/events.ts:5-25`). GA4 id via `PUBLIC_ANALYTICS_ID` (empty disables).
- [VERIFIED] Lead capture: external Google Form (`PUBLIC_WAITLIST_URL`) and a WhatsApp link (`CONTACT_WHATSAPP`); no lead data stored by Mikairo (`mikairo-page:README.md:21-22`, `mikairo-page:.env.example`).
- [PENDING] Whether the GA4 property is configured in production and who owns the waitlist Google Form responses (outside the repo).

## 11. Payment provider integrations

- [VERIFIED] None (section 7). No provider SDK, keys, env vars or callback routes.
- [VERIFIED] The only third-party integrations: Google OAuth sign-in, Google Calendar read-only (`calendar.readonly`), Brevo transactional email via anymail (`mikairo-back:backend/config/settings/base.py:200-213,296-302,345-348`).

## 12. Webhooks and events

- [VERIFIED] **No inbound webhooks.** No webhook route, signature verification or provider callback exists other than OAuth redirect callbacks (`/auth/accounts/google/login/callback/`, `/integrations/google-calendar/callback`) (`mikairo-back:contract/openapi.yaml:516,3168`).
- [VERIFIED] **No outbound webhooks or event bus.** In-app `Notification` rows (`type` in `milestone|habit_consolidated|weekly_report|calendar_sync_error|calendar_link_broken`, ids-only `payload`) are consumed only by the PWA (`mikairo-back:backend/notifications/models.py:8-20`, `mikairo-back:backend/core/enums.py:58-63`).
- [VERIFIED] Reusable idempotency primitive: `core.idempotency.idempotent(scope)` requires `Idempotency-Key` (8 to 64 chars), stores `IdempotencyRecord(user, scope, key, request_hash, response_status, response_body)`, replays same-hash requests, rejects reused keys with a different body, TTL 24 h (`mikairo-back:backend/core/idempotency.py:21-97`, `mikairo-back:backend/core/models.py:138-156`). It is user-scoped (FK to user), so it cannot be used as-is for a service principal.
- [VERIFIED] Offline sync has its own replay-safe protocol (`change_seq` watermark, tombstones) (`mikairo-back:backend/core/models.py:51-101,159-174`).

## 13. Scheduled jobs and async processing

- [VERIFIED] Celery worker + beat (`celery -A config ...`), broker/results on Redis, `acks_late`, hard limit 15 min (`mikairo-back:backend/config/settings/base.py:304-313`, `mikairo-back:deploy/compose.yml:86-104`).
- [VERIFIED] Beat schedule (`mikairo-back:backend/config/settings/base.py:314-335`), all UTC:
  - `purge-deleted-accounts` daily 03:00 -> `accounts.tasks.purge_deleted_accounts`
  - `enqueue-period-evaluations` hourly at :05 -> `tracking.tasks.enqueue_period_evaluations` (fans out `evaluate_user_periods`, which can queue `reports.tasks.generate_weekly_report`)
  - `enqueue-calendar-syncs` every 15 min -> `integrations.tasks.enqueue_calendar_syncs`
  - `purge-tombstones` daily 04:00
  - `cleanup-expired` daily 04:30 (idempotency records + registered cleaners)
- [VERIFIED] On-demand tasks: `build_data_export`, `generate_weekly_report`, `sync_calendar_connection`, `rotate_token_encryption` (`mikairo-back:backend/accounts/tasks.py`, `mikairo-back:backend/reports/tasks.py:10-11`, `mikairo-back:backend/integrations/tasks.py:13-32`).
- [INFERRED] `CELERY_BEAT_SCHEDULER` is set to the django-celery-beat `DatabaseScheduler` while the compose command passes `--schedule /tmp/celerybeat-schedule` (a file-scheduler option); the static `CELERY_BEAT_SCHEDULE` should still be synced into the DB scheduler. Runtime behavior is PENDING verification.
- [VERIFIED] VPS cron (`deploy/scripts/install-cron.sh`): daily encrypted backup, certificate renewal, daily status email, weekly Cloudflare IP ranges (`mikairo-back:docs/deployment.md:27-32`).
- [VERIFIED] GitHub Actions schedules: `promote-dev-to-stg.yml` daily 10:00 UTC, `delete-merged-branches.yml` 04:30 and 16:30 UTC (`mikairo-back:.github/workflows/promote-dev-to-stg.yml:8`, `delete-merged-branches.yml:7`).

## 14. Infrastructure and deployment

- [VERIFIED] One Hostinger VPS hosting two Compose projects (stg and prod), services `proxy` (nginx 1.27), `front` (PWA image), `api` (gunicorn), `worker`, `beat`, `migrate`, `db` (postgres:16-alpine), `redis` (7-alpine, AOF), `certbot` (`mikairo-back:deploy/compose.yml`, `mikairo-docs:docs/adr/0007-vps-hostinger-docker-compose.md`). PWA and API share one origin (`APP_DOMAIN`).
- [VERIFIED] Proxy modes: TLS on the VPS or `behind-edge` (shared edge proxy terminates TLS; real IP only trusted from `EDGE_SUBNET`) (`mikairo-back:deploy/nginx/templates/20-edge.conf.template:1-28`). Cloudflare DNS/proxy (`mikairo-docs:docs/VARIABLES.md:39`).
- [VERIFIED] CI/CD: `ci.yml` (shared Django CI, mypy, pytest with Postgres/Redis, coverage gate, deploy-script tests, pip-audit + bandit, gitleaks); `cd-staging.yml` (push to `stg`) and `cd-production.yml` (push to `main`) publish to GHCR via `lumina-w/agents/.github/workflows/shared-cd-docker-publish.yml@v4` and deploy by SSH with `deploy-vps.yml` (detached checkout of the building SHA, deploy by image digest). Front deploys through `deploy-front-vps.yml` / `deploy-on-dispatch.yml`.
- [VERIFIED] Environments: local, test/ci, production (staging uses production settings with different env values) (`mikairo-back:backend/config/settings/production.py:1`).
- [VERIFIED] Backend env var names (`mikairo-back:.env.example`, `mikairo-back:deploy/env.example`): `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, `APP_NAME`, `APP_URL`, `ADMIN_URL_PATH`, `DATABASE_URL` / `DB_NAME` / `DB_USER` / `DB_PASSWORD` / `DB_HOST` / `DB_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `AUDIT_HASH_KEY`, `CALENDAR_TOKEN_KEYS`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET`, `GOOGLE_CALENDAR_REDIRECT_URI`, `BREVO_API_KEY`, `EMAIL_BACKEND`, `EMAIL_FROM_ADDRESS`, `EMAIL_FROM_NAME`, `SUPPORT_EMAIL`, `API_RATE_LIMITS`, `REAUTH_MAX_AGE_SECONDS`, `ACCOUNT_DELETION_GRACE_DAYS`, `EXPORT_STORAGE_PATH`, `EXPORT_LINK_TTL_HOURS`, `IMPORT_TTL_HOURS`, `PRIVACY_POLICY_VERSION`, `TOMBSTONE_RETENTION_DAYS`, `COINS_PER_MINIMUM`, `COINS_PER_TARGET`, `STREAK_FREEZE_*`, `AT_RISK_ELAPSED_RATIO`, `LOG_LEVEL`, `SECURE_SSL_REDIRECT`, `SECURE_HSTS_SECONDS`; deploy-only: `APP_DOMAIN`, `ACME_EMAIL`, `API_IMAGE_REPOSITORY`, `FRONT_IMAGE_REPOSITORY`, `KAIRO_COMPOSE_PROJECT`, `PROXY_MODE`, `PROXY_HTTP_PORT`, `PROXY_HTTPS_PORT`, `EDGE_NETWORK`, `EDGE_SUBNET`, `EDGE_ALIAS`, `GUNICORN_WORKERS`, `CELERY_CONCURRENCY`, `BACKUP_*`, `STATUS_*`.
- [VERIFIED] Front env (public only): `VITE_APP_NAME`, `VITE_API_BASE_URL`, `VITE_DEFAULT_LANGUAGE`, `VITE_SUPPORT_EMAIL`, `VITE_PRIVACY_POLICY_URL`, `VITE_MOCKS`, `VITE_DEV_API_PROXY` (`mikairo-front:.env.example`). Landing: `PUBLIC_APP_NAME`, `PUBLIC_SITE_URL`, `PUBLIC_APP_URL`, `PUBLIC_SUPPORT_EMAIL`, `PUBLIC_WAITLIST_URL`, `PUBLIC_ANALYTICS_ID`, `CONTACT_WHATSAPP` (`mikairo-page:.env.example`).
- [VERIFIED] Monitoring: daily status email script and an external free-tier uptime monitor on `/api/v1/health` configured outside the repo (`mikairo-back:docs/deployment.md:210-216`). No error tracking (no Sentry) in code.
- [PENDING] Real VPS state, which environments are live, and GitHub environment secrets.

## 15. Existing security controls

- [VERIFIED] CORS: explicit `CORS_ALLOWED_ORIGINS` (required in production), credentials allowed, only `/api/.*`, allow-listed headers incl. `idempotency-key` (`mikairo-back:backend/config/settings/base.py:137-147`, `production.py:24`).
- [VERIFIED] CSRF: enforced for session-authenticated unsafe methods; token via `GET /api/v1/auth/csrf`; `CSRF_TRUSTED_ORIGINS` required in production (`mikairo-back:backend/config/settings/base.py:131-135`).
- [VERIFIED] Throttling: DRF `anon` 60/min, `user` 600/min, scoped `sync`, `calendar_sync`, `calendar_connect`, `export` (2/day), `import`, `purchase`, `account_delete`, `account_restore`; overridable via `API_RATE_LIMITS`; `NUM_PROXIES=1` (`mikairo-back:backend/config/settings/base.py:250-272`). nginx `limit_req` zones for auth (10r/m), sync, api (10r/s) (`mikairo-back:deploy/nginx/templates/00-common.conf.template:5-7`). allauth login/signup/reset limits and progressive lockout.
- [VERIFIED] Headers: HSTS 1y preload, SSL redirect, nosniff, Referrer-Policy, COOP same-origin, `X-Frame-Options: DENY`, admin CSP, `Cache-Control: no-store` on authenticated API responses, strict CSP for the PWA in nginx (`mikairo-back:backend/config/settings/production.py:8-13`, `base.py:371-379`, `mikairo-back:backend/core/middleware.py:28-43`, `kairo-locations.inc.template:53`).
- [VERIFIED] Fail-closed production settings for `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `CORS_ALLOWED_ORIGINS`, `AUDIT_HASH_KEY`, `ADMIN_URL_PATH`, `CALENDAR_TOKEN_KEYS` (`mikairo-back:backend/config/settings/production.py:21-27`).
- [VERIFIED] Secrets at rest: OAuth calendar tokens encrypted with MultiFernet (`CALENDAR_TOKEN_KEYS`, rotation task) (`mikairo-back:backend/core/crypto.py`, `mikairo-back:backend/integrations/models.py:24-52`).
- [VERIFIED] Logging: JSON logs with `ScrubFilter` redacting keys matching `pass|token|secret|cookie|session|authorization|csrf|email|title|note|key` and masking emails (`mikairo-back:backend/core/logging.py:9-29`).
- [VERIFIED] Supply chain: pinned requirements, pip-audit and bandit blocking, gitleaks on PRs, Dependabot (`mikairo-back:.github/workflows/ci.yml`, `.github/dependabot.yml`).
- [VERIFIED] No committed `.env`, `.sqlite3`, key or certificate files found in `git ls-tree` of mikairo-back origin/main.

## 16. Commercial data available for tracking

| Metric / datum | Source (model.field) | Availability |
|---|---|---|
| User id (stable external key) | `accounts.User.id` (UUID) | VERIFIED |
| Signup date | `User.created_at` (allauth `user_signed_up` signal exists) | VERIFIED |
| Email verified | `User.email_verified` | VERIFIED |
| Signup method (email vs Google) | allauth `SocialAccount` existence; `has_password` in `/me` serializer | VERIFIED (derivable) |
| Onboarding completed | `User.onboarding_completed_at` | VERIFIED |
| Locale / timezone (segmentation) | `User.locale`, `User.timezone` | VERIFIED |
| Last login | `User.last_login` | VERIFIED |
| Login history / failed logins | `core.AuditLog` (`action`, `created_at`) | VERIFIED |
| Last activity (session) | allauth `UserSession` (activity tracking on) | INFERRED (allauth model fields not inspected in repo) |
| Active usage (DAU/WAU/MAU) | `tracking.HabitLog.created_at`/`local_date`, `focus.FocusSession.started_at` | VERIFIED (derivable by aggregate) |
| Feature adoption | counts of `Habit`, `Category`, `CalendarConnection` (`status`), `FocusSession`, `ImportJob`, `DataExport` | VERIFIED (derivable) |
| Engagement quality | `Habit.current_streak`, `best_streak`, `PeriodResult.met_minimum/met_target`, `Milestone` | VERIFIED |
| Gamification economy | `CoinTransaction.amount/reason`, `User.coin_balance`, `StreakFreeze.status` | VERIFIED (virtual currency, not revenue) |
| Churn signal (voluntary) | `User.deleted_at`, `User.purge_after`, `AuditLog` `account_delete` / `account_restore` | VERIFIED, but lost at purge (only HMAC `user_ref` remains) |
| Consent state | `User.privacy_policy_version`, `privacy_accepted_at`, `sensitive_data_consent_at` | VERIFIED |
| Organization / tenant | none | MISSING |
| Plan / tier | none | MISSING |
| Subscription status | none | MISSING |
| Trial start/end | none | MISSING |
| Payments / invoices / MRR / revenue | none | MISSING |
| Payment provider customer id | none | MISSING |
| Acquisition source / UTM / referrer | none in app; landing GA4 only (aggregate, consent-gated) | MISSING in app |
| Waitlist leads | external Google Form (outside repos) | MISSING (PENDING: form owner) |

## 17. Sensitive data that must stay isolated

- [VERIFIED] **Health-sensitive domain data**: habit titles, descriptions, values, relapses (`negative_status`), notes, categories, focus notes (`mikairo-docs:docs/privacy/privacy-requirements.md:27`; models in `habits`, `tracking`, `focus`, `categories`). Must never leave Mikairo through the integration; only counts/aggregates.
- [VERIFIED] PII: `User.email`, `display_name`, `timezone`; `CalendarConnection.account_email`; calendar event titles (`CalendarEventSeries.title`, `CalendarEventInstance.title`); allauth `UserSession` IP and user agent; `DataExport.file_path` and the export files.
- [VERIFIED] Secrets/tokens: `CalendarConnection.access_token` / `refresh_token` (Fernet ciphertext), `CalendarSource.sync_token`, Django sessions, allauth email confirmation and reset keys, `IdempotencyRecord.response_body` (may echo user data).
- [VERIFIED] Audit hashes: `AuditLog.ip_hash`, `user_agent_hash`, `user_ref` (HMAC with `AUDIT_HASH_KEY`); safe to export only as-is, never with the key.
- [VERIFIED] Legal constraint: processors are enumerated in the privacy requirements (Hostinger, Brevo, Google...) (`mikairo-docs:docs/privacy/privacy-requirements.md:16`), and "No analytics ... or profiling third parties in the app" (`:36`). Sending even per-user metadata to Lumina OS (same legal entity) is a new purpose that should be reflected in the privacy policy.

## 18. Risks, vulnerabilities and limitations relevant to integration

| ID | Severity | Finding | Reference | Why it matters |
|---|---|---|---|---|
| R-1 | High | No commercial model (plans, subscriptions, trials, payments) exists; Mikairo cannot supply revenue, MRR, trial or subscription churn data | section 7 | Lumina OS schema must treat Mikairo as "free users only" until Phase 3; any billing integration must be designed fresh (ideally to the Lumina OS standard from day one) |
| R-2 | High | No machine-to-machine auth mechanism: only end-user session + CSRF; every endpoint is user-scoped | `mikairo-back:backend/config/settings/base.py:240-242`, `core/permissions.py:23-35` | A service principal, credential storage, scoping and a separate internal URL namespace must be built; reusing public endpoints is impossible and undesirable |
| R-3 | High | Habit and focus data are health-sensitive under Law 1581 / GDPR art. 9 | `mikairo-docs:docs/privacy/privacy-requirements.md:27` | Integration payloads must be strictly aggregate/metadata; a field allow-list and contract test are required to prevent leakage |
| R-4 | Medium | Hard purge after 7-day grace deletes the user; only an HMAC `user_ref` survives in `AuditLog` | `mikairo-back:backend/accounts/services/deletion.py:74-80` | Lumina OS must snapshot account lifecycle (created, deleted, purged) before purge, or churn history is unrecoverable; also must honour deletion (right to erasure) on its side |
| R-5 | Medium | No organization/tenant model; user = tenant | `mikairo-back:backend/accounts/models.py:55` | Cross-product "organization" in Lumina OS maps 1:1 to a Mikairo user; consistent identity key needed (UUID, never email) |
| R-6 | Medium | Privacy policy lists processors and forbids profiling third parties in the app; integration is a new processing purpose | `mikairo-docs:docs/privacy/privacy-requirements.md:16,36` | Legal review / policy update before go-live |
| R-7 | Medium | No error tracking and best-effort monitoring (single VPS, free uptime monitor) | `mikairo-back:docs/deployment.md:210-216`, ADR 0007 | An integration endpoint's failures would be silent; Lumina OS should treat Mikairo as eventually available and pull with retries |
| R-8 | Low | `IdempotencyRecord` and `idempotent()` are bound to a user FK | `mikairo-back:backend/core/models.py:138-156` | Pattern reusable, model not: a service-principal variant is needed for any write-back path |
| R-9 | Low | Old brand "Kairo" persists in identifiers and domains: `kairo_change_seq` sequence, Celery app name `kairo`, `kairo_account_restore` session key, `PROBLEM_BASE_URI = https://kairo.co/problems/`, contract `servers` `app.kairo.co` / `stg.kairo.co`, `KAIRO_COMPOSE_PROJECT`, compose projects `kairo-stg`/`kairo-prod`, nginx `kairo_*` zones, `.env.example` DB name, `PRODUCT_SLUG=kairo` and `PRODUCT_DOMAIN=kairo.co` in docs, `UNAUTHORIZED_EVENT='kairo:unauthorized'` and workflow `kairo-frontend-ci.yml` in front, `PUBLIC_SITE_URL` example and repo list in `.claude/shared-git-flow.md` in page | `mikairo-back:backend/core/models.py:19`, `backend/config/celery.py:9`, `backend/core/exceptions.py:18`, `contract/openapi.yaml:21-23`, `mikairo-docs:docs/VARIABLES.md:14,23-27`, `mikairo-front:src/shared/api/client.ts:10` | Naming in the integration (service ids, hostnames, problem `type` URIs) must be decided explicitly; problem type URIs are part of the contract |
| R-10 | Low | Docs drift: docs ROADMAP MVP items unchecked while back says every module is built; back `SECURITY.md` still says "no code yet"; page `SECURITY.md` describes a waitlist Vercel Function that does not exist (README says external Google Form) | `mikairo-docs:docs/ROADMAP.md:22-85`, `mikairo-back:CLAUDE.md` "Status", `mikairo-back:SECURITY.md` "Scope", `mikairo-page:SECURITY.md:21-33` vs `mikairo-page:README.md:21-22` | Code wins; launch status cannot be inferred from docs |
| R-11 | Low | Beat uses `DatabaseScheduler` setting with a file `--schedule` flag | `mikairo-back:backend/config/settings/base.py:313`, `deploy/compose.yml:98` | If an integration adds a periodic push/snapshot task, confirm which scheduler is authoritative |

## 19. Reusable vs new work

Reusable:

- [VERIFIED] **Contract-first pattern** (best candidate for the Lumina OS integration standard): OpenAPI 3.1 authored in the docs repo, vendored byte-identical with `SHA256SUMS` / `SOURCE.json`, structural contract test comparing drf-spectacular output to the file (`core/contract.py`, `core/tests/test_contract.py`), `CONTRACT_REQUIRE_COMPLETE` gate, `x-error-codes` / `x-throttle-scope` extensions, typed client generation in the front.
- [VERIFIED] RFC 9457 problem details with stable `code` (`core/errors.py`, `core/exceptions.py`).
- [VERIFIED] `core.registry` hooks (deletion, purge, export, cleaners): a natural place to emit lifecycle snapshots (e.g. "user deleted/purged") for Lumina OS.
- [VERIFIED] Idempotency decorator pattern, scoped throttles, JSON log scrubbing, HMAC hashing helper, MultiFernet for storing any outbound credential.
- [VERIFIED] Services/selectors layering: aggregate selectors (e.g. `reports/selectors/dashboard.py`) show how per-user aggregates are computed; a cross-user read-only selector layer can follow the same pattern.
- [VERIFIED] nginx location model and edge-proxy real-IP handling for adding a restricted internal location.

New work required:

- Service-to-service authentication (e.g. HMAC-signed requests or mTLS / scoped API key), a non-user `DEFAULT_AUTHENTICATION_CLASSES` entry limited to an internal namespace (e.g. `/internal/v1/` or `/api/internal/`), with its own throttle scope, audit action and nginx restriction.
- Read-only cross-user selectors returning only allow-listed fields: user id, created_at, email_verified, signup method, onboarding_completed_at, last_login, deleted_at/purge_after, aggregate activity counts per period. No domain content.
- Lifecycle snapshot or event feed so deletion/purge is captured before data disappears (and a delete propagation contract for Lumina OS).
- Contract file for the internal API in mikairo-docs + vendoring + contract test, following the existing pattern.
- Privacy policy / processor list update for the new purpose.
- Billing, plans, trials, subscriptions and provider webhooks (Phase 3) designed to the Lumina OS standard when built.

## 20. Open questions and access blockers

- [PENDING] Is Mikairo production live with real users? Needs: VPS/`kairo-prod` status or owner confirmation (docs and landing say not yet).
- [PENDING] Expected Phase 3 billing provider and timeline; whether Lumina OS should define the plan/subscription schema Mikairo will adopt.
- [PENDING] Who owns the waitlist Google Form responses and whether leads should flow into Lumina OS.
- [PENDING] GA4 property status for the landing (`PUBLIC_ANALYTICS_ID` set in Vercel?).
- [PENDING] Final domain decision after the rename (docs still declare `kairo.co`, `app.kairo.co` as Final).
- [PENDING] allauth `UserSession` exact fields and retention (third-party model, not in repo).
- [PENDING] Legal stance on sharing per-user (non-content) metadata with Lumina OS under the current privacy policy.

## Evidence index

- mikairo-back: `CLAUDE.md`, `SECURITY.md`, `backend/config/urls.py`, `backend/config/settings/base.py`, `backend/config/settings/production.py`, `backend/config/celery.py`, `backend/core/{models,authentication,permissions,throttling,middleware,audit,contract,views,idempotency,tasks,crypto,logging,enums}.py`, `backend/core/tests/test_contract.py`, `backend/accounts/{models,urls,signals,serializers,admin}.py`, `backend/accounts/services/deletion.py`, `backend/{gamification,notifications,imports,reports,focus,integrations,habits,tracking,categories}/models.py`, `backend/*/tasks.py`, `backend/requirements/base.txt`, `contract/{README.md,SHA256SUMS,openapi.yaml}`, `deploy/compose.yml`, `deploy/env.example`, `deploy/nginx/templates/*.template`, `docker-compose.yml`, `.env.example`, `.github/workflows/*.yml`, `docs/{architecture,security,deployment,environment}.md`.
- mikairo-front: `package.json`, `.env.example`, `contract/{SOURCE.json,openapi.yaml}`, `src/shared/api/client.ts`, `src/app/env/env.ts`, file tree.
- mikairo-page: `README.md`, `SECURITY.md`, `.env.example`, `src/scripts/analytics.ts`, `src/scripts/events.ts`, `.claude/CHECKPOINT.md`, file tree.
- mikairo-docs: `docs/ROADMAP.md`, `docs/VARIABLES.md`, `docs/architecture/backend-modules.md`, `docs/adr/0007-vps-hostinger-docker-compose.md`, `docs/privacy/privacy-requirements.md`, `docs/api/openapi.yaml` (checksum), monetization grep.
