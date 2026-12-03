# Integration architecture proposal: products to Lumina OS

Date: 2026-12-01. Status: **PROPOSAL, not approved.** Every design choice here is recorded as a proposed ADR in `09-architecture-decision-records.md` and every open choice is listed in `10-pending-decisions.md`.

## 1. Goals and non-goals

Goals:
- Give Lumina OS a consolidated, near-real-time, historically complete view of accounts, subscriptions, payments, revenue, activity and churn for every product.
- Keep each product independent: Lumina OS being down, slow or compromised must not affect product availability or let an attacker write into a product.
- Read-only by default, least privilege, minimum personal data.
- One contract for every product, current and future, regardless of stack.

Non-goals (this phase and the first implementation):
- No writes from Lumina OS into products (no remote plan changes, refunds or user management).
- No shared databases, no database replication, no direct DB credentials handed to Lumina OS for product databases.
- No reuse of public API endpoints or public serializers.
- No real-time streaming infrastructure (Kafka, queues) until volume justifies it.

## 2. Options evaluated for synchronization

| Option | How it works | Pros | Cons | Verdict |
|---|---|---|---|---|
| A. Periodic snapshot polling | Lumina OS calls `GET /accounts?updated_since=` etc. on a schedule | Simple; products stay passive; easy reconciliation | Loses intermediate transitions (trial to active to canceled inside one interval); no history for overwritten state; load grows with data | Necessary for reconciliation, insufficient alone |
| B. Push webhooks (product to Lumina OS) | Product POSTs signed events to a Lumina OS endpoint | Low latency; captures transitions | Lumina OS must expose a public inbound endpoint; products need retry queues and dead letters; Lumina OS downtime loses events unless every product builds durable retries; adds outbound coupling to all products | Not recommended as the primary channel |
| C. Event-driven broker | Products publish to a broker (queue/stream); Lumina OS consumes | Decoupled; replayable | New infrastructure to run and secure; overkill for current volume; vendor choice | Deferred |
| D. **Hybrid: pulled outbox feed + snapshot reconciliation** | Each product writes commercial events to a local append-only outbox in the same DB transaction as the state change; Lumina OS pulls `GET /events?after=<cursor>` every few minutes and runs a daily full snapshot reconciliation | Captures every transition durably at the source; products never call Lumina OS (no inbound attack surface on Lumina OS, no outbound coupling); Lumina OS downtime only delays, never loses; replay is trivial (rewind cursor); no new infra | Latency equals poll interval (minutes); products must add an outbox table | **Recommended** |

Optional later extension of D: a signed, payload-free "nudge" webhook (`{"product":"terracore","latest_cursor":"..."}`) to trigger an immediate pull. It carries no data, so a forged or replayed nudge only causes an extra pull.

## 3. Target architecture

```
                     Cloudflare edge (per product hostname)
                     - Access service token or mTLS required on /internal/*
                     - WAF rule: /internal/* only from authenticated service
                                   |
 +------------------+     HTTPS    |     +-----------------------------------------+
 |   Lumina OS      | -----------> +---> | Product backend (TerraCore, OKRoot, ...) |
 |   (Railway)      |  pull only         |  nginx: location /internal/ restricted   |
 |                  |                    |  Django: InternalServiceAuthentication   |
 |  integrations    |                    |    (signed JWT assertion, scopes, aud)   |
 |   - ProductSource|                    |  Internal views (read-only, allowlisted) |
 |   - SyncRun      |                    |  commercial_outbox (append-only table)   |
 |   - Ext* tables  |                    |  Domain DB (never exposed)               |
 |   - Metrics      |                    +-----------------------------------------+
 |  cron worker     |
 |  dashboards      |       Blog / leads: separate read-only adapters (view + role
 +------------------+       or small aggregate endpoint), same auth model
```

Key properties:
- **Direction:** only Lumina OS initiates connections. Products never hold Lumina OS credentials. `[PROPOSAL]`
- **Namespace:** `/internal/commercial/v1/` on each product backend, separate from the public `/api/` tree, excluded from the public OpenAPI schema, routed by nginx through a dedicated `location` block with its own rate limit. `[PROPOSAL]`
- **Not private by namespace:** the path is reachable on the public hostname unless the edge and nginx rules block it, so security relies on three independent layers: edge authentication, nginx restriction, application-level signed-assertion authentication with scopes. Any one layer failing must not expose data. `[PROPOSAL]`
- **Read model in Lumina OS:** Lumina OS stores its own copy of the commercial facts (`Ext*` tables) and computes metrics from that copy. Dashboards never call products live, so product load and availability are independent of dashboard use.

## 4. Service-to-service communication

### 4.1 Contract and namespace
- Versioned path: `/internal/commercial/v{major}/`. Minor, backward-compatible additions do not change the path; the `/meta` endpoint reports `contract_version` (semver). `[PROPOSAL]`
- One OpenAPI 3.1 document (`07-openapi-internal-commercial-v1.yaml`) authored centrally and copied into each product with a checksum, following the Mikairo contract-first pattern (`mikairo-back/contract/`, `core/tests/test_contract.py`) `[VERIFIED pattern]`.
- Capabilities negotiation: `/meta` lists which optional resources the product implements (`subscriptions`, `payments`, `plans`, `organizations`, `activity`), so Mikairo can be compliant without billing.

### 4.2 Machine-to-machine authentication options

| Option | Description | Strengths | Weaknesses |
|---|---|---|---|
| OAuth 2.0 Client Credentials (RFC 6749 4.4) with an authorization server | Lumina OS obtains an access token from an AS, products validate it | Standard, scopes, central revocation | No AS exists; running one (Keycloak, Auth0, Cloudflare) adds a dependency and a new critical system |
| **Self-signed JWT client assertion (RFC 7523 style, `private_key_jwt` without AS)** | Lumina OS signs a short-lived JWT (Ed25519/ES256) per request: `iss=lumina-os`, `aud=<product>`, `scope`, `iat`, `exp` (60 s), `jti`. Products verify with a pinned public key set | Products store only public keys (a product breach leaks no credential); per-product audience; scopes; replay protection via `jti` cache; rotation by `kid`; zero new infrastructure; upgradeable to a real AS later without changing product verification logic much | Lumina OS private key becomes a crown jewel (mitigated by secret storage and rotation) |
| HMAC request signing (shared secret per product) | Signature over method, path, query, timestamp, nonce, body hash | Very simple; Mikairo and TerraCore already use HMAC helpers | Shared secret on both sides; product compromise leaks a credential usable against that product; no standard scopes |
| Static API key | Bearer key in header | Simplest | Replayable, no expiry, weakest; not acceptable as sole control |
| mTLS | Client certificate verified at nginx or Cloudflare | Strong channel binding | Certificate lifecycle management; Railway client cert support `[PENDING]` |

**Recommendation `[PROPOSAL]`:** signed JWT client assertion at the application layer, plus an edge layer (Cloudflare Access service token or Cloudflare mTLS) on `/internal/*`. The application layer is portable across stacks; the edge layer stops unauthenticated traffic before it reaches the VPS. Final choice is pending (see `10-pending-decisions.md`, D2 and D3).

### 4.3 Authorization (least privilege)
Scopes, granted per product and per Lumina OS deployment:

| Scope | Grants |
|---|---|
| `commercial.meta:read` | `/meta`, `/health` |
| `commercial.accounts:read` | `/accounts`, `/accounts/{id}` (no PII unless `commercial.contacts:read`) |
| `commercial.contacts:read` | Billing contact name and email on B2B organization accounts only. Off by default |
| `commercial.subscriptions:read` | `/subscriptions`, `/plans` |
| `commercial.payments:read` | `/payments` |
| `commercial.events:read` | `/events` |
| `commercial.activity:read` | `/activity/daily` (aggregates only) |

No write scope exists in v1. A request whose token lacks the scope gets `403` with problem type `insufficient_scope`.

### 4.4 Compatibility across stacks
- The contract uses only HTTP, JSON, RFC 3339 timestamps (UTC), ISO 4217 currency codes, integer minor units, opaque string IDs and RFC 9457 problem details. Nothing is Django-specific.
- A reference implementation for Django/DRF (auth class, cursor paginator, problem renderer, outbox model and writer) is proposed as a small shared package so the three Django products do not each reinvent it. For a Next.js or other stack (blog), the same contract is implemented natively. `[PROPOSAL]`

## 5. Data flow and storage in Lumina OS

### 5.1 Sync loop `[PROPOSAL]`
1. **Event pull** (every 5 minutes per product, configurable): `GET /events?after=<cursor>&limit=500` until `has_more=false`. Each event is applied idempotently by `event_id`; the cursor is stored only after the batch commits.
2. **Incremental snapshot** (hourly): `GET /accounts|subscriptions|payments?updated_since=<watermark - 10 min overlap>`; upsert by `(product, external_id)`.
3. **Full reconciliation** (daily, off-peak): full paginated pull of accounts and subscriptions; diff against local copy; differences are corrected and counted in `SyncRun.drift_count`; drift above a threshold raises an alert.
4. **Activity aggregates** (daily): `GET /activity/daily?date=<yesterday>`; stored as daily snapshots, never recomputed from raw user events.
5. **Metric computation** (after each daily run): Lumina OS computes derived indicators into `MetricSnapshot` rows.

### 5.2 Lumina OS models (new `integrations` app) `[PROPOSAL]`
- `ProductSource` (product slug, base URL, key id, enabled, capabilities, contract_version, last_cursor, last_success_at).
- `SyncRun` (source, kind: events/incremental/full/activity, started/finished, status, pages, records, drift_count, error_code).
- `ExternalAccount` (source, external_id, account_type, plan_code, created_at, deleted_at, country, optional FK to the existing `Client` model for B2B accounts).
- `ExternalSubscription`, `ExternalPayment` (amount_minor, currency), `ExternalPlan`.
- `CommercialEvent` (source, event_id unique, type, occurred_at, payload) as the immutable history in Lumina OS.
- `ActivityDaily` (source, date, registered, active_1d/7d/30d, feature counters).
- `MetricSnapshot` (source or `all`, metric, period, value, currency, computed_at, inputs_hash).
- `FxRate` (date, currency, rate to reporting currency) for consolidated revenue.

### 5.3 Source of truth

| Datum | Source of truth | Lumina OS role |
|---|---|---|
| Account existence, plan, subscription state | Product DB | Replica, read-only |
| Payment amount and status | Product DB (which itself reconciles with Wompi/Stripe) | Replica |
| Provider-side disputes/fees | Payment provider | Out of scope v1 |
| Commercial history | Product outbox from go-live; Lumina OS `CommercialEvent` is the long-term archive | Archive |
| Derived metrics (MRR, churn, ...) | Lumina OS | Owner |
| CRM pipeline (clients, opportunities) | Lumina OS (`Client`, `Opportunity`) | Owner |
| Leads | Supabase `public.leads` | Replica via read-only view |

### 5.4 Retention `[PROPOSAL]`
- `CommercialEvent`, `ExternalPayment`: retained for the legal accounting period (Colombia commercial books: 10 years `[PENDING legal confirmation]`) in pseudonymous form.
- Product outbox: 90 days after Lumina OS acknowledges (cursor beyond event) then pruned by the product.
- `SyncRun`: 180 days.
- Account-level PII (only B2B billing contacts, if approved): until erasure request or 24 months after churn.
- Erasure: an `account.erased` event makes Lumina OS replace identifying fields with a tombstone while keeping pseudonymous financial facts.

## 6. Reliability

- **Retries:** exponential backoff with jitter (1 s, 4 s, 16 s, max 5 attempts) on network errors, `429` and `5xx`; honour `Retry-After`. No retry on `4xx` other than `408`/`429`.
- **Idempotency:** every event has a product-generated UUID `event_id`; Lumina OS has a unique constraint on `(source, event_id)`; snapshot upserts are keyed by `(source, external_id)` and guarded by `updated_at` (never overwrite newer with older).
- **Replay protection:** assertion `exp` of 60 s, `jti` cached by the product for 120 s, clock skew tolerance 30 s.
- **Consistency:** events are written in the same DB transaction as the state change (transactional outbox), so an event exists if and only if the change committed. Cursor is a monotonically increasing sequence (`BIGSERIAL`), not a timestamp.
- **Failure detection:** `SyncRun` status per source; alert if no successful event pull for 30 minutes, if reconciliation drift above 0.5 percent, or if `/meta` reports an unsupported major version.
- **Recovery:** rewind cursor (events are idempotent); trigger a full reconciliation; outbox retention (90 days) bounds the maximum recoverable outage.
- **Availability independence:** Lumina OS outages delay data only. Product internal endpoints have a dedicated, low rate limit and query budget (`statement_timeout`) so a misbehaving Lumina OS cannot degrade the product.

## 7. Commercial indicators

Raw facts come from products; every indicator below is derived in Lumina OS from replicated facts. Definitions are `[PROPOSAL]`; feasibility per product reflects the audit.

| Indicator | Definition / formula | Inputs | TerraCore | OKRoot | Mikairo |
|---|---|---|---|---|---|
| Registered customers | Count of accounts not deleted at period end | accounts | Yes | Yes | Yes |
| Active / inactive users | Users with qualifying activity in W days (product-reported aggregate) | activity/daily | Yes | Yes after `last_seen` fix | Yes |
| Trial customers | Accounts with subscription `trialing` at time t | subscriptions | Yes | n/a | n/a |
| Paying customers | Accounts `active` or `past_due`, paid plan, billing_source in (provider, manual), at least one succeeded payment | subscriptions, payments | Yes | After payment persistence | n/a |
| Active subscriptions | Subscriptions in `trialing`, `active`, `past_due` | subscriptions | Yes | Yes | n/a |
| Canceled / expired subscriptions | Count by status and by `ended_at` in period | subscriptions, events | Yes (history from go-live) | Partial until cancel handling | n/a |
| Successful / failed payments | Count and sum of payments by status in period | payments | Yes | After persistence | n/a |
| Plans contracted | Distribution of active subscriptions by plan_code | subscriptions | Yes | Yes | n/a |
| Renewal dates | `current_period_end` of active subscriptions | subscriptions | Yes | Yes | n/a |
| Commercial history | Ordered `CommercialEvent` per account | events | From go-live | From go-live | From go-live |
| Revenue per product | Sum of `succeeded` payment `amount_minor` minus refunds, per currency, by `paid_at` month; consolidated using `FxRate` at payment date | payments, fx | Yes | After persistence | n/a |
| MRR | Sum over paying subscriptions of normalized monthly amount: `amount_minor * (30.4375 / interval_days)` for day intervals, `/12` for annual, excluding `trialing`, `license`, and subscriptions with `cancel_at_period_end` only after their end date | subscriptions, plans | Yes (fixing console definition) | Yes | n/a |
| ARR | `MRR * 12` | MRR | derived | derived | n/a |
| Logo churn rate (month) | Paying customers at start of month who churned during month / paying customers at start of month | events | From go-live | From go-live | n/a |
| Revenue churn (gross MRR churn) | MRR lost from churn + contraction in month / MRR at start of month | events, MRR | From go-live | From go-live | n/a |
| Net revenue retention | (Start MRR + expansion - contraction - churn) / start MRR | events, MRR | From go-live | From go-live | n/a |
| Cohort retention | Share of a signup-month cohort still active (users) or paying (customers) after N months | accounts, activity, events | Yes | Yes | Users only |
| Trial-to-paid conversion | Trials ending in period that reached first succeeded payment within 7 days of trial end / trials ending in period | events, payments | Yes | n/a | n/a |
| Free-to-paid conversion | Accounts upgraded from free to paid plan in period / free accounts at start of period | events | n/a | From go-live | n/a |
| Lead-to-customer conversion | Leads won and matched to an account / leads created in period | leads, accounts | Requires identity matching decision | same | same |
| Activity and adoption | DAU/WAU/MAU, stickiness DAU/MAU, feature adoption = accounts using feature f in 30 days / active accounts | activity/daily | Yes | Yes | Yes |

Rules:
- Raw facts (`accounts`, `subscriptions`, `payments`, `events`, `activity`) are stored once; indicators are stored separately in `MetricSnapshot` with the definition version used, so a formula change never rewrites history silently.
- Indicators that need history are only valid from the outbox go-live date; dashboards must show that boundary.
- MRR is reported per currency and consolidated in a reporting currency (proposed COP) with the FX source recorded (`10-pending-decisions.md`, D9).

## 8. What is reused vs built

| Reused | Built |
|---|---|
| Django/DRF stacks, drf-spectacular (with internal routes excluded), nginx restricted-location pattern, Redis/DB throttles, `AuditEvent`/`AuditLog` patterns, Mikairo contract-first process and RFC 9457 errors, `core.registry` deletion hooks (Mikairo), Lumina OS panel layout and `summary-card` component, Lumina OS `Client` model for B2B linkage | Internal namespace and auth class in each product, allowlisted serializers, transactional outbox, OKRoot payment persistence, TerraCore deletion protection, Lumina OS `integrations` app, sync jobs and cron service, metric engine, dashboards, Lumina OS hardening and staging, contract test kit |
