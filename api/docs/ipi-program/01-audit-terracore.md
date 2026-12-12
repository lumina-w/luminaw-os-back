# TerraCore integration audit (read-only phase)

Audit date: 2026-12-01. Auditor scope: TerraCore backend, SPA frontend, landing page and docs site. All code statements refer to `origin/main` unless labelled otherwise. Paths in `terracore-back` are relative to the repo root (`backend/...`).

## 1. Summary

- TerraCore is a Django 6.0 + DRF monolith (`backend/`) with Celery (Redis broker), a separate APScheduler process, PostgreSQL 16, nginx and a React SPA, all on one Docker Compose stack on a Hostinger VPS; the landing is Astro on Vercel. [VERIFIED] `terracore-back:backend/docker-compose.prod.yml`, `terracore-back:docs/DEPLOYMENT.md`, `terracore-page:vercel.json`.
- Tenancy is row-level (shared schema): `core.Tenant` is the organization and the paying customer; `accounts.User` has a nullable FK to it and a `role` (`admin`/`operator`/`readonly`). There is no separate "customer" or "account" entity and no contact email on the tenant. [VERIFIED] `backend/core/models.py:13-110`, `backend/accounts/models.py:61-111`.
- The subscription is not a model: it is a set of fields on `Tenant` (`plan`, `billing_status` in `trial|active|past_due|cancelled`, `trial_ends_at`, `next_billing_date`, `cancellation_requested_at`, `cancellation_effective_at`). There is no plan catalogue table, no subscription history and no invoice model. [VERIFIED] `backend/core/models.py:27-79`.
- Payments go through Wompi (Colombia) using card tokenization in the browser, a stored Wompi payment source, and server-side recurring charges every 30 days driven by Celery Beat. `billing.Payment` stores amount in COP cents, status `pending|approved|declined|error`, period dates and a snapshot of the referral code. [VERIFIED] `backend/billing/models.py`, `backend/billing/services.py`, `backend/billing/wompi_service.py`.
- Wompi webhook verification is solid (SHA256 checksum over event properties + timestamp + events secret, constant-time compare, 300 s replay window, idempotent state application under row locks, 10-minute polling fallback). Events are not persisted and the charged amount is not cross-checked. [VERIFIED] `backend/billing/wompi_service.py:299-409`, `backend/billing/services.py:875-960`.
- Auth is JWT only (SimpleJWT, 24 h access, 180 d rotating refresh in an HttpOnly cookie) plus Django sessions for the internal admin (`/lw-console/`) and a read-only ops panel (`/console/`), both IP-restricted at nginx. There is **no service-to-service, API-key or HMAC mechanism** for inbound machine clients. [VERIFIED] `backend/config/settings/base.py:122-200`, `backend/nginx/nginx.prod.conf:204-240`.
- Commercial data that exists: tenant signup date, plan, billing status, trial end, next billing date, cancellation dates, referral code, per-user `last_login`, payments with status and period, license redemptions, audit events. Missing: plan/status change history, MRR history, churn reason, acquisition source beyond referral code, invoices, refunds, taxes, product usage metering. [VERIFIED/MISSING, see section 16]
- Existing internal ops panel (`console` app) already computes per-tenant counts and an "MRR" figure, but the MRR multiplies list price by **all** tenants of a plan regardless of billing status. [VERIFIED] `backend/console/views.py:28-42`.
- Main integration risks: no M2M auth primitive to reuse, `Payment` rows cascade-delete with the tenant, trial/subscription state duplicated on `User`, license-based plans produce no payment record, and the admin/console IP allowlist relies on private ranges that include the Docker network. [VERIFIED/INFERRED, see section 18]

## 2. Repositories and scope audited

| Repo | Ref audited | Short SHA | What it is |
|---|---|---|---|
| `terracore-back` | `origin/main` | `fcf19d9` | Django/DRF API, Celery, APScheduler, nginx confs, compose files, ops scripts, CI/CD |
| `terracore-front` | `origin/main` | `c7a1f9a` | Vite + React 19 SPA (PWA, offline sync with Dexie), served at `app.terracoreapp.co` |
| `terracore-page` | `origin/main` | `8fb1143` | Astro marketing landing on Vercel (`terracoreapp.co`) |
| `terracore-docs` | `origin/main` | `3586bb9` | End-user guide (Astro MDX) plus internal product/ops docs |

Notes:
- `origin/dev` heads: back `470c949`, front `1013805`, page `3091ba0`, docs `f81a132`. `git diff origin/main origin/dev` shows **no changes** in `backend/billing`, `backend/core`, `backend/accounts`, `backend/config`, `backend/console`. [VERIFIED]
- Local working tree of `terracore-back` is on `dev` (`4ef0bae`) with untracked `.claude/*` folders; not audited.
- Other worktrees exist and were not audited: `terracore-back-redis` (`feature/app-features`) and six under `terracore-back/.claude/worktrees/` (fix/test branches, including `fix/nginx-behind-shared-edge`). [VERIFIED] `git worktree list`.

## 3. Stack and backend architecture

- Python 3.14 (`backend/Dockerfile.prod`, `FROM python:3.14-slim`), Django 6.0.8, DRF 3.18.2, SimpleJWT 5.5.1, drf-spectacular 0.30.0, Celery 5.6.3, django-celery-beat 2.9.0, django-celery-results 2.6.0, django-apscheduler 0.7.0, gunicorn 26.2.0, psycopg2. [VERIFIED] `backend/requirements/base.txt`.
- Django apps: `core`, `accounts`, `animals`, `crops`, `inventory`, `production`, `health`, `dashboard`, `finance`, `facilities`, `billing`, `notifications`, `exports`, `sync`, `console`. [VERIFIED] `backend/config/settings/base.py:17-47`.
- Middleware chain (order matters for integration): `AuditContextMiddleware` (captures client IP) then `TenantMiddleware` (resolves `request.tenant` from the JWT, 401/403 fail-closed) then `TrialExpiredMiddleware` (blocks writes for `past_due`, `cancelled` or expired trial). [VERIFIED] `backend/config/settings/base.py:49-63`, `backend/core/middleware.py`.
- Services in production compose: `db` (postgres:16-alpine), `web` (gunicorn), `scheduler` (`manage.py runscheduler`, APScheduler), `nginx`, `front`, `redis` (redis:7-alpine), `celery` (worker, queues `celery,default`), `celery-beat` (DatabaseScheduler). [VERIFIED] `backend/docker-compose.prod.yml:28-150`.
- Settings modules: `base`, `local`, `ci`, `test`, `staging`, `production`. Timezone `America/Bogota`, `USE_TZ=True`, language `es-co`. [VERIFIED] `backend/config/settings/`.
- Shared Redis cache backs DRF throttling counters with a JSON serializer; production refuses to start without it (`require_shared_cache`). [VERIFIED] `backend/config/settings/base.py:395-410`, `backend/config/settings/production.py:54-55`.
- Offline-first: domain models carry `updated_at`, `deleted_at`, `version` (`core/mixins.py:SyncFieldsMixin`) and `/api/v1/sync/` provides cursor-based pull and push. [VERIFIED] `backend/core/mixins.py:17-30`, `backend/sync/views.py`.

## 4. API structure, organization and versioning

Root URL conf: `backend/config/urls.py:82-106`. Versioning is a single URL prefix `api/v1/`; no header or namespace versioning, no v2. [VERIFIED]

| Prefix | Source | Auth | Notes |
|---|---|---|---|
| `/api/v1/auth/` | `accounts/urls.py` | mixed | `login/`, `register/`, `refresh/`, `logout/`, `confirm-email/`, `resend-confirmation/`, `google/`, `forgot-password/`, `reset-password/`, `login-locations/`, `users/`, `users/me/`, `users/me/avatar/`, `users/me/change-password/`, `users/me/accept-terms/`, `users/<uuid>/`, `users/<uuid>/reset-password/`, `verification/`, `companies/` |
| `/api/v1/billing/` | `billing/urls.py:14-21` | JWT, `webhook/` public | `status/` (GET all roles, PATCH admin), `activate/`, `payment-method/`, `referral/`, `payments/`, `cancel/` (POST/DELETE), `webhook/` |
| `/api/v1/finance/`, `/facilities/`, `/sync/`, `/notifications/`, `/exports/`, `/dashboard/` | per-app `urls.py` | JWT | Domain (farm) data |
| `/api/v1/` router | `config/api_router.py` | JWT | `animals`, `crops`, `inventory/{supplies,tools,tool-maintenances,movements}`, `production/{batches,movements}`, `health/vaccines` |
| `/api/v1/health/` | `health/views.HealthCheckView` | public | Liveness for container healthcheck |
| `/api/v1/waitlist/` | inline view `config/urls.py:31-79` | public, `csrf_exempt` | Forwards an email to Brevo; no caller found in front or landing [INFERRED orphan] |
| `/api/v1/schema/`, `/docs/`, `/redoc/` | drf-spectacular | `IsAdminUser` | OpenAPI 3 generated; staff only (`SERVE_PERMISSIONS`, `base.py:167`) |
| `/lw-console/` | Django admin | session, staff | nginx allows only loopback/private ranges |
| `/console/` | `console/urls.py` | session, superuser or group `ops_console` | Read-only tenant list/detail with MRR estimate |

- OpenAPI: drf-spectacular, `SCHEMA_PATH_PREFIX=/api/v1`, title "TerraCore API", version `1.0.0`. [VERIFIED] `backend/config/settings/base.py:159-176`.
- Error contract: `{"detail": ...}` via `core.exception_handler`. [VERIFIED] `backend/config/urls.py:20-21`.
- Pagination: `FlexiblePageNumberPagination`, `PAGE_SIZE=50`. [VERIFIED] `base.py:122-130`.
- There is no internal/partner API surface; every non-public endpoint is user- and tenant-scoped by the JWT. [VERIFIED]

## 5. Authentication and authorization

- **User auth**: email + password (`LoginView`, `TokenObtainPairView`) and Google OAuth (`GoogleOAuthView`, audience checked against `GOOGLE_OAUTH_ALLOWED_CLIENT_IDS`). [VERIFIED] `backend/accounts/views.py:72-391`, `backend/config/settings/base.py:425-437`.
- **Tokens**: SimpleJWT, access 24 h, refresh 180 d, rotation + blacklist, `UPDATE_LAST_LOGIN=True`. Custom claims `tenant_id`, `role`, `session_version`. [VERIFIED] `base.py:191-200`, `accounts/serializers.py:51-60`.
- **Refresh transport**: HttpOnly cookie `tc_refresh`, path `/api/v1/auth/`, `SameSite=Strict`, plus mandatory custom header `X-TerraCore-Auth: 1` for cookie-based refresh/logout (CSRF defence). [VERIFIED] `backend/accounts/cookies.py`, `base.py:181-189`.
- **Access token storage on the client**: `localStorage` key `tc_access`. [VERIFIED] `terracore-front:src/services/auth.ts:208-217`.
- **Session invalidation**: `User.session_version` bumped on password change; tokens with an older claim are rejected both in DRF auth and in `TenantMiddleware`. [VERIFIED] `notifications/authentication.py:7-17`, `accounts/services.py:207-218`.
- **Tenant isolation**: `TenantMiddleware` re-resolves the user by `(user_id, tenant_id, is_active=True)` from the token; mismatches get 401 `token_not_valid`; inactive tenants get 403 `tenant_inactive` except an allowlist of paths. Views filter by `request.tenant` (e.g. `billing/views.py:361`); `TenantQuerySet.for_tenant` helper exists. [VERIFIED] `backend/core/middleware.py:12-161`, `backend/core/querysets.py`. Extensive isolation tests exist (`tests/test_tenant_isolation.py`, `test_facility_scope.py` etc.). [VERIFIED file presence]
- **Roles**: `IsAdminRole` (`role == "admin"`), `IsOperatorOrAbove`, `IsAdminOrOperator`, `IsSafeMethodOnly`; plan gating `IsSemillaOrAbove`, `IsProfessionalOrEnterprise`, `IsEnterprise`. Facility-level permissions via `UserFacilityPermission` and `User.facility_access_restricted`. [VERIFIED] `backend/core/permissions.py`.
- **Staff**: `is_staff` grants Django admin; `/console/` requires superuser or group `ops_console`. [VERIFIED] `backend/console/access.py`.
- **Service-to-service**: none. No API key model, no HMAC-signed inbound endpoint for internal callers, no mTLS, no client-credentials flow. Only inbound signed endpoints are third-party webhooks (Wompi, WhatsApp/Meta `X-Hub-Signature-256`). [VERIFIED] grep across `backend/`; `notifications/whatsapp.py:126-157`.

## 6. Users, customers and organizations model

| Concept | Model | Key fields | Notes |
|---|---|---|---|
| Organization / tenant / paying customer | `core.Tenant` (`tenants`) | `id` UUID, `name`, `nit` (unique, nullable), `plan`, `operation_type` (`ganadera`/`agricola`/`mixta`), `active`, `name_is_provisional`, `trial_ends_at`, `next_billing_date`, `billing_status`, `referral_code`, `cancellation_requested_at`, `cancellation_effective_at`, `created_at` | No email, phone, country or owner FK on the tenant [VERIFIED] `core/models.py:13-110` |
| Legal entity | `core.Company` (`companies`) | `tenant` FK, `owner` FK User, `nit`, `nombre_legal`, `direction`, `codigo_licencia` | [VERIFIED] `core/models.py:134-149` |
| User | `accounts.User` (`users`) | `id` UUID, `tenant` FK nullable, `email` unique, `full_name`, `role`, `is_active`, `is_staff`, `phone`, `position`, `documento_tipo`, `documento`, `avatar`, `created_at`, `date_joined`, `last_login` (Django), `trial_start_date`, `trial_end_date`, `trial_status` (`active`/`expired`), `subscription_status` (`active`/`inactive`/`cancelled`), `must_change_password`, `facility_access_restricted`, `session_version`, `terms_accepted_at`, `terms_versions` | [VERIFIED] `accounts/models.py:61-128` |
| Referral source | `core.ReferralCode` (`referral_codes`) | `code` unique uppercase, `name` (seller or channel), `is_active` | [VERIFIED] `core/models.py:113-131` |
| Identity verification | `accounts.VerificationRequest` | identity fields + private files, `status` `pending/approved/rejected` | [VERIFIED] `accounts/models.py:266-319` |
| Login geolocation | `accounts.LoginLocation` | coarse lat/long, consent | [VERIFIED] `accounts/models.py:180-196` |
| Sites | `facilities.Facility` | `tenant` FK, soft delete | [VERIFIED] `facilities/models.py:13-45` |

- The "customer contact" for billing is derived: the oldest active admin user of the tenant (`wompi_service._get_admin_email`). [VERIFIED] `billing/wompi_service.py:77-85`.
- Staff users have `tenant=NULL`. [VERIFIED] `core/middleware.py` docstring and `accounts/serializers.py:54`.
- Plan limits: users `semilla=5`, `profesional=10`; facilities `semilla=1`, `profesional=5`; enterprise unlimited. [VERIFIED] `core/plan_limits.py:17-18`.

## 7. Plans, subscriptions, payments and billing model

- **Plan enum** `Tenant.Plan`: `semilla`, `profesional`, `enterprise` (default `semilla`). [VERIFIED] `core/models.py:14-17`.
- **Prices** (hard-coded, COP cents): `semilla 250_000_000` (COP 2,500,000/month), `profesional 500_000_000`, `enterprise 1_000_000_000`; `CURRENCY="COP"`. [VERIFIED] `billing/wompi_service.py:22-28`. Landing shows Semilla COP 2,500,000 and Profesional COP 5,000,000; Enterprise "A la medida" (no price). [VERIFIED] `terracore-page:src/utils/constants.ts:56,91,120`.
- **Sellable plans**: env `SELLABLE_PLANS` (default `semilla`); enforced on license redemption. [VERIFIED] `config/settings/base.py:414`, `billing/services.py:170-180`.
- **Billing period**: 30 days (`PAID_PERIOD_DAYS`), not calendar months. [VERIFIED] `billing/services.py:22`.
- `billing.PaymentMethod` (`payment_methods`), one per tenant: `wompi_token`, `wompi_payment_source_id` (BigInt, nullable; null means not chargeable), `last_four`, `card_brand`, timestamps. [VERIFIED] `billing/models.py:40-66`.
- `billing.Payment` (`payments`): `id` UUID, `tenant` FK (**CASCADE**, line 77), `amount_in_cents` int, `status`, `wompi_transaction_id`, `wompi_reference` unique (`TC-<tenant_uuid>-<8 hex>`), `period_start`, `period_end`, `referral_code` snapshot, `created_at`, `updated_at`. No currency column (always COP), no fee, tax, refund or invoice number. [VERIFIED] `billing/models.py:69-103`, `billing/services.py:411`.
- `billing.LicenseCode` (`license_codes`): `code`, `plan`, `is_used`, `used_by` FK Tenant, `used_at`. Redeeming sets the plan and `billing_status="active"` with no trial, no expiry and no recurring charge. [VERIFIED] `billing/models.py:9-37`, `billing/services.py:180-250`.
- **Invoices**: none. **Plan change / upgrade flow in app**: none (only licenses or the admin). [VERIFIED] no model or view; `terracore-docs:docs/commercial.md:62` agrees.
- Note: `finance.Payment` (`finance_payments`) is unrelated farm bookkeeping (sales/expenses), not SaaS billing. [VERIFIED] `terracore-docs:docs/data-model-2026-10-04.md:53`.

## 8. Subscription states and lifecycle

`Tenant.billing_status` values: `trial` (default), `active`, `past_due`, `cancelled`. DB constraint `tenant_trial_has_end_date` enforces `trial_ends_at` when `trial`. [VERIFIED] `core/models.py:48-57,89-93`.

`billing.Payment.Status`: `pending`, `approved`, `declined`, `error`. Wompi statuses mapped: `APPROVED` to `approved`; `DECLINED`, `VOIDED`, `ERROR` to `declined`; stale `pending` older than 3 days to `error`. [VERIFIED] `billing/models.py:70-74`, `billing/services.py:29-32,546-580,875-960`.

Secondary state on `User`: `trial_status` (`active`, `expired`), `subscription_status` (`active`, `inactive`, `cancelled`). Updated only by the trial-notification command and license redemption. [VERIFIED] `accounts/models.py:75-82`, `core/management/commands/check_trial_notifications.py`, `billing/services.py:208`.

Transitions (all VERIFIED in `backend/billing/services.py` and `backend/billing/tasks.py`):

| From | Event | To | Reference |
|---|---|---|---|
| (new) | Register without license | `trial`, `trial_ends_at = now + 14 d` | `accounts/serializers.py:269`, `services.start_trial` |
| (new) / any | License redeemed | `active`, plan from license, trial and next billing cleared, cancellation cleared, `active=True` | `services.activate_license` |
| `trial` (expired, chargeable card) | `process_expired_trial` charge approved | `active`, `next_billing_date = today + 30` | `tasks.py:54-121`, `services.start_paid_period` |
| `trial` (expired, no card) | none | stays `trial`, writes blocked by middleware | `tasks.py:108-121`, `core/middleware.py:238-245` |
| `active`/`past_due` | `next_billing_date <= today`, charge approved | `active`, date +30 | `tasks.charge_monthly_subscriptions`, `charge_single_tenant` |
| any charge | declined / error / stale pending | `past_due`, retry next day | `services.mark_charge_failed` |
| `active` | admin deletes card, no license, no scheduled cancellation | `past_due` | `services.remove_payment_method` |
| any non-cancelled | `POST billing/cancel/` | same status + `cancellation_effective_at = today + 30` | `services.schedule_cancellation` |
| scheduled | `DELETE billing/cancel/` before effect | cancellation cleared | `services.revoke_cancellation` |
| scheduled | effective date reached (daily 03:00) | `cancelled`, `next_billing_date=None`, `active` left `True` (read-only) | `services.apply_cancellation`, `tasks.apply_scheduled_cancellations` |
| `cancelled` | late APPROVED | `active`, cancellation moved to end of paid period | `services.start_paid_period` |
| any | Staff sets `Tenant.active=False` in admin | 403 on almost all endpoints | `core/middleware.py:148-160` |

Read-only enforcement: `TrialExpiredMiddleware` blocks POST/PUT/PATCH/DELETE when `past_due`, `cancelled` or expired trial, except auth, billing and export-flow paths. [VERIFIED] `core/middleware.py:168-265`.

No history: transitions overwrite fields in place; only some carry an `AuditEvent` (`UPDATE Tenant` from operation type and referral). Status transitions from tasks write log lines, not audit rows. [VERIFIED] `billing/services.py` (no `log_action` calls on status changes), `billing/views.py:119,197`.

## 9. Free trials

- Length `TRIAL_DAYS = 14`, starts at registration, no card required. [VERIFIED] `core/models.py:10`, `billing/services.start_trial`.
- `Tenant.save` back-fills `trial_ends_at` for any `trial` tenant missing it. [VERIFIED] `core/models.py:98-106`.
- Trial is skipped when a license code is redeemed at signup. [VERIFIED] `accounts/serializers.py:235-269`.
- Same dates are duplicated on `User.trial_start_date`/`trial_end_date` (set at signup with the same instant). [VERIFIED] `accounts/serializers.py:283,622`.
- Notifications at 10 and 5 days before end and at expiry (in-app + WhatsApp when enabled), daily 04:00. [VERIFIED] `core/management/commands/check_trial_notifications.py`, `config/settings/base.py:356-362`.
- Conversion signal: first `approved` Payment after `trial`, or `trial_ends_at` cleared by `start_paid_period`. No explicit "converted_at" field. [INFERRED] from `services.start_paid_period` clearing `trial_ends_at`.
- `GET /api/v1/billing/status/` exposes `is_trial`, `trial_ends_at`, `trial_expired`, `days_remaining`. [VERIFIED] `billing/views.py:39-101`.

## 10. User activity tracking

- `User.last_login`: written on login (forced) and on any JWT-authenticated request or refresh, throttled to one write per ~15 minutes. Effectively "last seen". [VERIFIED] `notifications/authentication.py:19-28`, `accounts/services.py:165-205`.
- `core.AuditEvent` (`audit_events`): append-only (save/update/delete raise), fields `tenant`, `user`, `user_email`, `action`, `model_name`, `object_id`, `ip_address`, `detail` JSON, `created_at`; index `(tenant, -created_at)`. Actions observed: `CREATE`, `UPDATE`, `DELETE`, `LOGIN`, `LOGIN_FAILED`, `LOGIN_GOOGLE`, `LOGOUT`, `PASSWORD_CHANGE`, `PASSWORD_RESET`, `PASSWORD_RESET_LINK`, `EXPORT_CONSUME`. Also logged to logger `terracore.audit`. [VERIFIED] `core/models.py:152-195`, `core/audit.py:44-73`.
- `notifications.Notification`: in-app activity feed with ~60 typed events (`animal_created`, `trial_10_days`, `plan_changed`, ...). [VERIFIED] `notifications/models.py:9-70`.
- `accounts.LoginLocation`: coarse geolocation with consent. [VERIFIED].
- Frontend SPA: no analytics SDK (no GA, PostHog, Sentry, etc.). [VERIFIED] grep in `terracore-front:src`, `index.html`.
- Landing: Google Analytics 4 (`PUBLIC_GA_ID`, gtag) with `window.trackEvent` click events (`click_trial_hero`, `click_trial_footer`, `click_login`, `click_whatsapp_*`, `click_docs`, `click_video_demo`, `click_waitlist_support`, ...), plus Vercel Analytics and Speed Insights. [VERIFIED] `terracore-page:src/layouts/BaseLayout.astro:31,89-118`.
- No product usage metering model; the console states "No disponible: no existe modelo de uso todavía". [VERIFIED] `backend/console/views.py:65-68`.

## 11. Payment provider integrations

- Provider: **Wompi** (Bancolombia), REST via `requests`, base URL `WOMPI_BASE_URL` (default sandbox). [VERIFIED] `billing/wompi_service.py`, `config/settings/base.py:416-423`.
- Flow: (1) browser tokenizes the card with the public key and reads acceptance tokens (`terracore-front:src/lib/wompi.ts`); (2) `POST /api/v1/billing/payment-method/` (admin, throttled 10/hour) sends `wompi_token`, `last_four`, `card_brand`, `acceptance_token`, `accept_personal_auth`; (3) backend calls `POST /payment_sources` with the private key and stores only the source id if `AVAILABLE`; (4) Celery charges `POST /transactions` with `payment_source_id`, `recurrent: true`, integrity signature `sha256(reference+amount+currency+integrity_secret)`; (5) result via webhook or `GET /transactions/{id}` polling. [VERIFIED] `billing/views.py:212-285`, `billing/wompi_service.py:201-297`, `billing/services.py:710-872`.
- Stored locally: payment source id, card last four and brand, original token (not reused), payment reference/transaction id/status/amount/period. Not stored: PAN, CVV, expiry, provider event payloads, provider fees. [VERIFIED] `billing/models.py`.
- Card removal voids the Wompi payment source best-effort. [VERIFIED] `billing/services.py:296-347`.
- Fail-closed when keys are missing (`WompiIntegrationError`, log marker `BILLING_WOMPI_MISCONFIGURED`); provider error bodies are redacted in logs. [VERIFIED] `billing/wompi_service.py:37-118`.
- Double-charge detection logs `BILLING_DOUBLE_PAYMENT` for manual resolution; no automated refund. [VERIFIED] `billing/services.py:44,585-700`.
- Whether production uses real Wompi production keys and the configured events URL: [PENDING] needs VPS `.env` and Wompi dashboard. Internal docs claim production keys are set. `terracore-docs:docs/operations-2026-10-04.md:54`.

## 12. Webhooks and events

Inbound:
- `POST /api/v1/billing/webhook/` (`WompiWebhookView`, no auth, public path in middleware). Verification: body `signature.properties` resolved from `data`, concatenated with root `timestamp` and `WOMPI_EVENTS_SECRET`, SHA256, `hmac.compare_digest`, header `X-Event-Checksum` must match when present; rejects if secret missing. Replay window `WEBHOOK_MAX_AGE_SECONDS=300` (also drops Wompi's own retries by design; polling covers them). Only `transaction.updated` is processed; unknown reference returns 200. [VERIFIED] `billing/views.py:368-399`, `billing/wompi_service.py:299-409`.
- Idempotency: `apply_wompi_transaction` locks tenant then payment (`select_for_update`) and no-ops if the status is unchanged. No event-id dedup table and no persisted event log. [VERIFIED] `billing/services.py:875-960`.
- Gaps: amount and currency in the event are not compared with `Payment.amount_in_cents`; `environment` (`test`/`prod`) is not checked. [VERIFIED by absence] `billing/views.py:383-398`. The webhook endpoint has no `throttle_scope`. [VERIFIED].
- `POST/GET /api/v1/notifications/whatsapp/webhook/` (Meta): verify-token challenge and `X-Hub-Signature-256` HMAC, throttled 300/min. [VERIFIED] `notifications/views.py:495-520`, `notifications/whatsapp.py:126-157`.

Outbound:
- No outbound webhooks or event bus to other systems. Outbound calls: Wompi, Brevo contacts API (waitlist), WhatsApp Cloud API, Web Push, SMTP email, Google token validation. [VERIFIED] `config/urls.py:62-79`, `notifications/whatsapp.py`, `notifications/webpush.py`.
- GitHub `repository_dispatch` `front-image-updated` from front CI to back CD (deploy only). [VERIFIED] `.github/workflows/deploy-on-dispatch.yml`.

## 13. Scheduled jobs and async processing

Celery Beat (`DatabaseScheduler`, timezone America/Bogota), each with `expire_seconds` 12 h unless noted. [VERIFIED] `backend/config/settings/base.py:340-372`, `backend/billing/tasks.py`:

| Entry | Task | Schedule |
|---|---|---|
| `check-expired-trials` | `billing.tasks.check_expired_trials` then `process_expired_trial` per tenant | 01:00 daily |
| `charge-monthly-subscriptions` | `billing.tasks.charge_monthly_subscriptions` then `charge_single_tenant` (`acks_late`) | 02:00 daily |
| `apply-scheduled-cancellations` | `billing.tasks.apply_scheduled_cancellations` | 03:00 daily |
| `check-trial-notifications` | `billing.tasks.check_trial_notifications` (wraps management command) | 04:00 daily |
| `poll-pending-payments` | `billing.tasks.poll_pending_payments` (batch 100) | every 10 min, expiry 10 min |

Other async:
- `notifications.tasks.send_whatsapp_notification` on Celery. [VERIFIED] `notifications/tasks.py`.
- APScheduler process (`scheduler` container, `manage.py runscheduler`): `vacuna_hoy` 22:00, `vacuna_vencida` 00:01, `stock_critico` 08:00, notification cleanup 03:00, job history cleanup Monday 00:00. [VERIFIED] `notifications/management/commands/runscheduler.py:75-125`.
- Host cron: `ops/install-cron.sh` installs daily 02:00 backups (`backup-all.sh`: Postgres + media, optional rclone offsite). [VERIFIED] `ops/install-cron.sh`.
- GitHub Actions schedules: CodeQL and Security weekly (Mon 06:00), `promote-dev-to-stg` daily 10:00, `delete-merged-branches` twice daily. [VERIFIED] `.github/workflows/*.yml`.

## 14. Infrastructure and deployment

- Hosting: one Hostinger KVM VPS (Ubuntu 24), shared with other projects, Docker Compose projects `terracore-prod` and `terracore-stg`, separate env files, networks and volumes. Production behind Cloudflare (nginx trusts `CF-Connecting-IP` only from Cloudflare ranges). [VERIFIED] `docs/DEPLOYMENT.md`, `backend/nginx/nginx.prod.conf:16-30`. Note: `docs/DEPLOYMENT.md` and `terracore-docs:docs/operations-2026-10-04.md` commit the VPS public IP address (value not reproduced here).
- Domains: `app.terracoreapp.co` (SPA + API same origin), `terracoreapp.co` (landing, Vercel), `stg.terracoreapp.co` (staging). [VERIFIED] `config/settings/production.py:10-25`.
- Images: `ghcr.io/lumina-w/terracore-back@<digest>`, `ghcr.io/lumina-w/terracore-front@<digest>`; pinned by digest in `.env`. [VERIFIED] `docker-compose.prod.yml:25,109`.
- CI/CD: `ci.yml` (PR), `cd-staging.yml` (push `stg`), `cd-production.yml` (push `main`: pytest, build, Trivy scan, push GHCR, SSH deploy via `appleboy/ssh-action@master`), `deploy-on-dispatch.yml` (self-hosted runner on VPS), `validate-pr-base.yml`, `automerge-dev.yml`, `commit-lint.yml`, `pr-title.yml`, `claude.yml`. [VERIFIED] `.github/workflows/`.
- Environments: dev (local), stg, prod; flow `dev -> stg -> main`. [VERIFIED] workflows and `.claude/shared-git-flow.md`.
- Env var names (backend `.env.example`): `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, `ALLOWED_HOSTS_EXTRA`, `CSRF_EXTRA_TRUSTED_ORIGINS`, `DJANGO_SETTINGS_MODULE`, `GUNICORN_WORKERS`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `EMAIL_*`, `DEFAULT_FROM_EMAIL`, `FRONTEND_URL`, `FRONT_IMAGE_TAG`, `BACK_IMAGE_TAG`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_ALLOWED_CLIENT_IDS`, `BREVO_API_KEY`, `BREVO_LIST_ID`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`, `SELLABLE_PLANS`, `WOMPI_PUBLIC_KEY`, `WOMPI_PRIVATE_KEY`, `WOMPI_EVENTS_SECRET`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_BASE_URL`, `BACKUP_OFFSITE_ENABLED`, `BACKUP_RCLONE_REMOTE`, `BACKUP_RCLONE_PATH`, `WHATSAPP_*` (7), `WEBPUSH_*` (5), `REFRESH_COOKIE_SECURE`; also read: `CACHE_URL`, `PRIVATE_MEDIA_ROOT`. Front: `VITE_API_URL`, `VITE_GOOGLE_OAUTH_CLIENT_ID`, `VITE_WOMPI_PUBLIC_KEY`, `VITE_WOMPI_BASE_URL`. Landing: `PUBLIC_GA_ID`. [VERIFIED]

## 15. Existing security controls

- HTTPS/HSTS preload, SSL redirect, secure cookies, nosniff (Django prod settings + nginx headers); CSP on SPA allowing Wompi and Google; `X-Frame-Options: DENY`; `Referrer-Policy: no-referrer`. [VERIFIED] `config/settings/production.py:27-36`, `nginx.prod.conf:98-104`.
- CORS: allowlist `https://app.terracoreapp.co`, `https://terracoreapp.co`, credentials allowed; extra header `x-terracore-auth`. [VERIFIED] `production.py:43-47`, `base.py:181`.
- CSRF: Django middleware on; `CSRF_TRUSTED_ORIGINS` explicit; refresh cookie `SameSite=Strict` + custom header. `waitlist` is `csrf_exempt`. [VERIFIED].
- Rate limiting: DRF `ScopedRateThrottle` with Redis counters (scopes `auth_*`, `billing_*`, `sync`, `export`, `whatsapp_webhook`, ...), fail-closed if Redis down; nginx `limit_req` on login (5/min), refresh (10/min), public auth (20/min). [VERIFIED] `base.py:131-152`, `nginx.prod.conf:61-64,154-185`.
- Admin hardening: `/admin/` returns 404; `/lw-console/` and `/console/` restricted to loopback and RFC1918 ranges (SSH tunnel). API docs require `is_staff`. [VERIFIED] `nginx.prod.conf:148-240`, `base.py:167`.
- Password validators, password history tests, session invalidation on password change, account enumeration tests. [VERIFIED] `base.py:99-104`, `tests/test_security_*`.
- Private media for identity documents never served by nginx. [VERIFIED] `base.py:111-114`, `accounts/models.py:235-259`.
- Logging: stdout via Docker, audit logger, provider errors redacted. [VERIFIED] `base.py:221-260`, `wompi_service.py:88-116`.
- Supply chain/SAST: CodeQL, shared security workflow (`lumina-w/agents/.github/workflows/shared-security-audit-python.yml@v4`), Trivy image scan, Dependabot, gitleaks (`.gitleaksignore`). [VERIFIED] `.github/`.
- Landing: Vercel headers with strict CSP, HSTS, `frame-ancestors 'none'`. [VERIFIED] `terracore-page:vercel.json`.

## 16. Commercial data available for tracking

| Metric / datum | Source | Availability |
|---|---|---|
| Organization id, name, signup date | `Tenant.id`, `Tenant.name`, `Tenant.created_at` | VERIFIED |
| Tax id (NIT) | `Tenant.nit`, `Company.nit` | VERIFIED (PII-adjacent) |
| Operation type (segment) | `Tenant.operation_type` | VERIFIED |
| Current plan | `Tenant.plan` | VERIFIED |
| Current subscription status | `Tenant.billing_status`, `Tenant.active` | VERIFIED |
| Trial start / end | `Tenant.created_at` (start, INFERRED), `Tenant.trial_ends_at` (cleared on conversion) | VERIFIED (end), INFERRED (start) |
| Next renewal date | `Tenant.next_billing_date` | VERIFIED |
| Cancellation requested / effective | `Tenant.cancellation_requested_at`, `cancellation_effective_at` | VERIFIED |
| Cancellation reason / churn reason | none | MISSING |
| Acquisition channel | `Tenant.referral_code` + `ReferralCode.name`; `Payment.referral_code` snapshot | VERIFIED (referral only); UTM/source MISSING |
| Payments (gross, per period, status) | `Payment.amount_in_cents`, `status`, `period_start/end`, `created_at` | VERIFIED |
| Currency | constant COP (`wompi_service.CURRENCY`) | VERIFIED (not stored per row) |
| Refunds, chargebacks, fees, taxes, invoices | none | MISSING |
| MRR (current) | derivable: `PLAN_AMOUNTS_CENTS[plan]` for `billing_status='active'` with `next_billing_date` set | INFERRED |
| MRR / plan / status history | no history tables | MISSING (only derivable from `Payment` rows) |
| License-based customers | `LicenseCode.used_by`, `used_at`, `plan` | VERIFIED (no amount) |
| Card on file (has payment method) | `PaymentMethod` existence and `wompi_payment_source_id` | VERIFIED |
| Users per tenant, roles | `User.tenant`, `User.role`, `User.is_active` | VERIFIED |
| Facilities per tenant | `Facility` count (non-deleted) | VERIFIED |
| Last activity per user | `User.last_login` (15 min granularity) | VERIFIED |
| Login events | `AuditEvent` action `LOGIN*` | VERIFIED |
| Feature usage counts | domain tables (animals, crops, batches) countable per tenant; no metering | INFERRED |
| Email verification | `User.is_active` False until confirm (`accounts/serializers.py:277,337`) | INFERRED |
| Terms acceptance | `User.terms_accepted_at`, `terms_versions` | VERIFIED |
| Landing funnel | GA4 events on landing; not joined to tenants | VERIFIED (separate), linkage MISSING |
| Profesional waitlist leads | external Google Form linked from SPA (`front:src/lib/plan.ts:13`) | VERIFIED (outside system) |

## 17. Sensitive data that must stay isolated

- PII: `User.email`, `full_name`, `phone`, `documento_tipo`, `documento`, `avatar`; `LoginLocation` coordinates; `AuditEvent.user_email`, `ip_address`; `VerificationRequest` (identity numbers, ID images, RUT files in private storage); `Tenant.nit`, `Company.nombre_legal`, `direction`. [VERIFIED]
- Payment data: `PaymentMethod.wompi_token`, `wompi_payment_source_id`, `last_four`, `card_brand`; `Payment.wompi_transaction_id`. Source id is a chargeable handle and must never leave TerraCore. [VERIFIED]
- Auth secrets: password hashes, `PasswordResetToken.token`, `EmailConfirmationToken.code`, SimpleJWT blacklist tables, WebPush subscription keys (`p256dh`, `auth`). [VERIFIED]
- Domain data (customer farm operations): animals, crops, health, inventory, finance (sales, expenses, workers, payroll-like `WorkLog`). Commercially irrelevant for Lumina OS and should not be exposed. [VERIFIED app list]
- Provider secrets (env only): Wompi private/events/integrity, Google OAuth secret, Brevo, WhatsApp, VAPID private key. [VERIFIED names]

## 18. Risks, vulnerabilities and limitations relevant to integration

| # | Severity | Finding | Reference | Why it matters |
|---|---|---|---|---|
| R1 | High | No machine-to-machine auth primitive (no API keys, HMAC, mTLS, client credentials). Every API path assumes a human user JWT bound to one tenant. | `config/settings/base.py:122-125`, `core/middleware.py` | A cross-tenant read-only integration needs a new auth mechanism and a new endpoint family that bypasses `TenantMiddleware` scoping safely. |
| R2 | High | `Payment.tenant` uses `on_delete=CASCADE`; deleting a tenant erases its revenue history. | `billing/models.py:77` | Historical revenue/churn in Lumina OS would silently lose data unless snapshotted. |
| R3 | Medium | No state history: plan, billing status and cancellations are overwritten in place, and billing task transitions do not write `AuditEvent`. | `billing/services.py` (`mark_past_due`, `apply_cancellation`, `start_paid_period`) | Churn dates, conversion dates and MRR movements must be reconstructed or captured going forward (event log or periodic snapshots). |
| R4 | Medium | Console MRR multiplies list price by all tenants per plan, including `trial`, `past_due` and `cancelled`. | `console/views.py:33-34` | Not reusable as a revenue metric; inflates MRR. |
| R5 | Medium | Duplicated trial/subscription state on `User` (`trial_*`, `subscription_status`) diverges from `Tenant.billing_status`. | `accounts/models.py:104-111`; docs `data-model-2026-10-04.md:121` | The integration must treat `Tenant` as the only source of truth. |
| R6 | Medium | License activations create no `Payment` and have no amount or expiry; licensed tenants look like `active` with `next_billing_date=NULL`. | `billing/services.py:213-262` | Revenue for license customers is invisible; must be flagged separately (e.g. `has_active_license`). |
| R7 | Medium | Wompi webhook does not compare event amount/currency/environment with the stored payment, and keeps no event log. | `billing/views.py:383-398` | Low exploitability (signed), but for reconciliation there is no raw provider evidence locally. |
| R8 | Medium | `/console/` and `/lw-console/` rely on nginx allowlists of RFC1918 ranges, which also cover the Docker bridge network; any path that reaches nginx from a container or local proxy passes. A pending `fix/nginx-behind-shared-edge` worktree suggests edge topology changes. | `nginx.prod.conf:208-240` | Reusing the console as an integration surface would inherit this trust model. [INFERRED] |
| R9 | Medium | Access token kept in `localStorage` (24 h lifetime). | `terracore-front:src/services/auth.ts:208-217` | XSS would leak tokens; relevant if Lumina OS ever embeds or deep-links into the SPA. |
| R10 | Low | Prices hard-coded in code; Enterprise priced at COP 10,000,000 in code while public offer is "a la medida". | `billing/wompi_service.py:22-26`, `terracore-docs:docs/commercial.md:71` | Plan price in Lumina OS must come from TerraCore config or a payment, not from the landing. |
| R11 | Low | `waitlist` endpoint is public, `csrf_exempt`, no DRF throttle (nginx limit only) and has no caller. | `config/urls.py:31-79`, `nginx.prod.conf:177` | Orphan public surface; lead data goes to Brevo, not to TerraCore DB. |
| R12 | Low | Internal docs and `docs/DEPLOYMENT.md` commit the VPS public IP; internal docs also include a personal contact number and email. | `docs/DEPLOYMENT.md:12`, `terracore-docs:docs/operations-2026-10-04.md:17` | Infra disclosure; keep out of Lumina OS artifacts. |
| R13 | Low | No account/acquisition linkage between landing GA4 and signups (CTA links to `/ingresar?registro` with no UTM propagation). | `terracore-page:src/components/organisms/Hero.astro:97` | Funnel attribution cannot be computed server-side. |
| R14 | Low | CD uses `appleboy/ssh-action@master` (unpinned). | `.github/workflows/cd-production.yml:195` | Supply-chain risk on the deploy path that would also ship any integration endpoint. |

## 19. Reusable vs new work

Reusable:
- `core.Tenant` fields as the canonical subscription record; `billing.Payment` as the revenue ledger; `LicenseCode` for license customers; `ReferralCode` for attribution. [VERIFIED]
- Business logic helpers: `billing.services.has_active_license`, `chargeable_payment_method`, `core.plan_limits.limit_snapshot/plan_limits` (usage vs limits), `wompi_service.PLAN_AMOUNTS_CENTS`. [VERIFIED]
- `GET /api/v1/billing/status/` serializer logic as a template for a per-tenant snapshot (not callable cross-tenant). [VERIFIED]
- `console` queries (tenant list with user/facility counts, payments per tenant) as starting point for aggregate queries, after fixing the MRR filter. [VERIFIED]
- `AuditEvent` append-only pattern and `log_action` for logging integration access. [VERIFIED]
- DRF throttling on Redis, drf-spectacular schema, nginx path-level allowlists and rate limits, Trivy/CodeQL pipeline. [VERIFIED]

Must be built:
- An internal, read-only, versioned endpoint family (e.g. under a separate prefix, excluded from the public schema) with machine authentication (HMAC-signed requests or scoped API keys stored hashed, with rotation), its own throttle scope, IP restriction at nginx and audit logging. [INFERRED design need]
- Serializers that expose only commercial fields (no PII beyond what Lumina OS strictly needs, no payment source ids, no domain data).
- A state-change event log or daily snapshot table (plan, billing_status, active, cancellation dates) to derive churn, conversion and MRR history.
- Protection of revenue history (`PROTECT` or soft delete for tenants with payments, or snapshotting before deletion).
- A correct MRR definition (active, paying, non-license) and explicit license-customer flag.
- Optional: persisted Wompi event log with amount reconciliation; acquisition source capture (UTM) at signup.

## 20. Open questions and access blockers

1. Production row counts and real customer base (docs claim no real users in production at 2026-10): [PENDING] needs read access to the production DB or an aggregate export.
2. Wompi dashboard configuration: events URL, environment, production keys in use: [PENDING] provider dashboard access.
3. Is the production nginx reachable only through Cloudflare, and how does traffic from a shared edge appear (source IP ranges) after `fix/nginx-behind-shared-edge`? [PENDING] VPS/network inspection.
4. Who calls `/api/v1/waitlist/` and which Brevo list holds landing leads? [PENDING] owner confirmation.
5. Should license customers be counted as revenue, and at which price? [PENDING] business decision.
6. Desired retention of tenant data on deletion (affects R2): [PENDING] owner decision.
7. Enterprise pricing source of truth (code says COP 10,000,000; offer is custom): [PENDING] owner.
8. Is there any plan to run Lumina OS on the same VPS (network path for the M2M endpoint)? [PENDING].

## Evidence index

- `terracore-back@fcf19d9`: `backend/core/models.py`, `backend/core/plan_limits.py`, `backend/core/middleware.py`, `backend/core/audit.py`, `backend/core/permissions.py`, `backend/core/querysets.py`, `backend/core/admin.py`, `backend/core/management/commands/check_trial_notifications.py`, `backend/billing/{models,views,services,tasks,urls,wompi_service,admin,serializers}.py`, `backend/accounts/{models,views,urls,serializers,services,cookies}.py`, `backend/notifications/{authentication,models,views,whatsapp}.py`, `backend/notifications/management/commands/runscheduler.py`, `backend/console/{access,urls,views}.py`, `backend/config/{urls,api_router,celery}.py`, `backend/config/settings/{base,production,staging}.py`, `backend/docker-compose.prod.yml`, `backend/nginx/nginx.prod.conf`, `backend/.env.example`, `backend/requirements/base.txt`, `backend/Dockerfile.prod`, `.github/workflows/*.yml`, `ops/install-cron.sh`, `docs/DEPLOYMENT.md`.
- `terracore-front@c7a1f9a`: `package.json`, `src/services/auth.ts`, `src/lib/wompi.ts`, `src/lib/plan.ts`, `src/App.tsx`, `src/features/auth/login-page.tsx`, `src/features/billing/`.
- `terracore-page@8fb1143`: `package.json`, `src/layouts/BaseLayout.astro`, `src/utils/constants.ts`, `src/components/organisms/{Hero,CTAFooter,Header}.astro`, `vercel.json`.
- `terracore-docs@3586bb9`: `docs/data-model-2026-10-04.md`, `docs/operations-2026-10-04.md`, `docs/commercial.md`, `src/content/guide/suscripcion/*.mdx`.
