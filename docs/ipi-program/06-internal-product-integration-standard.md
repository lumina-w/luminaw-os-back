# Internal Product Integration Standard

- **Identifier:** LW-STD-IPI
- **Version:** 0.1.0-draft (preliminary proposal, not approved)
- **Date:** 2026-12-01
- **Intended home:** `lumina-w/dev-standards`, `docs/internal-product-integration-standard.md`
- **Applies to:** every Lumina W product that has users or customers (today TerraCore, OKRoot, Mikairo; the blog in reduced form) and to Lumina OS as the sole consumer.

The key words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY are used as in RFC 2119. Requirement IDs are stable and referenced by the contract test kit.

- **MUST**: mandatory for compliance.
- **SHOULD**: recommended; deviation requires a written justification in the product's docs.
- **MAY**: optional.

## 1. Purpose

Define how a product exposes commercial and operational facts to Lumina OS in a way that is secure by design, read-only, versioned, stack-agnostic and independent of hosting and payment providers.

## 2. Principles

1. The product is the source of truth for its own facts. Lumina OS replicates and derives.
2. The consumer initiates; the producer never depends on the consumer.
3. A namespace is not a security boundary. Every internal endpoint is protected as if it were public.
4. Expose the minimum: allowlisted fields, pseudonymous identifiers, aggregates over raw data.
5. Every state change worth measuring is recorded as an immutable event at the source.
6. Contracts are explicit, versioned and machine-verified.

## 3. Versioning of this standard

- Semantic versioning. MAJOR for changes that break compliant products, MINOR for new optional requirements or resources, PATCH for clarifications.
- A product declares the standard and contract versions it implements in `/meta`.
- A new MAJOR version keeps the previous one supported for at least 6 months.

## 4. Interface requirements

| ID | Level | Requirement |
|---|---|---|
| IPI-API-01 | MUST | Expose the internal API under `/internal/commercial/v{MAJOR}/`, separate from public API routes. |
| IPI-API-02 | MUST | Implement the mandatory resources: `GET /meta`, `GET /health`, `GET /accounts`, `GET /accounts/{account_id}`, `GET /events`, `GET /activity/daily`. |
| IPI-API-03 | MUST | If the product sells anything, also implement `GET /plans`, `GET /subscriptions`, `GET /payments`, and declare them in `/meta.capabilities`. |
| IPI-API-04 | MUST | Only `GET` and `HEAD` are allowed in contract v1. Any other method returns `405`. |
| IPI-API-05 | MUST | Responses conform exactly to the shared OpenAPI document; unknown fields MUST NOT be returned. |
| IPI-API-06 | MUST | Use JSON (`application/json`), UTF-8, RFC 3339 UTC timestamps, ISO 4217 currency codes, integer minor units for money, ISO 3166-1 alpha-2 country codes. |
| IPI-API-07 | MUST | Cursor-based pagination: `limit` (default 100, max 500) and opaque `cursor`; responses include `next_cursor` and `has_more`. |
| IPI-API-08 | MUST | Support `updated_since` on accounts, subscriptions and payments; results ordered by `(updated_at, id)` ascending. |
| IPI-API-09 | MUST | Errors use RFC 9457 `application/problem+json` with a stable `code` from the contract's error catalogue. No stack traces or internal identifiers. |
| IPI-API-10 | MUST | Exclude internal routes from any public OpenAPI schema, docs UI or sitemap. |
| IPI-API-11 | SHOULD | Keep the contract copy in the repo with a checksum and a contract test (pattern: Mikairo `contract/` + `core/tests/test_contract.py`). |
| IPI-API-12 | MAY | Implement optional resources declared in the contract (`/organizations/{id}/members/summary`, future ones) and declare them in `capabilities`. |

## 5. Security requirements

| ID | Level | Requirement |
|---|---|---|
| IPI-SEC-01 | MUST | Authenticate every internal request with a signed JWT client assertion: algorithm EdDSA (Ed25519) or ES256; claims `iss`, `aud`, `scope`, `iat`, `exp`, `jti`, header `kid`. `exp - iat` <= 60 s. |
| IPI-SEC-02 | MUST | Verify `aud` equals `<product-slug>:<environment>` and `iss` equals `lumina-os:<environment>`. Reject any mismatch. |
| IPI-SEC-03 | MUST | Reject reused `jti` within at least 120 s; tolerate at most 30 s clock skew. |
| IPI-SEC-04 | MUST | Accept only the internal service authentication on the internal namespace. User sessions, user JWTs, API keys of other systems and provider credentials MUST be rejected. |
| IPI-SEC-05 | MUST | Enforce per-endpoint scopes (see section 8); deny by default. |
| IPI-SEC-06 | MUST | Read verification keys from configuration (env or secret store), support at least two concurrent `kid`s for rotation, and allow revocation without a code change. |
| IPI-SEC-07 | MUST | Serve only over TLS 1.2+ end to end; HSTS on the hostname. |
| IPI-SEC-08 | MUST | Rate-limit the internal namespace separately from public traffic and bound query cost (page size cap, DB statement timeout). |
| IPI-SEC-09 | MUST | Log every internal request (timestamp, `kid`, `jti`, scope, path, status, record count, latency) to an append-only audit store retained at least 1 year. Never log tokens. |
| IPI-SEC-10 | MUST | Use different keys, audiences and base URLs per environment. Staging consumers MUST NOT reach production producers. |
| IPI-SEC-11 | SHOULD | Add an edge or network authentication layer in front of the namespace (for example a service token checked at the CDN, or mutual TLS) and restrict origin ingress to the CDN. |
| IPI-SEC-12 | SHOULD | Alert on spikes of `401`/`403` on the internal namespace. |
| IPI-SEC-13 | MUST | Never commit keys or secrets; document variable names in `.env.example`. |
| IPI-SEC-14 | MUST | Run dependency scanning and secret scanning in CI for any repo implementing the standard. |

## 6. Data requirements

### 6.1 Canonical vocabulary (MUST use these meanings)

| Term | Definition |
|---|---|
| Account | The unit that holds a subscription and would be invoiced. `account_type` is `organization` or `individual`. |
| User | A person with a login identity. In `individual` accounts, user and account are the same person. |
| Organization | An `organization` account grouping one or more users. |
| Registered user | User not deleted at the observation time. |
| Active user (W days) | Registered user with at least one qualifying action in the last W days. Each product MUST document its qualifying actions in its docs; a login alone SHOULD NOT qualify when better signals exist. |
| Trial | Subscription with status `trialing`. |
| Paying customer | Account with a subscription in `active` or `past_due`, on a plan with `is_paid=true`, with `billing_source` in `provider` or `manual`, and at least one `succeeded` payment. |
| Licensed customer | Account entitled to a paid plan with `billing_source=license`. Not a paying customer for revenue metrics. |
| Churned customer | Previously paying customer whose subscription reached `canceled` or `expired` and did not return to `active` within the observed period. |
| Deleted account | Account erased by request or retention policy; only a pseudonymous tombstone event remains. |

### 6.2 Subscription status (MUST map to exactly one)

`trialing`, `active`, `past_due`, `canceled`, `expired`, `free`. Orthogonal fields: `cancel_at_period_end` (boolean), `billing_source` (`provider`, `license`, `manual`, `none`).

### 6.3 Payment status (MUST map to exactly one)

`pending`, `succeeded`, `failed`, `refunded`, `partially_refunded`, `canceled`.

### 6.4 Event types (MUST emit those that apply)

`account.created`, `account.updated`, `account.deleted`, `account.erased`, `subscription.created`, `subscription.trial_started`, `subscription.trial_ended`, `subscription.activated`, `subscription.plan_changed`, `subscription.past_due`, `subscription.cancellation_scheduled`, `subscription.canceled`, `subscription.expired`, `subscription.reactivated`, `payment.succeeded`, `payment.failed`, `payment.refunded`.

### 6.5 Data rules

| ID | Level | Requirement |
|---|---|---|
| IPI-DATA-01 | MUST | Use an opaque, stable `external_id` per entity (UUID recommended). Sequential integer PKs SHOULD NOT be exposed. |
| IPI-DATA-02 | MUST | Never expose domain data, health or other special-category data, credentials, payment instrument details beyond brand and last four, IP addresses or free-text user content. |
| IPI-DATA-03 | MUST | Expose personal contact data only for `organization` accounts, only billing contact name and email, only under scope `commercial.contacts:read`. |
| IPI-DATA-04 | MUST | Implement allowlist serializers dedicated to the internal API; MUST NOT reuse public serializers. |
| IPI-DATA-05 | MUST | Record every event of section 6.4 in an append-only outbox written in the same transaction as the state change, with a monotonically increasing `sequence` and a UUID `event_id`. |
| IPI-DATA-06 | MUST | Retain outbox events at least 90 days. |
| IPI-DATA-07 | MUST | Emit `account.erased` before or as part of erasing an account, and stop returning erased accounts except as tombstones. |
| IPI-DATA-08 | MUST | Keep payment records when an account is deleted (pseudonymize the link instead of cascading the delete), subject to legal retention. |
| IPI-DATA-09 | MUST | Store amount and currency on every payment record. |
| IPI-DATA-10 | MUST | Report activity as daily aggregates computed by the product; raw per-user activity MUST NOT be exposed. |
| IPI-DATA-11 | SHOULD | Persist inbound payment-provider events with the provider event id unique, verify amount, currency and environment, and answer non-2xx on processing failure so the provider retries. |
| IPI-DATA-12 | SHOULD | Capture acquisition attributes at signup (first-touch UTM source, medium, campaign) and expose them on the account. |
| IPI-DATA-13 | MAY | Expose plan catalogue prices in multiple currencies. |

## 7. Data dictionary (contract v1 summary)

Full schemas live in the OpenAPI document. Summary:

| Object | Field | Type | Notes |
|---|---|---|---|
| Account | `id` | string | opaque external id |
| | `account_type` | enum | `organization`, `individual` |
| | `status` | enum | `active`, `suspended`, `deleted` |
| | `created_at`, `updated_at`, `deleted_at` | datetime | |
| | `country` | string or null | ISO 3166-1 |
| | `members_count` | integer | users in account |
| | `current_plan_code` | string or null | |
| | `current_subscription_status` | enum | section 6.2 |
| | `acquisition` | object or null | `source`, `medium`, `campaign` |
| | `contact` | object or null | only with `commercial.contacts:read` and `organization` |
| Plan | `code`, `name`, `is_paid`, `billing_interval` (`day`, `month`, `year`), `interval_count`, `prices[]` (`amount_minor`, `currency`), `active` | | |
| Subscription | `id`, `account_id`, `plan_code`, `status`, `billing_source`, `cancel_at_period_end`, `trial_start`, `trial_end`, `current_period_start`, `current_period_end`, `started_at`, `canceled_at`, `ended_at`, `amount_minor`, `currency`, `billing_interval`, `interval_count`, `updated_at` | | |
| Payment | `id`, `account_id`, `subscription_id`, `status`, `amount_minor`, `currency`, `refunded_amount_minor`, `provider` (`wompi`, `stripe`, `manual`, `other`), `paid_at`, `period_start`, `period_end`, `failure_code`, `created_at`, `updated_at` | | no provider secrets or instrument data |
| Event | `event_id`, `sequence`, `type`, `occurred_at`, `account_id`, `subject_id`, `data` | | `data` follows a per-type schema |
| ActivityDaily | `date`, `registered_users`, `active_users_1d`, `active_users_7d`, `active_users_30d`, `active_accounts_30d`, `new_users`, `features[]` (`key`, `active_accounts_30d`, `events_1d`) | | |

## 8. Scopes

`commercial.meta:read`, `commercial.accounts:read`, `commercial.contacts:read`, `commercial.subscriptions:read`, `commercial.payments:read`, `commercial.events:read`, `commercial.activity:read`.

## 9. Synchronization requirements (consumer side)

| ID | Level | Requirement |
|---|---|---|
| IPI-SYNC-01 | MUST | Lumina OS is the only initiator; producers MUST NOT require any inbound endpoint on Lumina OS. |
| IPI-SYNC-02 | MUST | Apply events idempotently by `(product, event_id)` and store the cursor only after the batch commits. |
| IPI-SYNC-03 | MUST | Run a full reconciliation at least daily and record drift. |
| IPI-SYNC-04 | MUST | Retry with exponential backoff and jitter; honour `Retry-After`; never retry non-retryable `4xx`. |
| IPI-SYNC-05 | MUST | Never call producers synchronously from user-facing pages. |
| IPI-SYNC-06 | MUST | Propagate `account.erased` to every replica and derived store within 30 days (target 72 hours). |
| IPI-SYNC-07 | SHOULD | Alert when a source has no successful pull for 30 minutes or drift exceeds 0.5 percent. |
| IPI-SYNC-08 | MAY | Accept a data-free signed "nudge" from producers to trigger an immediate pull. |

## 10. Derived indicators

Indicators (MRR, ARR, churn, retention, conversion, adoption) are computed only by the consumer, from replicated facts, with a versioned definition stored next to each value. Producers MUST NOT expose derived revenue metrics. Formulas are maintained in the Lumina OS metrics catalogue (initial definitions in `04-integration-architecture.md`, section 7).

## 11. Compliance and verification

- A product is compliant when the shared contract test kit passes against its staging environment and the security checklist (section 5) is signed off in a PR.
- Compliance status per product is listed in this standard's appendix and reviewed quarterly.
- Exceptions require an ADR in the product's docs with an expiry date.

## 12. Optional extensions (MAY)

- Signed nudge webhooks (IPI-SYNC-08).
- Additional read-only resources (usage metering, seats) as MINOR versions.
- Write operations are out of scope; any future write capability requires a new MAJOR version and a separate threat model.

## Appendix A. Initial compliance gap per product (from the 2026-12-01 audit)

| Requirement group | TerraCore | OKRoot | Mikairo | Blog |
|---|---|---|---|---|
| Internal namespace and auth | Missing | Missing | Missing | Missing |
| Allowlist serializers | Missing | Missing | Missing | Missing |
| Outbox | Missing | Missing | Missing (registry hooks reusable) | n/a (optional) |
| Payment persistence with currency | Partial (currency implicit) | Missing | n/a | n/a |
| Payments kept on deletion | Fails (CASCADE) | Fails (purge) | n/a | n/a |
| Provider event store and verification (IPI-DATA-11) | Partial | Partial (errors return 200) | n/a | n/a |
| Activity aggregates | Derivable | Needs `last_seen` | Derivable | Derivable |
| Acquisition capture (IPI-DATA-12) | Missing | Missing | Missing | Missing inbound |
| Contract-first process | Partial (spectacular) | Partial (committed schema) | Present | Missing |
| CI security scanning | Present | Partial | Present | Partial |
