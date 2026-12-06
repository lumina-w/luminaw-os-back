# Decision register: Internal Product Integration

Date: 2026-12-02. Scope: sections 2 and 3 of the Phase 2 brief. It
consolidates every architectural decision of the integration, including those
already approved, so that each one carries the fields the brief requires.
Findings `V-xx` refer to `11-phase-2-validation-report.md`; `Dxx` to the
Phase 1 decisions in `10-pending-decisions.md`; ADRs to
`lumina-w/dev-standards` `docs/internal-product-integration/adr/`.

Approval states:

- **Approved (date)**: explicitly approved by the owner on that date. Being
  recommended in Phase 1 is not approval; the approvals of 2026-12-01 were
  given explicitly as a block and are recorded as such.
- **Superseded**: replaced by a later approved decision.
- **Proposed**: needs the owner's approval in this review.
- **Owner or counsel**: a business or legal decision, outside engineering.

## 1. Overview

| ID | Decision | Status | ADR |
|---|---|---|---|
| DR-01 | Read-only, consumer-initiated integration, no shared databases | Approved (2026-12-01) | 001 |
| DR-02 | Hybrid sync: pulled outbox feed plus snapshot reconciliation | Approved (2026-12-01) | 002 |
| DR-03 | Dedicated versioned internal namespace | Approved (2026-12-01) | 003 |
| DR-04 | Machine-to-machine authentication by signed JWT client assertion | Approved (2026-12-01) | 004 |
| DR-05 | Network isolation by a private Docker network per product | Approved (2026-12-02); supersedes D3 | 005, 013 |
| DR-06 | Internal API in production only | Approved (2026-12-02) | 013 |
| DR-07 | Contract-first, checksummed copies; contract home in dev-standards | Approved (2026-12-01) | 011 |
| DR-08 | Canonical commercial vocabulary and status model | Approved (2026-12-01); extension in DR-21 | 006 |
| DR-09 | Data minimization and pseudonymization; B2B billing contact only | Approved (2026-12-01); extension in DR-22 | 007 |
| DR-10 | Transactional outbox with gap-free cursor | Approved (2026-12-01, 1.0.1 on 2026-12-02) | 008 |
| DR-11 | Lúmina OS runtime: Django app, management commands, `sync` container | Approved (2026-12-02); supersedes D15 | 012 |
| DR-12 | Money in minor units; COP consolidation with daily TRM | Approved (2026-12-01) | 009 |
| DR-13 | Derived indicators owned by Lúmina OS, versioned | Approved (2026-12-01); formulas in DR-21 | 010 |
| DR-14 | Canonical price catalogue | Approved (2026-12-02) | none |
| DR-15 | Account identifiers | Approved (2026-12-01) | 007 |
| DR-16 | OKRoot persists Stripe payments locally | Approved (2026-12-01) | none |
| DR-17 | Leads: read-only role on a restricted view | Approved (2026-12-01) | 001 |
| DR-18 | License customers as a separate category | Approved (2026-12-01) | 006 |
| DR-19 | Retention periods | Approved as working defaults (2026-12-01, audit 365 days on 2026-12-02); counsel pending | none |
| DR-20 | History starts at outbox go-live with synthetic events | Approved (2026-12-01) | 008 |
| DR-21 | Unified commercial model and metric formulas | Approved (2026-12-02) | 014 |
| DR-22 | Four-tier data classification and governance policy | Approved (2026-12-02) | 015 |
| DR-23 | Events and webhooks: no data webhooks; nudge only, later | Approved (2026-12-02) (confirms ADR-002) | 002 |
| DR-24 | Encryption at rest for Lúmina OS on the VPS | Approved (2026-12-02) | amends 013 |
| DR-25 | Observability and alerting minimum | Approved (2026-12-02) | none (standard) |
| DR-26 | Conformance testing without a shared test kit | Approved (2026-12-02) | amends 011 |
| DR-27 | Roadmap: Phases 3 to 9 with the Mikairo pilot already advanced | Approved (2026-12-02) | none |
| DR-28 | Pilot product | Approved (2026-12-01): Mikairo | none |
| DR-29 | Blog integration later, aggregates only | Approved (2026-12-01) | none |
| DR-30 | Deprecation policy | Approved (2026-12-02) (extends standard 3) | none (standard) |

## 2. Approved decisions (summary records)

Each record keeps the brief's fields short; the full reasoning is in the ADR.

### DR-01 Read-only, consumer-initiated integration

- **Problem:** Lúmina OS needs product facts without coupling products to it.
- **Context:** five independent systems, no M2M auth anywhere (Phase 1).
- **Alternatives:** shared read replicas or direct DB credentials; product push; a message broker; consumer pull over HTTP.
- **Recommended and approved:** consumer pull over HTTP; no shared databases; read-only verbs.
- **Pros:** products never depend on Lúmina OS; smallest attack surface. **Cons:** latency of minutes.
- **Security:** no inbound endpoint on Lúmina OS; no DB credentials leave a product.
- **Cost:** low; no new infrastructure.
- **Dependencies:** DR-03, DR-04. **Impact:** one new namespace per product.

### DR-02 Hybrid sync

- **Problem:** polling snapshots loses intermediate states; push needs inbound endpoints.
- **Alternatives:** snapshots only; webhooks; broker; outbox feed plus reconciliation.
- **Approved:** pull `/events` every 5 minutes, incremental hourly, full reconciliation daily (IPI-SYNC-02, 03).
- **Pros:** history without push infrastructure; self-healing. **Cons:** outbox to build in every product.
- **Security:** pull-only keeps Lúmina OS closed to inbound traffic. **Cost:** medium (outbox per product).
- **Dependencies:** DR-10. **Impact:** one table and writes per product.

### DR-03 Dedicated versioned namespace

- **Problem:** separate internal from public APIs.
- **Alternatives:** separate service per product; same routes with a flag; dedicated path prefix.
- **Approved:** `/internal/commercial/v{MAJOR}/`, outside public routes and schemas (IPI-API-01, 10).
- **Pros:** one proxy location to lock down. **Cons:** same process as the public API.
- **Security:** the namespace is not a boundary by itself (principle 3). **Cost:** low.

### DR-04 Signed JWT client assertion

- **Problem:** machine-to-machine authentication with no shared secrets in products.
- **Alternatives:** OAuth 2.0 client credentials with an authorization server; HMAC shared secrets; mTLS only; API keys.
- **Approved:** EdDSA or ES256 assertion signed by Lúmina OS, 60 s lifetime, `aud` per product and environment, scopes, single-use `jti` (IPI-SEC-01 to 07).
- **Pros:** products hold only public keys; no extra service. **Cons:** `jti` cache per product; key rotation discipline.
- **Security:** leak of a product's config exposes nothing; a leaked private key is bounded by `aud` and revocable by config.
- **Cost:** low; proven in mikairo-back and luminaw-os.
- **Evolution:** upgradeable to an authorization server if a second consumer appears (needs an ADR).

### DR-05 Private Docker network per product

- **Problem:** an edge authentication layer independent of the application.
- **Context:** all products and Lúmina OS share one VPS (ADR-013); Mikairo's DNS is not on Cloudflare; Phase 1's D3 assumed Cloudflare Access.
- **Alternatives:** Cloudflare Access service token; Cloudflare mTLS; WireGuard or Tailscale overlay; private Docker bridge per product.
- **Approved:** `luminaw-os-<product>` networks (172.30.50.0/24 Mikairo, .60 TerraCore, .70 OKRoot); only production Lúmina OS `web` and `sync` and the product's production proxy join; the shared edge answers `404` to `/internal/` publicly; the proxy allows only that subnet and sets a hop header the app requires.
- **Pros:** no third-party dependency or cost; traffic never leaves the host. **Cons:** tied to co-location on one host; moving a product off the VPS needs a new edge mechanism (IPI-SEC-08 keeps the alternatives open).
- **Security:** a compromised container on the same network is the residual risk (threat model).
- **Cost:** low; three networks, created once by a sudo operator.
- **Impact:** proxy server on port 8081 per product (done in mikairo-back #37).

### DR-06 Production-only internal API

- **Problem:** staging data is not real; staging keys and audiences double the attack surface.
- **Alternatives:** staging and production pairs; production only.
- **Approved:** only production talks to production (IPI-SEC-15, IPI-LOS-10); conformance and DAST run locally or in CI.
- **Pros:** half the keys and networks. **Cons:** no end-to-end rehearsal with real deployments before production; mitigated by local end-to-end runs and the feature flag.

### DR-07 Contract-first with checksummed copies

- **Approved:** OpenAPI 3.1 in `dev-standards/contracts/internal-commercial/v1/`, copied byte-identical with `SHA256SUMS` into each producer and Lúmina OS (D11).
- **Pros:** drift is detectable in CI. **Cons:** manual copy on each release. **Cost:** low.

### DR-08 Canonical vocabulary and status model

- **Approved:** standard 6.1 to 6.3. Extended by DR-21 with the definitions the brief adds.

### DR-09 Minimization and pseudonymization

- **Approved:** opaque ids, no B2C PII, no domain or health data, organization billing contact only under `commercial.contacts:read` (D6). Restructured by DR-22 into four tiers without changing what is shared.

### DR-10 Transactional outbox with gap-free cursor

- **Approved:** events written in the same transaction as the change; one transaction-level lock before allocating `sequence`; readers stop at the committed watermark (IPI-DATA-04, 04a).
- **Pros:** no lost or reordered events. **Cons:** writes serialize on one lock; acceptable at current volumes.

### DR-11 Lúmina OS runtime

- **Approved:** `integrations` Django app with management commands, scheduled by the `sync` container (`sync_integrations due` every 300 s) of the production stack on the VPS. Supersedes the Railway cron of D15. No Celery until volume requires it.

### DR-12 Money and currency

- **Approved:** integer minor units plus ISO 4217 at the source; consolidated reporting in COP with the daily TRM of Banco de la República (D9). Stored values keep their original currency.

### DR-13 Derived indicators in Lúmina OS

- **Approved:** producers never expose derived revenue metrics; Lúmina OS stores indicators separately from facts with the version of their definition (IPI-LOS-05). The formulas themselves are DR-21.

### DR-15 Account identifiers

- **Approved:** existing UUIDs where present (TerraCore `Tenant`, Mikairo `User`); a new opaque UUID for OKRoot, whose `User` uses a sequential id (D7).

### DR-16 OKRoot local payments

- **Approved:** OKRoot persists invoices and payments from Stripe events (D8) instead of Lúmina OS reading Stripe with a key.

### DR-17 Leads

- **Approved:** a read-only role on a view of non-sensitive columns; never the service role key (D12).

### DR-18 License customers

- **Approved:** `billing_source=license` is a separate "licensed" category, excluded from paying counts and revenue (D13).

### DR-19 Retention

- **Approved as working defaults:** outbox 90 days; payments and events for the legal accounting period (10 years proposed); sync runs 180 days; organization contacts until erasure or 24 months after churn; audit rows 365 days (2026-12-02). Counsel confirms the values under Law 1581 (V-11).

### DR-20 Backfill

- **Approved:** history starts at outbox go-live; one synthetic event per entity at go-live with `data.synthetic = true`; metrics needing history are marked "valid from" that date (D17).

### DR-28 Pilot product

- **Approved:** Mikairo (2026-12-01, owner override of the Phase 1 recommendation of TerraCore). Full comparison in the pilot selection report, to be written during formalization.

### DR-29 Blog

- **Approved:** later, aggregates only, reduced profile (D16).

## 3. Decisions approved on 2026-12-02 ("procede tal cual")

### DR-14 Canonical price catalogue (owner, business)

- **Problem:** MRR is computed from plan and subscription prices; today two products disagree with their own landings (V-12).
- **Context:** TerraCore Enterprise is fixed in code while sold as "a la medida"; OKRoot charges USD 4.99 while the landing advertises COP prices. The contract already supports `Plan.custom_pricing` and a per-subscription `price`.
- **Alternatives:** (a) landing follows the code; (b) code follows the landing; (c) per-product business decision, then the backend becomes the single source, with custom prices stored per subscription.
- **Recommended:** (c). For TerraCore Enterprise, `custom_pricing = true` on the plan and the agreed price stored on the tenant's subscription; MRR reads the subscription price, never the plan list price.
- **Justification:** the backend is the only source a machine can trust; a negotiated price is a fact of the subscription, not of the plan.
- **Pros:** exact MRR for negotiated deals. **Cons:** someone must enter each Enterprise price.
- **Security:** none. **Cost:** low code change in TerraCore Phase 2.1.
- **Dependencies:** owner's price decisions for OKRoot. **Impact:** TerraCore billing model; OKRoot landing or backend.
- **Status:** Approved by the owner on 2026-12-02. OKRoot's actual prices remain the owner's business input.

### DR-21 Unified commercial model and metric formulas

- **Problem:** the brief requires formal definitions and formulas; the standard has none (V-05, V-06).
- **Context:** ADR-010 puts the metric catalogue in Lúmina OS; products differ: TerraCore is B2B (organization = customer), OKRoot and Mikairo are B2C (user = customer), Mikairo has no billing.
- **Alternatives:** (a) formulas only in Lúmina OS code; (b) normative definitions in the standard, implementation and versions in Lúmina OS; (c) each product defines its own.
- **Recommended:** (b). A `commercial-model.md` in dev-standards, referenced from the standard, with these definitions (version 1 of each metric):

| Term or metric | Definition (v1) |
|---|---|
| Customer | An account (`organization` or `individual`). Members of one organization are never counted as separate customers. |
| Active subscription | Status `active` or `past_due`. `trialing` and `free` are not active paid subscriptions. |
| Canceled subscription | Status `canceled`: ended by the customer or the product before natural expiry. |
| Expired subscription | Status `expired`: reached the end of its period without renewal or payment. |
| Successful payment | `payment.succeeded`; amount counted net of `refunded_amount_minor`. |
| Failed payment | `payment.failed`; never counted as revenue. |
| Reactivated customer | A churned customer whose subscription returns to `active` after having been `canceled` or `expired`; emitted as `subscription.reactivated`. |
| MRR | Sum over paying customers' subscriptions in `active` or `past_due` of the monthly-normalized `price`: `price / (interval_count x months_per_interval)` with month = 1, year = 12, day = 12/365 per day. Excludes `trialing`, `free`, `license`, `canceled`, `expired`. Converted to COP at the TRM of the measurement date. |
| ARR | MRR x 12. |
| MRR movements | New, expansion, contraction, churned and reactivation MRR between two dates, from subscription events. |
| Customer churn rate | Paying customers at period start who churned during the period / paying customers at period start. |
| Gross MRR churn | (Churned MRR + contraction MRR) / MRR at period start. |
| Net revenue retention | (MRR at start + expansion + reactivation - contraction - churned) / MRR at start, for customers paying at start. |
| Cohort retention | Share of a monthly cohort (first paid month) still paying N months later. |
| Trial conversion | Trials started in a period that reached a paying subscription within 30 days after `trial_end` / trials started. |
| Signup conversion | New accounts in a period that became paying within 90 days / new accounts. |
| Revenue | Sum of successful payments minus refunds by `paid_at`, in original currency and in COP at the TRM of `paid_at`'s date. |
| Growth | Month-over-month change of MRR, paying customers and registered users. |
| Activity | DAU, WAU, MAU from `activity_daily`; stickiness = DAU / MAU; feature adoption = users of a feature in 30 days / `active_users_30d`. |

  Rules: discounts are reflected only through the subscription `price` (the contract has no coupon object, documented as a limitation); one-off charges and refunds affect revenue, never MRR; `past_due` stays in MRR until it becomes `canceled` or `expired`; no metric is shown for a period before the product's outbox go-live.

  Documented limitations (no invented data): Mikairo has no revenue metrics; OKRoot revenue starts when DR-16 ships; TerraCore currency is COP by convention until IPI-DATA-09 ships; no product has history before its outbox go-live; acquisition metrics exist only where IPI-DATA-12 is implemented.

- **Justification:** shared definitions keep metrics comparable across products and survive a rewrite of Lúmina OS.
- **Pros:** one meaning per number. **Cons:** a definition change becomes a standard change (MINOR).
- **Security:** none. **Cost:** documentation now; implementation in Phase 8.
- **Dependencies:** DR-12, DR-13, DR-14, DR-18. **Impact:** none on products.
- **Status:** Approved by the owner on 2026-12-02. ADR-014.

### DR-22 Four-tier data classification and governance

- **Problem:** the brief requires four categories and an explicit sharing policy (V-07).
- **Alternatives:** keep two columns; four tiers in the standard; four tiers in a separate policy referenced by the standard.
- **Recommended:** a `data-governance.md` in dev-standards, normative, referenced from standard 6.5:

| Tier | Meaning | Content |
|---|---|---|
| Authorized | May leave the product under the base scopes | Opaque ids; account type, status and timestamps; country; members count; plan, subscription and payment facts of the contract; daily activity aggregates and feature counts |
| Authorized under conditions | Only with the stated condition met | Organization display name and billing contact (scope `commercial.contacts:read`, off by default, B2B accounts only, granted per product by config); first-touch acquisition (only if the product's privacy notice covers it); normalized `failure_code` (never provider text) |
| Restricted | Personal data that stays in the product; sharing needs a new ADR, a legal basis and a contract MINOR | Names and emails of individual accounts; IP addresses; user agents; per-user activity |
| Prohibited | Never leaves the product, no exception | Credentials, sessions, tokens; card, bank or payment instrument data; raw provider payloads; health and any special-category data; product domain data (farm records, food scans, habits, finance); free text written by users |

  Plus: purpose (commercial analytics and account management of Lúmina W products), minimization, access by role in Lúmina OS (IPI-LOS-02), retention (DR-19), erasure via `account.erased` within 30 days (target 72 hours), rectification via `account.updated`, traceability (IPI-SEC-14, IPI-LOS-09), legal basis under Law 1581 and Decree 1377 (counsel), RNBD registration check (counsel).

- **Pros:** the brief's structure; restricted data gets a defined path instead of an implicit no. **Cons:** none material.
- **Security:** no change to what is shared today. **Cost:** documentation only.
- **Status:** Approved by the owner on 2026-12-02. ADR-015.

### DR-23 Events and webhooks

- **Problem:** the brief's Phase 9 asks for automation by events and webhooks; ADR-002 rejected data-bearing push.
- **Alternatives:** (a) data webhooks from products to Lúmina OS; (b) a broker; (c) keep pull, add an optional signed data-free nudge (IPI-SYNC-08) to cut latency; (d) outbound webhooks from Lúmina OS to tools (alerts, CRM) as a separate concern.
- **Recommended:** (c) for product to Lúmina OS, and (d) only for Lúmina OS's own outbound notifications, both in Phase 9. No data webhooks into Lúmina OS.
- **Justification:** keeps Lúmina OS closed to inbound data; a nudge carries nothing worth stealing.
- **Pros:** near real time without a new trust boundary. **Cons:** a nudge endpoint on Lúmina OS is still an inbound endpoint (signed, rate limited, no data).
- **Cost:** low. **Status:** Approved by the owner on 2026-12-02 (confirms ADR-002, scopes Phase 9).

### DR-24 Encryption at rest on the VPS

- **Problem:** IPI-LOS-11 is a MUST with no path on the VPS; backups are unencrypted and stay on the host (V-04).
- **Alternatives:** (a) LUKS volume for the Lúmina OS database (needs host access and a key unlock procedure on reboot); (b) disk encryption by the provider, if the Hostinger plan offers it; (c) database on the VPS unencrypted, with backups encrypted (`age` to a public key) and copied off-host, plus the standard amended to accept it.
- **Recommended:** (c) now, (a) or (b) before a second consumer or before contacts scope is enabled. The amendment states that the live volume is protected by host access control, and every copy that leaves the process (backups) is encrypted and off-host.
- **Justification:** (a) adds an unlock step to every reboot on a shared host managed by several sessions; the data held is pseudonymous; backups are the copy most likely to leak.
- **Pros:** cheap, fast. **Cons:** a host compromise reads the live database.
- **Security:** residual risk recorded in the threat model. **Cost:** an `age` key pair and an off-host target (owner chooses where).
- **Dependencies:** owner choice of off-host storage. **Impact:** luminaw-os `backup-db.sh`.
- **Status:** Approved by the owner on 2026-12-02. Amends ADR-013 and IPI-LOS-11.

### DR-25 Observability minimum

- **Problem:** two SHOULD alerts and no defined channel (V-16).
- **Recommended:** producers log every internal request (exists, IPI-SEC-14) and expose `/health`; Lúmina OS shows per-source status (exists in `/integrations/`) and MUST record every sync run; alerts (SHOULD) for staleness over 30 minutes, drift over 0.5 percent, `401`/`403` spikes, and a failed daily reconciliation, delivered by email to the owner until a monitoring stack exists.
- **Pros:** no new infrastructure. **Cons:** email alerts are coarse.
- **Status:** Approved by the owner on 2026-12-02.

### DR-26 Conformance testing

- **Problem:** compliance requires a shared test kit that does not exist (V-03).
- **Alternatives:** (a) build a stack-agnostic kit (for example a CLI that runs the negative auth matrix, field allowlist and pagination checks against a base URL); (b) require each product's own contract tests to cover a fixed list of checks, and make the kit a SHOULD until it exists.
- **Recommended:** (b) now, (a) in Phase 3 so TerraCore and OKRoot use it. The fixed list: negative auth matrix (no token, expired, wrong `aud`, wrong `iss`, unknown `kid`, replayed `jti`, missing scope, user session, user JWT), exact key sets, schema exclusion, `405` on write verbs, pagination and `updated_since` ordering, problem details shape.
- **Pros:** unblocks compliance now with the tests Mikairo already has. **Cons:** checks duplicated per product until the kit exists.
- **Status:** Approved by the owner on 2026-12-02. Amends ADR-011 and standard section 12.

### DR-27 Roadmap Phases 3 to 9

- **Problem:** the brief's phase order assumes nothing is implemented; the Mikairo pilot already delivered most of Phases 3 to 5 on `dev`.
- **Recommended:** keep the brief's names and order, and mark per phase what the pilot already did and what is left:

| Phase | Name | Left to do |
|---|---|---|
| 3 | Infrastructure and security mechanisms | Create the three private networks and cut over the shared edge (owner window); DR-24 backups; signing keys in production; shared test kit (DR-26) |
| 4 | Pilot internal API | Promote mikairo-back to `main`; production env (`INTERNAL_SUBNET`, public keys); privacy policy update (V-11) |
| 5 | Pilot integration with Lúmina OS | Promote luminaw-os to `main`; deploy on the VPS; enable the Mikairo source |
| 6 | Functional and security validation | Conformance list, DAST locally, 7 days of production sync with zero unexplained drift, erasure drill |
| 7 | Remaining products | TerraCore (Phase 2.1 fixes incl. V-09, then API and billing ingestion), then OKRoot (DR-16, V-10), then leads |
| 8 | Commercial dashboard and indicators | DR-21 metrics, versioned, "valid from" markers |
| 9 | Events and webhooks automation | DR-23 nudge and outbound notifications |

- **Status:** Approved by the owner on 2026-12-02. Roadmap in `14-implementation-roadmap.md`.

### DR-30 Deprecation policy

- **Problem:** the standard only states a 6-month MAJOR overlap.
- **Recommended:** a field or resource is deprecated in a MINOR (OpenAPI `deprecated: true` and changelog), producers send `Deprecation` and `Sunset` headers on deprecated resources, removal only in the next MAJOR, at least 6 months after the deprecation, and only after Lúmina OS has stopped reading it (verified in its code).
- **Status:** Approved by the owner on 2026-12-02.

## 4. What approval unlocks

Approving DR-21 to DR-27 and DR-30 lets formalization write: standard 1.2.0
(new sections, extended vocabulary, deprecation, observability, testing,
acceptance, onboarding, maintenance), `commercial-model.md`,
`data-governance.md`, `threat-model.md`, ADR-014 and ADR-015, amendments to
ADR-011 and ADR-013, the checklist with a section column, the contract
unchanged (1.0.2: none of the proposals changes its shape), the pilot
selection report and the roadmap. DR-14 can stay open: it blocks billing
metrics, not the formalization.
