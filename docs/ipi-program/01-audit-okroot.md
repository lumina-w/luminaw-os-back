# OKRoot integration audit (read-only)

Audit date: 2026-12-01. Scope: production code at `origin/main` of the four OKRoot repositories. No repository was modified. No `.sqlite3` file was opened.

Reference format: `repo:path:line` at `origin/main`. Repo short names: `back` = okroot-back, `front` = okroot-front, `page` = okroot-page, `docs` = okroot-docs.

## 1. Summary

- OKRoot is a single-tenant B2C product: one Django `users.User` per person, no organization/account/tenant model. The paying customer is the user itself. [VERIFIED] `back:apps/users/models.py:26`
- Billing is one model, `payments.Subscription` (OneToOne with User), plans `free`/`pro`, statuses `active`/`cancelled`/`expired`. `cancelled` is declared but never assigned anywhere in code. [VERIFIED] `back:apps/payments/models.py:16-30`
- Stripe is the only payment provider (hosted Checkout, `mode="subscription"`, USD, monthly, price from env `PRO_PRICE_USD`, default 4.99). No local Payment, Invoice, Price or Stripe customer record: revenue, amounts, refunds and invoices exist only at Stripe. [VERIFIED] `back:apps/payments/services.py:239-277`, `back:apps/payments/constants.py:21`
- Stripe webhook verifies the signature (`stripe.Webhook.construct_event`). Idempotency is state-based (compares `external_subscription_id` and period end), not by Stripe event id. Processing errors are swallowed and answered 200, so Stripe never retries a failed event. [VERIFIED] `back:apps/payments/views.py:82-108`, `back:apps/payments/services.py:189-231,388-460`
- No free trial exists in code; docs confirm "sin prueba gratis". The free tier is a permanent plan with 30 scans per calendar month. [VERIFIED] `back:apps/payments/constants.py:14`, `docs:docs/decisions-2026-10-02.md:51`
- No service-to-service auth exists. The only auth is SimpleJWT bearer tokens for end users (custom `ActiveAccountJWTAuthentication`), plus Django admin sessions. No API key, HMAC or internal endpoint. [VERIFIED] `back:config/settings/base.py:96-111`, `back:apps/users/authentication.py:5-20`
- `last_login` is never updated (login issues JWT without `django.contrib.auth.login`), so the only "last activity" signals are domain rows (scans, diary, health logs) and SimpleJWT `OutstandingToken` rows. [INFERRED] `back:apps/users/views.py:63-73,145-154`
- Production runs on a Hostinger VPS with Docker Compose (images from GHCR by digest), deployed by a self-hosted runner; `railway.json`/`Procfile` are legacy. Scheduled jobs are host crontab entries (backup, `expire_subscriptions`, `purge_deleted_accounts`). [VERIFIED] `back:docker-compose.prod.yml`, `back:ops/install-cron.sh:4-6`, `back:README.md:369-370`
- The landing writes waitlist leads to a shared Supabase table `public.leads` (shared with TerraCore and Lumina W) through a Vercel Function using the service_role key. This is the only lead/pre-signup data source. [VERIFIED] `page:api/lead.ts`, `page:supabase/leads.sql`
- Pricing is inconsistent across repos: backend/app charge USD 4.99/month, the landing advertises COP 59,900/month and COP 449,000/year (no annual plan exists in backend). [VERIFIED] `back:config/settings/base.py:233`, `front:src/features/payments/constants.ts:24-29`, `page:src/lib/consts.ts:34-35`

## 2. Repositories and scope audited

| Repo | Ref audited | Short SHA | What it is |
|---|---|---|---|
| okroot-back | `origin/main` | `977ab13` (2026-12-02 UTC, "promote stg to main #91") | Django 5.1 + DRF REST API, single backend for web PWA and native app |
| okroot-front | `origin/main` | `276b454` | Vite + React 18 PWA, wrapped as iOS/Android app with Capacitor 8 |
| okroot-page | `origin/main` | `f228720` | Astro 5 static marketing landing on Vercel, plus one Vercel Function (`api/lead.ts`) |
| okroot-docs | `origin/main` | `b4c3ec7` | Spanish product/ops docs (dated snapshots), maintained by a docs-sync workflow |

Notes:
- Local working trees of back, front and page are on branch `dev`; `origin/dev` is ahead of `origin/main` by deploy-only commits in back (`3429fbd`, `b7daed9`); `git diff origin/main origin/dev` shows no content difference in back. [VERIFIED]
- `okroot-back` working tree contains `db.sqlite3` (about 0.5 MB) and `db-ci.sqlite3` (0 bytes). Neither is tracked by git (`git ls-files` empty; absent from `origin/main`, `origin/dev` and `HEAD`), and `.gitignore` ignores `*.sqlite3`. Not opened. [VERIFIED]
- Out of scope, mentioned only: `okroot/design_handoff_okroot_v2/` (design docs and prototype) and `okroot/okroot-back-0001-build-off-vps.patch` (an unapplied patch file outside any repo).

## 3. Stack and backend architecture

- Python 3.12, Django 5.1, DRF 3.15, `djangorestframework-simplejwt` 5.3 (with `token_blacklist` app), drf-spectacular 0.29, django-cors-headers, django-environ, psycopg2, django-axes 7, stripe 15, anthropic 0.30, cloudinary, google-auth, PyJWT; gunicorn + whitenoise in production. [VERIFIED] `back:requirements/base.txt:1-19`, `back:requirements/production.txt`
- Database: PostgreSQL 16 in production via `DATABASE_URL`; SQLite in base/dev. [VERIFIED] `back:config/settings/production.py:11`, `back:config/settings/base.py:70-75`, `back:docker-compose.prod.yml:2-3`
- Cache: `DatabaseCache` (`django_cache` table) in production, used by DRF throttling. No Redis. [VERIFIED] `back:config/settings/production.py:44-49`
- Apps (`INSTALLED_APPS`): `users`, `scanner`, `diary`, `recipes`, `insights`, `market`, `sync`, `payments`, plus `axes`. Layering: views orchestrate, business logic in `services.py`. [VERIFIED] `back:config/settings/base.py:12-33`
- External services: Anthropic (scanner label analysis), Cloudinary (images), Stripe, Google/Apple sign-in, SMTP email. [VERIFIED] `back:config/settings/base.py:162-230`
- Frontend: React 18, react-router 7, TanStack Query, zustand, Dexie (IndexedDB offline store), vite-plugin-pwa, Capacitor 8 with `@capgo/capacitor-social-login` and `capacitor-secure-storage-plugin`. [VERIFIED] `front:package.json`
- Landing: Astro 5 + Tailwind 4, no runtime deps beyond sitemap/icons. [VERIFIED] `page:package.json`

## 4. API structure, organization and versioning

Root URLconf `back:config/urls.py:16-47`:

| Prefix | Include | Notes |
|---|---|---|
| `admin/` | Django admin | nginx restricts to loopback/private ranges `back:nginx/nginx.prod.conf:113-118` |
| `.well-known/apple-app-site-association`, `.well-known/assetlinks.json` | users views | public, GET only |
| `api/schema/`, `api/schema/swagger/`, `api/schema/redoc/` | drf-spectacular | public (no `SERVE_PERMISSIONS` override; library default AllowAny) [INFERRED]; also used as healthcheck `back:railway.json:9`, `back:docker-compose.prod.yml:36` |
| `api/auth/` | `apps.users.urls` | register, confirm-email, login, google, apple, refresh, logout, password-reset(-confirm), me, set-password, change-password, delete-account, profile, onboarding, triggers `back:apps/users/urls.py:6-48` |
| `api/scanner/` | `analyze/`, `history/`, `history/{id}/` | |
| `api/diary/` | day, entries, health, week | |
| `api/recipes/` | list, detail, favorite, recommend, shopping-list | |
| `api/insights/` | glycemic, shopping-list, streak, water, weekly | |
| `api/market/` | base, items, regenerate | |
| `api/payments/` | `checkout/stripe/`, `webhook/stripe/`, `subscription/` | `back:apps/payments/urls.py:5-21` |
| `api/sync/` | `batch/` | offline replay endpoint |

- Versioning: none. No `/v1/` prefix, no DRF versioning class. Spectacular `VERSION` is `0.1.0` (metadata only). [VERIFIED] `back:config/settings/base.py:125-131`
- OpenAPI: committed `back:schema.yml` (generated by drf-spectacular) lists the same 50+ paths under `/api/...`. It contains no `securitySchemes` component (the custom auth class has no spectacular extension), so auth is not described in the schema; public endpoints are marked `security: - {}`. [VERIFIED] `back:schema.yml:1080-1094`
- Response envelope: `{"data": ..., "message": ...}` for most endpoints, errors `{"error", "detail"}`; login/register return the token envelope raw. [VERIFIED] `back:apps/payments/views.py:120-125`, `front:src/shared/api/client.ts:115-119`
- Public vs internal: every endpoint is end-user facing. There is no internal, admin-API or reporting endpoint. Public (AllowAny) endpoints: register, confirm-email, login, google, apple, refresh, password-reset(-confirm), Stripe webhook, schema. [VERIFIED] `back:apps/users/views.py:77-305`, `back:apps/payments/views.py:85-86`

## 5. Authentication and authorization

- User auth: email + password (`USERNAME_FIELD = "email"`), Google ID token, Sign in with Apple identity token. All paths end in `_token_response`, which issues SimpleJWT access + refresh and cancels any pending account deletion. [VERIFIED] `back:apps/users/views.py:63-73`
- JWT config: access 60 min, refresh 7 days, rotation on, blacklist after rotation, header `Bearer`. Signing key is `SECRET_KEY` (HS256 default). [VERIFIED] `back:config/settings/base.py:152-158`
- Default DRF auth class `apps.users.authentication.ActiveAccountJWTAuthentication` rejects users with `deletion_requested_at` set; default permission `IsAuthenticated`. No `SessionAuthentication` in DRF, so CSRF does not apply to the API. [VERIFIED] `back:config/settings/base.py:96-101`, `back:apps/users/authentication.py:5-20`
- Roles/permissions: none beyond Django `is_staff`/`is_superuser` for the admin site. No staff-only API views, no object-level permission classes; per-user isolation is done by filtering querysets on `request.user` inside views/services. [VERIFIED] grep of `permission_classes` in `back:apps/*/views.py`; [INFERRED] per-view filtering not exhaustively reviewed.
- Tenant isolation: not applicable (no tenant model). Data ownership is `user` FK on every user-owned model.
- Brute force: django-axes locks by IP after 5 failures in 10 min; nginx `limit_req` on login (5 r/m), refresh (10 r/m), public auth (20 r/m), delete-account/set-password. [VERIFIED] `back:config/settings/base.py:118-123`, `back:nginx/nginx.prod.conf:32-83`
- Provider tokens: Apple refresh token stored Fernet-encrypted with a key derived (HKDF) from `SECRET_KEY`. [VERIFIED] `back:apps/users/crypto.py:15-37`, `back:apps/users/models.py:138-140`
- Service-to-service / API key / HMAC: none. The only HMAC verification is the inbound Stripe signature. [VERIFIED] grep for `api_key|hmac|X-Api-Key` in `back:apps`, `back:config`.
- Frontend token storage: web PWA keeps access + refresh + user JSON in `localStorage` (key `VITE_AUTH_STORAGE_KEY`, default `root.auth`); native app uses iOS Keychain / Android Keystore. [VERIFIED] `front:src/features/auth/stores/auth.ts:17-91`, `front:src/shared/lib/secureStorage.ts`

## 6. Users, customers and organizations model

- `users.User` (custom `AbstractBaseUser` + `PermissionsMixin`) `back:apps/users/models.py:26-85`:
  - Identity: `email` (unique), `name`, `avatar_url`.
  - Health/dietary profile: `is_celiaca`, `is_diabetica`, `is_lactosa`, `fit_goal` (`none|reduce_fat|build_muscle|maintain`), `weight_kg`, `height_cm`, `birth_date`, `age`, `activity_level` (`sedentary|light|moderate|active|very_active`), `tdee_kcal`, `daily_calorie_target`.
  - Plan cache: `is_pro` (Boolean mirror of the subscription).
  - Metadata: `is_active`, `is_staff`, `is_email_verified`, `date_joined` (auto_now_add), `onboarding_complete`, `deletion_requested_at`, inherited `last_login` (never written, see section 10), `prefer_local_ingredients`.
- `users.UserTrigger`: user FK, `ingredient_name`, `condition` (`celiac|diabetes|lactose`), `confirmed`, `notes`, `created_at`. [VERIFIED] `back:apps/users/models.py:88-117`
- `users.SocialAccount`: user FK, `provider` (`apple` only), `subject`, `refresh_token_encrypted`, `created_at`. Google sign-in does not create a SocialAccount row. [VERIFIED] `back:apps/users/models.py:120-158`; [INFERRED] for Google, from `PROVIDER_CHOICES`.
- Organization/account/tenant: none. User = account = paying customer. [VERIFIED]
- Acquisition channel: not stored on the user (no `signup_source`, no platform field). Sign-up method is only inferable (Apple via SocialAccount; password vs Google via `has_password` serializer field). [INFERRED] `back:apps/users/serializers.py` (`has_password`).
- Account deletion: `deletion_requested_at` set on request, Stripe renewal cancelled (`cancel_at_period_end`), refresh tokens blacklisted; after `ACCOUNT_DELETION_GRACE_DAYS` (default 30) the purge command hard-deletes the user and every cascaded row, including `Subscription`. [VERIFIED] `back:apps/users/services.py:379-447`, `back:config/settings/base.py:191`

## 7. Plans, subscriptions, payments and billing model

- `payments.Subscription` `back:apps/payments/models.py:5-76`:
  - `user` OneToOne (`related_name="subscription"`), created free on user `post_save` `back:apps/payments/signals.py:16-26` and lazily by `get_subscription` `back:apps/payments/services.py:59-72`.
  - `plan` CharField(10): `free` | `pro` (default `free`).
  - `status` CharField(10): `active` | `cancelled` | `expired` (default `active`).
  - `current_period_start`, `current_period_end` (DateTime, nullable).
  - `payment_method` CharField(20), choices `stripe` only, nullable (MercadoPago removed in migration `payments/0003`).
  - `scans_used` (PositiveInteger), `scans_period_start` (Date): free-tier monthly quota counter.
  - `external_subscription_id` (CharField 255, indexed): Stripe `sub_...` id (or Checkout Session id fallback).
  - `created_at`, `updated_at`.
  - Property `is_pro` = `plan == "pro" and status == "active"`.
- Constants: `PRO_PERIOD_DAYS = 30`, `FREE_MONTHLY_SCAN_LIMIT = 30`, `SCAN_QUOTA_PERIOD = "month"`, `STRIPE_CURRENCY = "usd"`. [VERIFIED] `back:apps/payments/constants.py:9-21`
- Price: `PRO_PRICE_USD` env (string, default `"4.99"`), converted to integer cents at checkout time with inline `price_data` (no Stripe Price/Product id stored). [VERIFIED] `back:config/settings/base.py:233`, `back:apps/payments/services.py:50-51,246-258`
- Amount/currency storage: none locally. No `Payment`, `Invoice`, `Charge`, `Price`, `Coupon` model; no Stripe `customer` id stored. [VERIFIED] `back:apps/payments/models.py` is the only model in the app.
- Entitlement actually enforced server-side: only the scanner quota (`reserve_scan_quota`, `check_scan_quota`). Market, insights and recipes are not plan-gated in the backend, although front and docs present them as Pro features. [VERIFIED] `back:apps/scanner/services.py:427`, `back:apps/scanner/views.py:49`, `back:apps/market/views.py:24,73`; `front:src/features/payments/constants.ts:30-36`
- Front pricing is hardcoded (`PLANS`: free 0 USD, pro 4.99 USD monthly). [VERIFIED] `front:src/features/payments/constants.ts:12-38`
- Landing pricing: Pro COP 59,900/month and COP 449,000/year (38% saving), approx USD 15/112. Not chargeable by the backend. [VERIFIED] `page:src/lib/consts.ts:34-35`

## 8. Subscription states and lifecycle

Exact values: `plan ∈ {free, pro}`, `status ∈ {active, cancelled, expired}`, `payment_method ∈ {stripe, null}`. [VERIFIED] `back:apps/payments/models.py:16-35`; mirrored in `back:schema.yml:3410-3418` (`SubscriptionStatusEnum`).

Transitions in code:

| From | Trigger | To | Reference |
|---|---|---|---|
| (none) | user created | `free/active` | `back:apps/payments/signals.py:16-26` |
| any | Stripe `checkout.session.completed` | `pro/active`, period = now to now+30d, `external_subscription_id` = subscription id | `back:apps/payments/services.py:315-334,189-231` |
| any (incl. `free/expired`) | Stripe `invoice.paid` with `sub_` id and future period end | `pro/active`, period = Stripe invoice line period | `back:apps/payments/services.py:388-460` |
| `pro/active` with `current_period_end < now` | daily cron `expire_subscriptions` | `free/expired`, `User.is_pro=False`, email sent | `back:apps/payments/services.py:468-498` |
| any | account purge | row deleted (cascade) | `back:apps/users/services.py:429-447` |
| n/a | `charge.failed`, `invoice.payment_failed` | no change, log only | `back:apps/payments/services.py:339-341` |

- `cancelled` is never assigned. Stripe cancellation (`customer.subscription.deleted`/`updated`), refunds, disputes and `past_due` are not handled: a cancelled or refunded Stripe subscription stays `pro/active` until `current_period_end` and then becomes `free/expired`. [VERIFIED] grep `STATUS_CANCELLED` only in model and migration; event switch `back:apps/payments/services.py:305-344`
- There is no self-service cancel endpoint or Stripe Customer Portal; the only code path that calls Stripe to stop renewal is account deletion. [VERIFIED] `back:apps/payments/services.py:526-553`; [INFERRED] no portal (no `billing_portal` usage).
- `User.is_pro` is a denormalized mirror updated by activate/renew/expire; the source of truth is `Subscription.is_pro`. Manual admin edits can desync them. [VERIFIED] `back:apps/payments/services.py:220-222,450-452,489-491`, `back:apps/users/admin.py:44`
- No subscription history: each change overwrites the single row; no event or audit table. [VERIFIED]

## 9. Free trials

- No trial exists: no trial field, status, Stripe `trial_period_days`, or trial logic in back or front. [VERIFIED] grep `trial` across back/front/page code returns only docs.
- Docs explicitly state no trial ("sin prueba gratis", "no hay prueba"). [VERIFIED] `docs:docs/decisions-2026-10-02.md:51`, `front:docs/DESIGN-SYSTEM.md:348`, `page:CLAUDE.md:118`
- The free plan is permanent with a 30 scans/month quota, lazily reset on the first of each UTC month. [VERIFIED] `back:apps/payments/services.py:98-111`

## 10. User activity tracking

- `last_login`: column exists (from `AbstractBaseUser`) but is never written. Login uses `authenticate()` and mints JWTs directly; `django.contrib.auth.login()` and SimpleJWT `UPDATE_LAST_LOGIN` (only for its own obtain view) are not used. [INFERRED] `back:apps/users/views.py:63-73,145-154`, `back:config/settings/base.py:152-158`
- Token activity: with `rest_framework_simplejwt.token_blacklist` installed, each issued refresh token (login and every rotation) creates an `OutstandingToken` row with `user`, `created_at`, `expires_at`. Usable as a "last session/refresh" proxy. [INFERRED] library behavior; `back:config/settings/base.py:20,155-156`
- Domain activity timestamps usable as engagement signals: `ScanEntry.created_at` and `tokens_used` (AI cost per scan), `DayLog.date` + `MealEntry` (no `created_at`, has `synced_at`), `DailyHealthLog.created_at/updated_at`, `WaterLog.date`, `ShoppingListItem.created_at/updated_at`, `WeeklyMarket.generated_at`, `sync.PendingOperation.created_at/synced_at`, `Subscription.scans_used` (current month only). [VERIFIED] `back:apps/*/models.py`
- Audit logs: none (no audit model). Application logs use structured `logger.info("payments.activate.success user=%s ...")` messages, but there is no `LOGGING` setting, so INFO-level app logs are likely not emitted in production (Django default emits WARNING+ only). [VERIFIED] no `LOGGING` in `back:config/settings/*`; [INFERRED] effect.
- Frontend analytics: none. No GA, PostHog, Sentry, Mixpanel or similar in the PWA/native app; an ErrorBoundary has a TODO for Sentry. [VERIFIED] `front:package.json`, `front:src/shared/components/ErrorBoundary.tsx:24`
- Landing analytics: Google Analytics 4 (gtag.js), consent-gated by cookie `okroot_cookie_consent=true`, measurement id from `PUBLIC_GA_ID`, `anonymize_ip`. [VERIFIED] `page:src/components/Analytics.astro:27-71`

## 11. Payment provider integrations

- Provider: Stripe only (MercadoPago retired 2026-11-18 per docs). SDK `stripe==15.*`, API key set per call from `STRIPE_SECRET_KEY`. [VERIFIED] `back:requirements/base.txt:18`, `back:apps/payments/services.py:45-47`; `docs:roadmap-2026-11-29.md:22`
- Flow: front `POST /api/payments/checkout/stripe/` with `{"plan": "pro"}` (JWT) -> backend creates Checkout Session (`mode="subscription"`, inline monthly USD price, `client_reference_id`=user id, `customer_email`, `metadata.user_id`, `subscription_data.metadata.user_id`) -> returns hosted `checkout_url` -> user pays at Stripe -> webhook activates Pro -> Stripe renews monthly and `invoice.paid` extends the period. [VERIFIED] `back:apps/payments/services.py:239-277`, `front:src/features/payments/api/paymentsApi.ts:35-48`
- Native app: purchases disabled (`purchasesEnabled() = !isNativeApp()`); no Apple/Google in-app purchase SDK. Native users can only become Pro by paying on the web. [VERIFIED] `front:src/shared/lib/platform.ts:10-18`
- Stored locally: plan, status, period start/end, `payment_method="stripe"`, Stripe subscription id. Stored only at Stripe: customer, payment methods/cards, invoices, amounts, currency per charge, taxes, refunds, disputes, cancellation state. [VERIFIED] `back:apps/payments/models.py:5-13`
- Return URLs: `PAYMENTS_SUCCESS_URL`, `PAYMENTS_CANCEL_URL` (env, defaults to the app domain). [VERIFIED] `back:config/settings/base.py:236-243`

## 12. Webhooks and events

Inbound:
- `POST /api/payments/webhook/stripe/` (`StripeWebhookView`), `AllowAny`, no authentication classes. [VERIFIED] `back:apps/payments/views.py:82-108`
- Signature: `stripe.Webhook.construct_event(payload, Stripe-Signature, STRIPE_WEBHOOK_SECRET)` over the raw body; invalid -> 400. The Stripe SDK also enforces its default timestamp tolerance (300 s), which is the only replay protection. [VERIFIED] `back:apps/payments/services.py:285-302`; [INFERRED] tolerance is SDK default (not overridden).
- Events handled: `checkout.session.completed`, `invoice.paid`; logged only: `charge.failed`, `invoice.payment_failed`; everything else logged as unhandled. [VERIFIED] `back:apps/payments/services.py:305-344`
- Idempotency: no stored event ids. Dedup is state-based: `activate_pro` is a no-op if already Pro with the same `external_subscription_id`; `renew_stripe_subscription` only moves `current_period_end` forward under `select_for_update`. A replayed `checkout.session.completed` after expiry would re-grant a 30-day period. [VERIFIED] `back:apps/payments/services.py:198-209,425-440`; [INFERRED] replay effect.
- Error handling: any exception in processing is logged and the view still returns 200, so Stripe will not retry. [VERIFIED] `back:apps/payments/views.py:103-108`
- Throttling: the view does not override `throttle_classes`, so the global `AnonRateThrottle` (20/hour per client ident) applies to Stripe deliveries. [VERIFIED] `back:config/settings/base.py:103-110`, `back:apps/payments/views.py:82-86`; [INFERRED] impact under bursty event volume (429s, Stripe retries).
- `checkout.session.completed` does not check `payment_status`. [VERIFIED] `back:apps/payments/services.py:315-334`

Outbound:
- No outbound webhooks or event bus. Outbound side effects: transactional emails (confirmation, reset, expiry) via SMTP, and a GitHub `repository_dispatch` from front CD to back deploy (CI only). [VERIFIED] `back:apps/payments/services.py:501-518`, `front:.github/workflows/cd-production.yml:45`

## 13. Scheduled jobs and async processing

- No Celery, RQ, django-q or other worker; all work is synchronous in the request (including Anthropic calls in the scanner). [VERIFIED] `back:requirements/base.txt`, `back:config/settings/base.py:12-33`
- Host crontab on the VPS, installed by `ops/install-cron.sh`: `0 2 * * *` Postgres backup (`ops/backup-pg.sh`), `15 2 * * *` `manage.py expire_subscriptions` (via `docker compose exec`), `30 2 * * *` `manage.py purge_deleted_accounts`. [VERIFIED] `back:ops/install-cron.sh:4-6,35-41`, `back:ops/expire-subscriptions.sh:9-10`
- Whether the crontab is actually installed on the production host cannot be verified from the repo. [PENDING] needs host access (`crontab -l`) or maintenance log.
- Lazy jobs: monthly scan quota reset happens on read, no cron. [VERIFIED] `back:apps/payments/services.py:98-111`
- GitHub Actions schedules (repo hygiene only): `promote-dev-to-stg` daily `0 10 * * *` UTC, `delete-merged-branches` `30 4,16 * * *`; docs repo has `docs-daily-sync.yml`. [VERIFIED] `back:.github/workflows/promote-dev-to-stg.yml:8`, `back:.github/workflows/delete-merged-branches.yml:7`

## 14. Infrastructure and deployment

- Production and staging: Hostinger VPS, separate Docker Compose projects per environment (`db` postgres:16-alpine, `web` backend image, `front` image, `nginx` 1.31) behind a host Nginx that terminates TLS. Images pulled from GHCR by digest. [VERIFIED] `back:docker-compose.prod.yml:1-72`, `back:README.md:400-412`, `back:docs/DEPLOYMENT.md`
- Deploy: `cd-production.yml` on push to `stg`/`main` runs lint, migration check and tests, builds and Trivy-scans the image (CRITICAL, fail), pushes to GHCR, then a self-hosted runner labelled `okroot-vps` pulls and recreates containers (gated by `DEPLOY_ENABLED_PROD|STG` repo variables). [VERIFIED] `back:.github/workflows/cd-production.yml:1-160`
- Backend container: python:3.12-slim, non-root uid 10001, gunicorn 3 workers. [VERIFIED] `back:Dockerfile.prod:3-30`
- Legacy: `railway.json` (Nixpacks, healthcheck `/api/schema/`) and `Procfile` are marked legacy; production moved off Railway. [VERIFIED] `back:README.md:369-370`, `back:docs/AUDIT-2026-05-24.md:3-4`
- Landing: Vercel (static Astro + `api/lead.ts` Function); production writes leads, preview answers 503. [VERIFIED] `page:vercel.json`, `page:api/lead.ts:113-117`
- Environments: dev (local), stg, prod for back/front; landing has Vercel preview (stg) and production. Branch flow `dev -> stg -> main`. [VERIFIED] `back:.github/workflows/*.yml`, `back:docs/DEPLOYMENT.md:5,29`
- Env var names (back): `DJANGO_SETTINGS_MODULE, SECRET_KEY, ALLOWED_HOSTS, DATABASE_URL, POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD, GOOGLE_CLIENT_ID, GOOGLE_NATIVE_CLIENT_IDS, APPLE_CLIENT_IDS, NATIVE_APP_ID, APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY, ACCOUNT_DELETION_GRACE_DAYS, ANDROID_SHA256_CERT_FINGERPRINTS, ANTHROPIC_API_KEY, CLOUDINARY_URL, CORS_ALLOWED_ORIGINS, EMAIL_BACKEND, EMAIL_HOST, EMAIL_PORT, EMAIL_HOST_USER, EMAIL_HOST_PASSWORD, EMAIL_USE_TLS, DEFAULT_FROM_EMAIL, FRONTEND_PASSWORD_RESET_URL, FRONTEND_EMAIL_CONFIRM_URL, EMAIL_CONFIRMATION_TIMEOUT, CONTENT_SECURITY_POLICY, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, PRO_PRICE_USD, PAYMENTS_SUCCESS_URL, PAYMENTS_CANCEL_URL, COMPOSE_PROJECT_NAME, OKROOT_DEPLOYMENT_ENV, OKROOT_DOMAIN, OKROOT_HTTP_PORT, OKROOT_EDGE_NETWORK, OKROOT_EDGE_ALIAS, SECURE_SSL_REDIRECT, FRONT_IMAGE_DIGEST, BACK_IMAGE_DIGEST` (plus `GUNICORN_WORKERS`). [VERIFIED] `back:.env.example`, `back:entrypoint.sh:9`
- Env var names (front): `VITE_API_BASE_URL, VITE_GOOGLE_CLIENT_ID, VITE_GOOGLE_IOS_CLIENT_ID, VITE_AUTH_STORAGE_KEY, VITE_TOKEN_REFRESH_BUFFER_SEC, VITE_APP_ENV`. (page): `SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, PUBLIC_GA_ID`. [VERIFIED] `front:.env.example`, `page:.env.example`
- CI secrets referenced (names only): `GITHUB_TOKEN`, `GITLEAKS_LICENSE`, `CLAUDE_CODE_OAUTH_TOKEN`, `DEV_STANDARDS_DEPLOY_KEY`, `PROMOTE_TOKEN`, `OKROOT_BACK_DISPATCH_TOKEN`. [VERIFIED] workflow files.

## 15. Existing security controls

- Transport/headers: `SECURE_SSL_REDIRECT`, HSTS 1 year + preload, secure cookies, `X_FRAME_OPTIONS=DENY`, nosniff, proxy SSL header; app-level CSP middleware; nginx adds HSTS, CSP, Referrer-Policy, Permissions-Policy, COOP. [VERIFIED] `back:config/settings/production.py:34-58`, `back:config/middleware.py:12-23`, `back:nginx/nginx.prod.conf:40-46`
- CORS: explicit allowlist from `CORS_ALLOWED_ORIGINS`, `CORS_ALLOW_ALL_ORIGINS=False` in production (dev allows all). [VERIFIED] `back:config/settings/production.py:60-61`, `back:config/settings/development.py`
- Rate limiting: DRF anon 20/hour, user 200/hour (shared DB cache); axes lockout; nginx `limit_req` zones. [VERIFIED] see section 5.
- Admin: `/admin/` only from loopback/private ranges at the inner nginx, with `real_ip` from `X-Forwarded-For` trusted for 127.0.0.1 and 172.16.0.0/12. [VERIFIED] `back:nginx/nginx.prod.conf:27-30,113-118`; effectiveness depends on the host proxy setting XFF correctly [PENDING].
- Secrets: env vars only, `SECRET_KEY` required in production; `.env.example` holds placeholders only (no real secrets found by pattern scan). Gitleaks in CI. [VERIFIED] `back:config/settings/production.py:7`, `back:.github/workflows/ci.yml:91-98`
- Dependency/image scanning: Trivy on backend and front images (CRITICAL only, unfixed ignored); landing has Dependabot and a shared Node security audit. No Python dependency audit (pip-audit) and no SAST (Bandit/Semgrep) in back CI. [VERIFIED] `back:.github/workflows/cd-production.yml:81-88`, `page:.github/dependabot.yml`, `page:.github/workflows/ci.yml:45`
- Logging/monitoring: no `LOGGING` config, no Sentry or APM. [VERIFIED]
- Landing lead table: RLS on, no policies, grants revoked from `anon`/`authenticated`; writes via server-side service_role key only; honeypot; no IP/UA stored. [VERIFIED] `page:supabase/leads.sql:27-58`, `page:api/lead.ts:79-111`

## 16. Commercial data available for tracking

| Metric / datum | Source (model.field) | Availability |
|---|---|---|
| Users / signups over time | `users.User.date_joined` | VERIFIED |
| Active vs deleted-pending users | `User.is_active`, `User.deletion_requested_at` | VERIFIED |
| Email verified, onboarding complete | `User.is_email_verified`, `User.onboarding_complete` | VERIFIED |
| Sign-up method (Apple / password vs Google) | `SocialAccount.provider`, `has_password` (derived) | INFERRED |
| Acquisition channel / UTM / platform (web vs iOS vs Android) | none | MISSING |
| Current plan and status | `payments.Subscription.plan`, `.status`, `.is_pro`; `User.is_pro` mirror | VERIFIED |
| Paid period window | `Subscription.current_period_start`, `.current_period_end` | VERIFIED |
| Provider and provider subscription id | `Subscription.payment_method`, `.external_subscription_id` | VERIFIED |
| Conversion date free -> pro | only current `current_period_start` (overwritten on renewal) | MISSING (no history) |
| Churn / expiry | `Subscription.status = "expired"` + `updated_at` (latest only) | INFERRED (no history, purged users disappear) |
| Voluntary cancellation | `status = "cancelled"` never set; Stripe cancellation not synced | MISSING |
| Trials, trial conversion | no trial feature | MISSING (not applicable) |
| Revenue, MRR, amounts, currency, invoices, refunds, failed payments | Stripe only; `PRO_PRICE_USD` env is the configured price | MISSING locally (available at Stripe API) |
| Stripe customer id | not stored | MISSING |
| Usage: scans this month | `Subscription.scans_used`, `.scans_period_start` | VERIFIED (current month only) |
| Usage: scans history and AI cost | `scanner.ScanEntry.created_at`, `.tokens_used` | VERIFIED |
| Engagement: diary, health, water, market, shopping | `DayLog.date`, `DailyHealthLog.created_at`, `WaterLog.date`, `WeeklyMarket.generated_at`, `ShoppingListItem.created_at` | VERIFIED |
| Last login / last seen | `User.last_login` never written; `OutstandingToken.created_at` as proxy | INFERRED |
| Leads / waitlist (pre-signup) | Supabase `public.leads` (`product='okroot'`, `created_at`, `consent_at`, `source`) | VERIFIED (separate store) |
| Landing traffic | GA4 property (`PUBLIC_GA_ID`) | PENDING (GA access) |

## 17. Sensitive data that must stay isolated

- Health data (special-category under Colombian Ley 1581 / GDPR-like regimes): `User.is_celiaca/is_diabetica/is_lactosa`, `weight_kg`, `height_cm`, `birth_date`, `age`, `activity_level`, `fit_goal`, `tdee_kcal`, `daily_calorie_target`; `UserTrigger` (ingredient + condition); `DailyHealthLog.glucose_mg_dl`, `skin_status`, `energy_level`, `notes`; `MealEntry` contents; `ScanEntry.triggered_conditions`, `condition_evaluations`, `analysis_text`, `thumbnail_url`. Must never leave OKRoot through the integration. [VERIFIED] `back:apps/users/models.py:31-62`, `back:apps/diary/models.py:96-131`, `back:apps/scanner/models.py:62-106`
- PII: `User.email`, `name`, `avatar_url`; Stripe `customer_email` sent to Stripe; lead `email`/`name` in Supabase. [VERIFIED]
- Credentials/tokens: password hashes; `SocialAccount.refresh_token_encrypted` (Apple); SimpleJWT `OutstandingToken.token` (full refresh JWTs stored in DB by the blacklist app) [INFERRED library behavior]; `SECRET_KEY` (JWT signing and Fernet key derivation); Stripe secret and webhook secret; Supabase service_role key; Anthropic, Cloudinary, SMTP, Apple `.p8` key. [VERIFIED] names in section 14.
- Payment data: no card data stored locally (PCI stays with Stripe). [VERIFIED] `back:apps/payments/models.py:12-13`
- Client-side: web PWA stores JWTs and the user profile (with health flags) in `localStorage`; Dexie IndexedDB caches diary/health data offline. [VERIFIED] `front:src/features/auth/stores/auth.ts:91`, `front:src/shared/db/db.ts:28-67`

## 18. Risks, vulnerabilities and limitations relevant to integration

| # | Severity | Finding | Reference | Why it matters for integration |
|---|---|---|---|---|
| 1 | High | No local payment/invoice/amount data and no Stripe customer id; revenue exists only in Stripe | `back:apps/payments/models.py` | Lumina OS revenue/MRR for OKRoot must come from Stripe (read-only restricted key) or new local persistence; the backend API cannot supply it |
| 2 | High | Stripe cancellations, refunds, disputes, `past_due` not handled; `cancelled` never set; failed processing returns 200 (no retry) | `back:apps/payments/services.py:305-344`, `back:apps/payments/views.py:103-108` | Subscription status in OKRoot DB can disagree with Stripe; churn and "active paying" counts from the DB are unreliable without reconciliation |
| 3 | High | No service-to-service auth mechanism exists; all endpoints are end-user JWT or public | `back:config/settings/base.py:96-101` | A read-only machine endpoint (API key/HMAC/mTLS, IP allowlist) must be built from scratch; reusing user JWTs is not acceptable |
| 4 | Medium | No subscription history/audit table; single row overwritten; purge hard-deletes user and subscription | `back:apps/payments/services.py:211-218`, `back:apps/users/services.py:429-447` | Historical conversion, churn and cohort metrics are impossible from current data; Lumina OS must snapshot or OKRoot must add an event log |
| 5 | Medium | Global `AnonRateThrottle` (20/h) applies to the Stripe webhook | `back:config/settings/base.py:103-110`, `back:apps/payments/views.py:82-86` | Event bursts can be throttled, delaying state changes Lumina OS would read |
| 6 | Medium | `last_login` never updated; no product analytics in the app | `back:apps/users/views.py:63-73`, `front:package.json` | Activity/DAU/MAU must be derived from domain tables or `OutstandingToken`; consider adding `last_seen` |
| 7 | Medium | Pricing mismatch: USD 4.99/month (back, app) vs COP 59,900/month and COP 449,000/year (landing); no annual plan | `back:config/settings/base.py:233`, `page:src/lib/consts.ts:34-35` | Commercial reporting needs one canonical price source; plan catalog does not exist in DB |
| 8 | Medium | Health data co-located with commercial data on `users.User` | `back:apps/users/models.py:31-62` | Any integration serializer must use an explicit allowlist of fields; reusing `UserProfileSerializer` would leak health data |
| 9 | Medium | Shared Supabase `public.leads` across three products written with a service_role key | `page:supabase/leads.sql:3-13`, `page:api/lead.ts:119-138` | Lead ingestion into Lumina OS must not reuse the service_role key; needs a scoped read path (view, restricted role) |
| 10 | Low | OpenAPI schema and Swagger/Redoc publicly reachable at `/api/schema/` | `back:config/urls.py:28-38`, `back:nginx/nginx.prod.conf:85-91` | Any new internal endpoint added under `api/` will appear in the public schema unless excluded |
| 11 | Low | Webhook dedup is state-based, not by Stripe event id; replay of an old `checkout.session.completed` after expiry could re-grant 30 days (bounded by the SDK 5-minute signature tolerance) | `back:apps/payments/services.py:198-218` | Event-sourced sync to Lumina OS cannot rely on OKRoot having stored event ids |
| 12 | Low | No `LOGGING` config: INFO payment logs likely dropped; no Sentry | `back:config/settings/*` | No log trail to reconstruct billing events for audit |
| 13 | Low | Pro entitlements other than scan quota are front-only (market, insights) | `back:apps/market/views.py:24,73` | "Feature usage by plan" metrics may not match what users actually could access |
| 14 | Low | Web PWA keeps JWTs in `localStorage` | `front:src/features/auth/stores/auth.ts:91` | Not integration-blocking; relevant to overall security posture |
| 15 | Low | No versioning on the API | `back:config/urls.py` | A new integration endpoint should introduce an explicit versioned namespace |

## 19. Reusable vs new work

Reusable:
- `payments.Subscription` fields and `is_pro` property as the core subscription snapshot; `SubscriptionSerializer` minus quota fields is a reasonable shape for a per-user plan view. [VERIFIED] `back:apps/payments/serializers.py:9-59`
- `User.date_joined`, `is_active`, `is_email_verified`, `onboarding_complete`, `deletion_requested_at` for user lifecycle; `ScanEntry` and diary tables for activity aggregates. [VERIFIED]
- drf-spectacular to document a new internal namespace (with `exclude=True` or a separate schema). [VERIFIED] `back:config/settings/base.py:125-150`
- Existing patterns: services layer, `{data, message}` envelope, DB cache for throttling, nginx `limit_req` and IP allowlisting (as used for `/admin/`), Trivy/gitleaks pipeline, dev/stg/main deploy flow. [VERIFIED]
- Stripe already holds full billing history keyed by subscription metadata `user_id`; a Lumina OS-side read-only restricted Stripe key could reconcile revenue without touching OKRoot. [INFERRED] `back:apps/payments/services.py:259-264`

New work needed:
- Machine-to-machine auth for a read-only internal API (e.g. HMAC-signed requests or per-client API key in a new model, plus IP allowlist at nginx, separate throttle scope), under a new versioned prefix (e.g. `api/internal/v1/`), excluded from the public schema.
- Aggregate/read endpoints with explicit field allowlists (no health data): users summary, subscriptions, activity counts.
- Subscription event history table (state transitions with timestamps and source), populated by activate/renew/expire/deletion paths, so churn and conversion survive overwrites and purges (pseudonymous ids after purge).
- Handling of `customer.subscription.updated/deleted`, `charge.refunded`, disputes; set `cancelled`; store Stripe customer id, amount, currency per invoice (or rely on Stripe directly).
- Stripe event id storage for idempotency and returning non-2xx on processing failure; exempt the webhook from anon throttling.
- `last_seen`/`last_login` update on login and token refresh.
- A canonical plan/price catalog (DB or Stripe Price ids) to replace env price and hardcoded front/landing prices.
- Scoped read access to Supabase `public.leads` filtered by `product='okroot'`.

## 20. Open questions and access blockers

- [PENDING] Is the VPS crontab (backup, `expire_subscriptions`, `purge_deleted_accounts`) installed and running in production? Needs host access or maintenance log.
- [PENDING] Stripe account state: number of active subscriptions, whether the Dashboard/Customer Portal is used for cancellations, configured webhook events and endpoint, API version. Needs Stripe dashboard read access.
- [PENDING] Which price is official (USD 4.99 vs COP 59,900 / 449,000)? Docs list it as open (`docs:.docs-sync/last-report.md:36`).
- [PENDING] Production row counts and whether `User.is_pro` and `Subscription.is_pro` are in sync. Needs read-only DB access.
- [PENDING] Whether the host-level reverse proxy sets `X-Forwarded-For` correctly (affects admin allowlist, axes and throttles).
- [PENDING] GA4 property access for landing traffic; Supabase project access for lead counts.
- [PENDING] Are `stg` and `main` deployments actually enabled (`DEPLOY_ENABLED_*` repo variables)?

### Docs vs code mismatches (code wins)

- `docs:docs/decisions-2026-10-02.md:66` says the backend does not handle `invoice.paid`; code handles it (`back:apps/payments/services.py:336-337`). Stale.
- `docs:product-2026-11-28.md:18` lists "Mercado (Pro)"; backend does not gate market by plan (`back:apps/market/views.py:24,73`), only the front does.
- `docs:data-model-2026-11-28.md:69` describes `external_subscription_id` as "dedupe de webhooks"; it dedupes only by state, not by event (see section 12).
- `docs:docs/decisions-2026-10-02.md:56` still mentions ARS / MercadoPago pricing; removed in code (`back:apps/payments/models.py:32-35`).
- `back:README.md:292` says both payment providers are mocked in tests; only Stripe remains (already noted by `docs:.docs-sync/last-report.md:29`).

## Evidence index

- okroot-back: `config/urls.py`, `config/settings/base.py`, `config/settings/production.py`, `config/settings/development.py`, `config/middleware.py`, `apps/payments/{models,constants,urls,views,services,signals,serializers,admin}.py`, `apps/payments/management/commands/expire_subscriptions.py`, `apps/users/{models,authentication,crypto,urls,views,services,tokens,utils,admin,serializers}.py`, `apps/users/management/commands/purge_deleted_accounts.py`, `apps/{diary,scanner,recipes,market,sync,insights}/models.py`, `apps/scanner/{views,services}.py`, `apps/market/views.py`, `schema.yml`, `railway.json`, `Procfile`, `Dockerfile.prod`, `docker-compose.prod.yml`, `entrypoint.sh`, `nginx/nginx.prod.conf`, `ops/install-cron.sh`, `ops/expire-subscriptions.sh`, `requirements/*.txt`, `.env.example` (names only), `.github/workflows/*.yml`, `README.md`, `docs/DEPLOYMENT.md`, `.gitignore`.
- okroot-front: `package.json`, `.env.example` (names only), `capacitor.config.ts`, `src/shared/api/client.ts`, `src/shared/lib/{platform,secureStorage}.ts`, `src/features/auth/stores/auth.ts`, `src/features/payments/{constants.ts,api/paymentsApi.ts,types/payments.ts}`, `src/shared/db/db.ts`, `src/shared/components/ErrorBoundary.tsx`, `docs/DESIGN-SYSTEM.md`, `.github/workflows/cd-production.yml`.
- okroot-page: `package.json`, `api/lead.ts`, `supabase/leads.sql`, `vercel.json`, `src/components/Analytics.astro`, `src/lib/consts.ts`, `src/components/Pricing.astro`, `CLAUDE.md`, `.env.example` (names only), `.github/workflows/ci.yml`.
- okroot-docs: `context-2026-11-28.md`, `data-model-2026-11-28.md`, `product-2026-11-28.md`, `roadmap-2026-11-29.md`, `status-2026-11-29.md`, `docs/decisions-2026-10-02.md`, `docs/commercial-2026-10-02.md`, `.docs-sync/last-report.md`.
