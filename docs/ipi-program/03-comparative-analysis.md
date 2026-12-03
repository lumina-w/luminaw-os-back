# Comparative analysis: TerraCore, OKRoot, Mikairo, blog and Lumina OS

Date: 2026-12-01. Phase 1 (audit and design only). Sources: the per-system reports `01-audit-terracore.md`, `01-audit-okroot.md`, `01-audit-mikairo.md`, `01-audit-blog.md` and `02-audit-lumina-os.md`. Every fact below is traced to file references in those reports.

Labels: `[VERIFIED]` seen in code at the audited ref, `[INFERRED]` reasoned from code, `[PENDING]` needs runtime, provider or business confirmation, `[PROPOSAL]` design suggestion pending approval.

## 1. Refs audited

| System | Repos | Ref audited |
|---|---|---|
| TerraCore | terracore-back, terracore-front, terracore-page, terracore-docs | origin/main: fcf19d9, c7a1f9a, 8fb1143, 3586bb9 |
| OKRoot | okroot-back, okroot-front, okroot-page, okroot-docs | origin/main: 977ab13, 276b454, f228720, b4c3ec7 |
| Mikairo | mikairo-back, mikairo-front, mikairo-page, mikairo-docs | origin/main: 6078328, 1c5116c, b87c219, 70933dd |
| Blog and corporate site | blog-w, luminaw-page, luminaw-docs | origin/main: 255ce99, fe65b98, 0b1d554 |
| Lumina OS | luminaw-os | origin/main: 517f3a6 (local fetch is stale) |

Limitation: the GitHub CLI was not authenticated in the audit environment and `git fetch` was not possible for luminaw-os, so remote tips newer than the local refs were not seen. `[PENDING]`

## 2. Side-by-side matrix

| Dimension | TerraCore | OKRoot | Mikairo | Blog (blog-w) | Lumina OS |
|---|---|---|---|---|---|
| Business model | B2B SaaS (farms) | B2C freemium (food scanner) | B2C free (habits) | Content, no monetization | Internal back-office |
| Backend | Django 6.0, DRF 3.18, Py 3.14 | Django 5.1, DRF 3.15 | Django 5.2, DRF 3.18, allauth headless | Next.js 15 + Prisma 6 | Django 5.x, server-rendered |
| DB | PostgreSQL 16 | PostgreSQL 16 | PostgreSQL 16 | Supabase Postgres | PostgreSQL (SQLite fallback) |
| Async | Celery + Redis + beat, APScheduler | VPS crontab + management commands | Celery + Redis + beat | None (in-request) | None |
| Hosting | Hostinger VPS, Docker Compose, Cloudflare | Hostinger VPS, Docker Compose | Hostinger VPS, Docker Compose, Cloudflare | Vercel | Railway, Cloudflare proxy |
| Environments | dev, stg, prod | dev, stg, prod | stg, prod (prod status `[PENDING]`) | Vercel dev/stg/prod | prod only |
| API prefix / versioning | `/api/v1/` path | `/api/<area>/`, unversioned | `/api/v1/` path | `/api/*`, unversioned | none |
| OpenAPI | drf-spectacular, staff-only | committed `schema.yml`, schema endpoint publicly reachable | contract-first OpenAPI 3.1, checksummed copies + contract test | none | none |
| User auth | SimpleJWT (24 h access in localStorage, refresh cookie) | SimpleJWT (60 min, localStorage on web) | Session cookie + CSRF | NextAuth JWT session | Django session |
| Roles | admin, operator, readonly + plan permissions | staff only | owner-scoped, no roles | single admin by env email | `login_required` only |
| Tenant model | `core.Tenant` (org = customer) | none, User = customer | none, User = customer | none | n/a |
| Service-to-service auth | none | none | none | none | none |
| Plans | semilla, profesional, enterprise | free, pro | none | none | none |
| Subscription storage | fields on `Tenant` | `payments.Subscription` (1:1 User) | none | none | none |
| Subscription states | trial, active, past_due, cancelled | active, cancelled (never set), expired | n/a | n/a | n/a |
| Trials | 14 days, no card | none | none | none | n/a |
| Payments stored locally | `billing.Payment` (amount_in_cents, COP implicit) | none (Stripe only) | none | none | none |
| Provider | Wompi (recurring tokenized card) | Stripe Checkout (subscription mode) | none | none | none |
| Inbound webhooks | Wompi: checksum, 300 s window, state idempotency, no event store | Stripe: signature, state idempotency, errors answered 200, throttled | none | none | none |
| Outbound webhooks | none | none | none | none | none |
| Activity signals | `last_login` (~15 min), `AuditEvent` | `last_login` never written; domain tables (scans, diary) | `last_login`, `AuditLog`, habit/focus logs | `createdAt`, engagement tables | n/a |
| History of commercial state | none (overwritten) | none (overwritten; purge cascades) | hard purge after 7 days | n/a | n/a |
| Security tooling | CodeQL, gitleaks, Trivy, Dependabot | gitleaks, Trivy (critical only) | pip-audit, bandit, gitleaks, Dependabot | gitleaks | none, no CI |
| Sensitive domain data | farm finance, workers, identity docs | health data on `User` (diabetes, celiac, weight, glucose) | habit data treated as health-sensitive | OAuth tokens in plaintext | will hold aggregated data of all products |

## 3. Common patterns

- `[VERIFIED]` Three products share the same backend family: Django + DRF + PostgreSQL 16 on a Hostinger VPS with Docker Compose, GHCR images pinned by digest, the `dev -> stg -> main` flow and the shared `lumina-w/agents` workflows. A single Django reference implementation of the integration (auth class, pagination, problem details, outbox) can serve all three.
- `[VERIFIED]` All three use drf-spectacular and nginx-restricted admin locations (loopback and private ranges). The nginx restricted-location pattern is reusable for the internal namespace.
- `[VERIFIED]` None of the five systems has any machine-to-machine authentication. This must be built everywhere; nothing can be reused as-is.
- `[VERIFIED]` Commercial state is overwritten in place in every product. No product keeps a status history, so churn, conversion and retention cannot be reconstructed for the past. History only starts the day an event log is added.
- `[VERIFIED]` Every product is behind Cloudflare DNS/proxy or Vercel; this is a usable control point for an edge authentication layer.
- `[VERIFIED]` Landings (terracore-page, okroot-page, luminaw-page) write leads to a single shared Supabase table `public.leads` with the service role key. Mikairo's landing uses an external Google Form instead.

## 4. Architectural and functional differences

| Area | Difference | Consequence for integration |
|---|---|---|
| Customer unit | TerraCore bills an organization (`Tenant`); OKRoot and Mikairo bill (or will bill) an individual `User` | The contract needs a neutral `account` entity with `account_type: organization or individual` |
| Payment source of truth | TerraCore stores payments locally; OKRoot does not (only Stripe has amounts) | OKRoot must persist payment facts before it can comply with a provider-agnostic contract `[PROPOSAL]` |
| Currency | TerraCore COP (implicit, not stored per row); OKRoot USD in backend, COP on landing | Contract must carry ISO 4217 currency on every amount; Lumina OS must normalize for consolidated MRR |
| Billing cadence | TerraCore every 30 days from activation; OKRoot Stripe monthly; landing advertises an OKRoot annual plan that the backend does not have | `billing_interval` and `interval_count` are required fields; MRR normalization must handle annual |
| Non-cash customers | TerraCore `LicenseCode` grants paid plans without payment | `billing_source: provider or license or manual` field; license accounts are excluded from MRR but counted as active customers |
| Deletion | TerraCore cascades payments on tenant delete; OKRoot hard-deletes users and subscriptions; Mikairo purges after 7 days | Lumina OS must receive lifecycle events before erasure, and must itself honour erasure (see section 9) |
| API maturity | Mikairo has a contract-first, checksum-verified OpenAPI process; OKRoot has no versioning | Mikairo's contract pattern is the model for the standard `[PROPOSAL]` |
| Async capability | TerraCore and Mikairo have Celery; OKRoot only cron | Outbox writes must be synchronous in the same DB transaction (no worker needed), which fits all three |

## 5. Fields and states that can be standardized

### 5.1 Canonical subscription status `[PROPOSAL]`

| Canonical | Meaning | TerraCore | OKRoot | Mikairo |
|---|---|---|---|---|
| `trialing` | In a free trial of a paid plan | `billing_status=trial` | not used | not used |
| `active` | Entitled and in good standing | `billing_status=active` | `plan=pro, status=active` | not used |
| `past_due` | Payment failed, still in grace | `billing_status=past_due` | not represented `[VERIFIED]` gap | not used |
| `canceled` | Ended by customer or operator | `billing_status=cancelled` | `cancelled` never set `[VERIFIED]` gap | not used |
| `expired` | Ended because the period lapsed without renewal | not represented (trial expiry without card goes read-only) `[INFERRED]` | `free/expired` | not used |
| `free` | On a non-paid plan, no subscription obligation | not applicable | `plan=free, status=active` | every user |

Plus orthogonal flags: `cancel_at_period_end` (TerraCore `cancellation_requested_at` set, effective at `cancellation_effective_at`), `billing_source` (`provider`, `license`, `manual`).

### 5.2 Canonical entities `[PROPOSAL]`

| Entity | TerraCore source | OKRoot source | Mikairo source |
|---|---|---|---|
| Account | `core.Tenant` | `User` | `accounts.User` |
| Account member count | `accounts.User` per tenant | 1 | 1 |
| Plan | `Tenant.plan` + `PLAN_AMOUNTS_CENTS` | `Subscription.plan` + env `PRO_PRICE_USD` | implicit `free` |
| Subscription | `Tenant` billing fields | `payments.Subscription` | none |
| Payment | `billing.Payment` | none locally (to be built) | none |
| Activity | `User.last_login`, `AuditEvent` | `ScanEntry`, diary tables, token issue time | `last_login`, `HabitLog`, `FocusSession` |
| Lifecycle event | none (to be built) | none (to be built) | `core.registry` hooks (reusable) |

## 6. Particularities requiring adapters

- TerraCore: subscription is spread over `Tenant` fields; adapter composes a subscription object. `User.trial_status` and `User.subscription_status` duplicate tenant state and diverge, the adapter must read only `Tenant` `[VERIFIED]`. The existing console MRR counts trials and cancelled tenants and must not be reused `[VERIFIED]`.
- OKRoot: Stripe is the only holder of amounts; adapter needs a locally persisted invoice/payment table fed by webhooks. `User.is_pro` is a denormalized mirror, ignore it. Health fields on `User` must be excluded by an allowlist serializer `[VERIFIED]`.
- Mikairo: no commercial model; adapter exposes accounts as `free` and activity aggregates only. Old brand identifiers (`kairo`) remain in code; the product identifier in the contract must be `mikairo` `[VERIFIED]`.
- Blog: not a product with customers; adapter is optional and aggregate-only (readers, newsletter subscribers from Brevo, engagement) `[PROPOSAL]`.
- Leads: shared Supabase table with live schema drift from the committed DDL `[INFERRED]`; needs its own read-only adapter (view + restricted role) rather than the product contract `[PROPOSAL]`.

## 7. Incompatibilities

| Incompatibility | Systems | Resolution path `[PROPOSAL]` |
|---|---|---|
| Different user auth schemes (JWT vs session) | all | Internal API uses its own auth class; user auth classes are never accepted on the internal namespace |
| Unversioned API | OKRoot | Internal namespace carries its own version (`/internal/commercial/v1`), independent of the public API |
| Currency mismatch between landing and backend | OKRoot | Business decision on the canonical price catalogue (see `10-pending-decisions.md`) |
| Enterprise price "a la medida" on landing vs hard-coded 10M COP | TerraCore | Same as above |
| Lumina OS `Product` refactor pending on an unmerged branch | Lumina OS | Merge or close that branch before adding the integration app |
| Lumina OS seed omits Mikairo | Lumina OS | Add Mikairo when creating `ProductSource` records |
| Lumina OS egress IPs on Railway are not static `[INFERRED]` | Lumina OS vs products | Network control cannot rely on a source IP allowlist alone; use edge authentication (Cloudflare Access service token or mTLS) `[PENDING]` decision |

## 8. Commercial data available and missing per product

| Datum | TerraCore | OKRoot | Mikairo | Blog |
|---|---|---|---|---|
| Registered accounts and signup date | Yes | Yes | Yes | Yes (readers) |
| Organization | Yes | n/a | n/a | n/a |
| Users per account | Yes | n/a | n/a | n/a |
| Current plan and status | Yes | Yes (cancel and past_due missing) | n/a (free) | n/a |
| Trial start/end | Yes (start = signup) | n/a | n/a | n/a |
| Renewal date | `next_billing_date` | `current_period_end` | n/a | n/a |
| Successful payments with amount | Yes | No (Stripe only) | n/a | n/a |
| Failed payments | Yes (`declined`, `error`) | No | n/a | n/a |
| Refunds | No | No | n/a | n/a |
| Status history | No | No | No | n/a |
| Cancellation date and reason | Date yes, reason no | No | Deletion date yes | n/a |
| Last activity | `last_login` | No (`last_login` dead) | `last_login` + logs | No |
| Feature adoption | Derivable (animals, crops, finance usage) | Derivable (scans, diary, recipes) | Derivable (habits, focus, imports) | Engagement counts |
| Acquisition channel / UTM | No | No | No | Outbound UTM only |

## 9. User, active user, customer, organization, paying customer and churned customer

These definitions are `[PROPOSAL]` and apply to every product; they are reproduced in the standard (`06-internal-product-integration-standard.md`, section 6).

| Term | Definition | TerraCore | OKRoot | Mikairo |
|---|---|---|---|---|
| Registered user | A person with a login identity in the product, not deleted | `accounts.User` with tenant | `User` | `accounts.User` without `deleted_at` |
| Active user (window W) | Registered user with at least one qualifying product action in the last W days (W = 1, 7, 30 for DAU, WAU, MAU). A login alone counts only where no better signal exists | login or data write | scan, diary entry, or token refresh | habit log or focus session |
| Inactive user | Registered user who is not active in the 30 day window | | | |
| Customer account | The unit a subscription belongs to and that would be invoiced | `Tenant` | `User` | `User` |
| Organization | A customer account that groups several users | `Tenant` | not applicable | not applicable |
| Trial customer | Customer account whose current subscription status is `trialing` | `billing_status=trial` | none | none |
| Paying customer | Customer account with a subscription in `active` or `past_due`, on a paid plan, with `billing_source=provider` or `manual` and at least one successful payment | approved `Payment` exists | Pro with paid invoice | none |
| Licensed customer | Paid plan granted with `billing_source=license`; counted as active customer, excluded from MRR | `LicenseCode` redeemed | none | none |
| Churned customer | Previously paying customer whose paid subscription reached `canceled` or `expired` and who has not returned to `active` within the period | `cancelled` | `expired` after Pro | none |
| Deleted account | Account erased at the customer's request; only a pseudonymous tombstone may remain | tenant deletion | purge | purge |

## 10. Technical dependencies

- Product-side history (outbox) must exist before any churn, retention or conversion metric is trustworthy.
- OKRoot local payment persistence must exist before OKRoot revenue can flow through the standard contract.
- Lumina OS hardening (fail-closed settings, roles, MFA, staging, CI) must precede ingestion of product data.
- Edge authentication choice (Cloudflare Access or mTLS) depends on the Cloudflare plan and on Railway egress behaviour `[PENDING]`.
- The shared `lumina-w/agents` workflows and `dev-standards` scope lists must include Mikairo and luminaw-os (`dev-standards/docs/release-standard.md` lists eight repos, Mikairo is absent) `[VERIFIED]`.

## 11. Security and privacy risks (consolidated)

| # | Risk | Severity | Systems |
|---|---|---|---|
| R1 | No M2M authentication anywhere; the temptation is to reuse user JWTs or the Supabase service role key | High | all |
| R2 | Health-sensitive data sits next to commercial data (`User` in OKRoot; habit data in Mikairo); reusing public serializers would leak it | High | OKRoot, Mikairo |
| R3 | Lumina OS fails open (`DEBUG` defaults to true, hard-coded fallback `SECRET_KEY`), single-tier authorization, no MFA | High | Lumina OS |
| R4 | Revenue history lost on deletion (`Payment.tenant` CASCADE in TerraCore; OKRoot purge cascade) | High | TerraCore, OKRoot |
| R5 | OKRoot webhook answers 200 on processing errors, cancellations and refunds unhandled: local state diverges from Stripe | High | OKRoot |
| R6 | Shared `public.leads` written by four sites with the service role key; DDL drift | High | landings |
| R7 | No status history: churn and retention cannot be computed retroactively | Medium | all |
| R8 | Webhooks keep no event log and do not verify amount/currency against the payment | Medium | TerraCore, OKRoot |
| R9 | Access tokens in `localStorage` (XSS impact) | Medium | TerraCore, OKRoot web |
| R10 | Consolidating data in Lumina OS creates a new processing purpose and a higher-value target | Medium | all |
| R11 | OKRoot schema endpoint publicly reachable; internal routes could leak into it if added naively | Low | OKRoot |
| R12 | Old brand identifiers and docs drift | Low | Mikairo |

## 12. Changes needed per repository `[PROPOSAL]`

| Repo | Changes |
|---|---|
| terracore-back | Internal namespace + M2M auth class; allowlisted serializers; commercial event outbox written on every plan/status/payment change; change `Payment.tenant` to `PROTECT` or soft-delete tenants; correct MRR definition; persist Wompi events and check amount/currency |
| okroot-back | Internal namespace + M2M auth; persist invoices/payments and Stripe customer id; handle `customer.subscription.updated/deleted`, `invoice.payment_failed`, refunds; event-id idempotency; non-2xx on processing failure; exempt webhook from anon throttle; outbox; write `last_login` or `last_seen_at`; exclude internal routes from the public schema |
| mikairo-back | Internal namespace + M2M auth; cross-user read-only selectors with allowlisted aggregates; outbox events from `core.registry` before purge; internal contract authored in mikairo-docs; privacy policy update |
| mikairo-docs, okroot-docs, terracore-docs | Document the internal API and the new processing purpose |
| luminaw-os | Hardening; `integrations` app (sources, accounts, subscriptions, payments, events, snapshots, sync runs); pull client; management commands + cron; reconciliation; dashboards; erasure propagation |
| luminaw-page / Supabase | Reconcile `leads.sql` with the live table; read-only role + view for Lumina OS; rate limit on `/api/contact` |
| blog-w | Optional aggregate endpoint or read-only DB role; inbound UTM capture |
| dev-standards | Publish the Internal Product Integration Standard; add Mikairo and luminaw-os to the scope lists |
| agents | Optional shared CI job running the contract test kit |
