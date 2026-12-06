# Architecture decision records

Date: 2026-12-01. All records were accepted by the owner on 2026-12-01 (recommendations approved as a block). Resolutions are in `10-pending-decisions.md`.

Format per record: context, decision, alternatives, consequences.

---

## ADR-001. Read-only, consumer-initiated integration without shared databases

- **Status:** Accepted (2026-12-01). Linked decision: D1.
- **Context:** Products must stay independent (`03-comparative-analysis.md`, section 3). No system has M2M auth today; the landings already share a Supabase table with the service role key, which shows the risk of shared data stores (R6).
- **Decision:** Lumina OS reads product data only through an HTTP contract served by each product. No shared database, replica, direct DB credentials or write operations in v1.
- **Alternatives:** read-only DB replicas or roles per product (rejected: couples Lumina OS to each schema, bypasses allowlists, exposes domain and health data); ETL tool with DB access (rejected for the same reasons).
- **Consequences:** each product must build an internal API; schema changes inside a product do not break Lumina OS; field-level control stays with the product.

## ADR-002. Hybrid synchronization: pulled outbox feed plus snapshot reconciliation

- **Status:** Accepted (2026-12-01). Linked decision: D1.
- **Context:** All products overwrite commercial state in place (R7); polling snapshots alone cannot recover transitions. Push webhooks would require an inbound public endpoint on Lumina OS and retry queues in every product.
- **Decision:** products write an append-only transactional outbox; Lumina OS pulls `/events` every 5 minutes, runs hourly incremental and daily full reconciliation. Optional data-free nudge webhook later.
- **Alternatives:** polling only; push webhooks; message broker (see `04-integration-architecture.md`, section 2).
- **Consequences:** minutes of latency; durable history at source; no inbound attack surface on Lumina OS; 90-day outbox retention bounds recoverable outages.

## ADR-003. Dedicated, versioned internal namespace

- **Status:** Accepted (2026-12-01). Linked decision: D1.
- **Context:** Public serializers expose sensitive data (OKRoot `UserProfileSerializer` includes health fields). OKRoot API is unversioned; OKRoot schema is publicly reachable.
- **Decision:** `/internal/commercial/v{MAJOR}/` with allowlist serializers, excluded from public schemas, its own throttle and nginx location. Contract versioned with semver; MAJOR in the path.
- **Alternatives:** reuse public endpoints with an extra role (rejected: leaks fields, mixes auth models); separate internal service per product (rejected for now: more infrastructure).
- **Consequences:** small amount of duplicated query code per product; clear separation and testability.

## ADR-004. Signed JWT client assertion for machine-to-machine authentication

- **Status:** Accepted (2026-12-01). Linked decision: D2.
- **Context:** No authorization server exists. Products would otherwise store shared secrets.
- **Decision:** Lumina OS signs per-request JWTs (EdDSA or ES256, `exp` <= 60 s, `aud` = product and environment, `scope`, `jti`). Products verify with pinned public keys selected by `kid`.
- **Alternatives:** OAuth 2.0 Client Credentials with an AS (good, but adds a critical new system; can be adopted later because products already verify JWTs); HMAC shared secrets (simpler, but a product breach leaks a usable credential); static API keys (rejected); mTLS only (certificate lifecycle and Railway client cert support `[PENDING]`).
- **Consequences:** products hold no secrets for this integration; Lumina OS private key needs strong protection and rotation; replay cache needed per product (Redis in TerraCore and Mikairo, DB cache in OKRoot).

## ADR-005. Defense in depth: edge, nginx and application layers

- **Status:** Accepted (2026-12-01). Linked decision: D3.
- **Context:** The internal namespace is on public hostnames; "a namespace is not private". Railway egress IPs are not static `[INFERRED]`, so IP allowlisting alone is weak.
- **Decision:** require edge authentication (Cloudflare Access service token or mTLS) on `/internal/*`, an nginx location that enforces it and rate limits, origin ingress limited to Cloudflare ranges, and the application assertion.
- **Alternatives:** private network overlay (Tailscale/WireGuard) between Railway and VPS (strong, more ops); application layer only (rejected as single point of failure).
- **Consequences:** Cloudflare configuration becomes part of the deployment and must be version-controlled or documented.

## ADR-006. Canonical commercial vocabulary and status model

- **Status:** Accepted (2026-12-01). Linked decisions: D13, D14.
- **Context:** Status enums differ (`trial|active|past_due|cancelled` vs `active|cancelled|expired` with `free|pro`); TerraCore duplicates state on `User`.
- **Decision:** canonical `account`, subscription statuses `trialing|active|past_due|canceled|expired|free`, payment statuses, `billing_source`, `cancel_at_period_end`, and the definitions of registered, active, paying, licensed, churned and deleted (standard section 6).
- **Consequences:** each product maps once in its adapter; Lumina OS metrics are comparable across products.

## ADR-007. Data minimization and pseudonymization

- **Status:** Accepted (2026-12-01). Linked decisions: D6, D7.
- **Context:** OKRoot and Mikairo hold special-category (health) data; Law 1581 applies; Lumina OS would become a high-value target.
- **Decision:** opaque account ids; no B2C personal data; B2B billing contact only under an extra scope if approved; activity only as daily aggregates; no free text, IPs or instrument data.
- **Consequences:** Lumina OS cannot contact B2C users directly from synced data (acceptable; CRM contacts remain manual in `Client`); joining leads to accounts needs a separate decision (D12).

## ADR-008. Transactional outbox at producers

- **Status:** Accepted (2026-12-01).
- **Context:** OKRoot has no worker; TerraCore and Mikairo have Celery. Events must not be lost or invented.
- **Decision:** write outbox rows in the same DB transaction as the state change; monotonically increasing sequence; UUID event id; append-only; 90-day retention; no background publisher needed because the consumer pulls.
- **Consequences:** works with cron-only OKRoot; small write overhead on commercial transitions only.

## ADR-009. Money representation and consolidated currency

- **Status:** Accepted (2026-12-01). Linked decision: D9.
- **Context:** TerraCore stores COP cents without currency; OKRoot charges USD in Stripe but advertises COP.
- **Decision:** integer minor units plus ISO 4217 on every amount; Lumina OS reports per currency and consolidates into one reporting currency using a stored daily FX rate with its source.
- **Consequences:** TerraCore adds a currency column (default COP); FX source must be chosen.

## ADR-010. Derived indicators owned by Lumina OS with versioned definitions

- **Status:** Accepted (2026-12-01).
- **Context:** TerraCore's console MRR is wrong because it counts trials and cancelled tenants (`console/views.py:33-34`).
- **Decision:** producers expose facts only; Lumina OS computes MRR, ARR, churn, retention, conversion and adoption, storing the definition version with each value.
- **Consequences:** one metric definition across products; formula changes are auditable.

## ADR-011. Contract-first with checksummed copies

- **Status:** Accepted (2026-12-01). Linked decision: D11.
- **Context:** Mikairo already authors OpenAPI in docs and verifies byte-identical copies plus a structural contract test (ADR 0012 in mikairo-docs).
- **Decision:** the internal contract is authored once centrally, copied into each producer and Lumina OS with SHA-256, and verified by a shared contract test kit in CI.
- **Consequences:** contract changes require a release of the contract and coordinated PRs; drift is detected automatically.

## ADR-012. Lumina OS integration runtime: Django app, management commands and platform cron

- **Status:** Accepted (2026-12-01). Linked decision: D15.
- **Context:** Lumina OS has no worker, queue or scheduler; it runs on Railway.
- **Decision:** a new `integrations` app; sync implemented as management commands; scheduled by a Railway cron service running the same image; no Celery until volume requires it.
- **Alternatives:** Celery + Redis (more infrastructure); GitHub Actions schedule calling an endpoint (would require an inbound trigger endpoint).
- **Consequences:** simple operations; Railway cron availability must be confirmed `[PENDING]`.
