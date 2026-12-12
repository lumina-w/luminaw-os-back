# Product integrations: technical reference

How Lúmina OS consumes each product's internal commercial API. The requirements live in the engineering standards repo (LW-STD-IPI 1.3.0, contract 1.1.0, `commercial-model.md`, `data-governance.md`); this file documents how this repo meets them. Summary in `api/docs/architecture.md`, runbooks in `deploy/docs/operations.md`.

## Module layout

| Layer | File | Responsibility |
|---|---|---|
| Registry and configuration | `integrations/models.py` (`ProductSource`) | One row per producer and environment: base URL, enabled flag, frequencies, cursors, health counters |
| Communication | `integrations/signer.py`, `integrations/client.py` | One Ed25519 assertion per request; httpx with timeouts, retries, no redirects, destination allowlist |
| Validation and normalization | `integrations/sync.py` (`instant`, `upsert_account`, `apply_event`) | Strict timestamps, contract fields only, outcome per record |
| Persistence | `integrations/sync.py` | Idempotent upserts keyed by `(source, external id)`; events applied once per `(source, event_id)` |
| Synchronization | `integrations/sync.py`, `integrations/scheduler.py`, `sync_integrations` command | Jobs, frequencies, lease, circuit breaker, staleness |
| Derived data | `integrations/metrics.py` | Indicators computed from the replica, versioned |
| Internal read services | `integrations/selectors.py` | Per-product snapshot and integration health for other modules |
| Presentation | `integrations/views.py`, `os_ui/templates/pages/integrations.html` | Admin-only status page; reads the replica only |
| Observability | `SyncRun`, `AlertNotice`, `integrations/alerts.py`, `os_ui/audit.py` | Run records, alerts, audit of key use, auth failures and account-level reads |

Adding a product needs no new code when it implements contract 1.x: a `ProductSource` row, a private network and an allowlisted host. Capabilities come from `/meta`; a job runs only for the capabilities the producer declares.

## Registry and configuration

`ProductSource` links to the portfolio `os_ui.Product` (`product`), which keeps the product's operational state (`state`: active, paused, archived). The integration's technical state is separate and derived by `integrations.selectors.source_health`:

| State | Meaning |
|---|---|
| `disabled` | Not pulled: off in admin, or switched off after a `401` or `403` |
| `pending` | Enabled, no successful metadata or data pull yet |
| `healthy` | Pulling normally |
| `stale` | No successful event pull for 30 minutes |
| `reconciling` | A full reconciliation is requested or checkpointed |
| `degraded` | The last scheduler tick failed |
| `circuit_open` | Paused for 30 minutes after five failed ticks |

| Field | Source | Notes |
|---|---|---|
| `slug`, `name`, `base_url`, `catalog_base_url`, `enabled`, `product` | Admin | `base_url` must pass `destination_problem` (HTTPS or a single-label private alias, host in `INTEGRATIONS_ALLOWED_HOSTS`) |
| `events_every_minutes` (5 to 15), `incremental_every_minutes` (15 to 60), `full_every_hours` (6 to 24) | Admin | Bounds of IPI-SYNC-02 and 03; the floors protect the producer |
| `environment`, `contract_version`, `capabilities`, `reporting_timezone`, `meta_checked_at` | `/meta` | A product, environment or contract-major mismatch fails the pull |
| `event_cursor`, `accounts_watermark`, `activity_through`, `full_cursor`, `full_started_at` | Jobs | Cursors and checkpoints |
| `reconcile_requested`, `consecutive_failures`, `circuit_open_until`, `lease_until`, `lease_owner` | Jobs | Control state |

Credentials are never stored in a model. The signing key is one per Lúmina OS environment, in the platform secret store (`INTEGRATIONS_SIGNING_KEY`, `INTEGRATIONS_SIGNING_KEY_ID`); each assertion is bound to one product and environment through `aud=<product>:<env>`, so a token for one producer is refused by every other. The panel has no route that calls a producer or edits a destination: sources are edited only in Django admin, by staff accounts with the model's change permission.

### Local product stacks

Local and dev hold fictitious data only, so a source pulls a product stack running on the same machine, never a real one. The seed creates every source as a replica (`os_ui/seed_data/growth.py`) on `https://api.<slug>.example.com`; `python manage.py connect_local_producers`, which the compose `migrate` service runs after `seed`, then checks each source:

| Situation | Result |
|---|---|
| `<slug>-api` resolves on `os-net` and is in `INTEGRATIONS_ALLOWED_HOSTS` | The replica rows of that source are deleted, `base_url` and `catalog_base_url` move to `http://<slug>-api:8000/internal/...`, cursors reset and a full reconciliation is requested |
| Already on its alias | Nothing changes, so synced rows survive every `up` |
| The alias does not resolve, or is not allowed | The seeded replica stays |

It refuses to run outside `local` and `dev`. Mikairo joins `os-net` with its `docker-compose.os.yml` overlay and fills its own fictitious accounts with `seed_commercial_demo` (mikairo-back `docs/environment.md`, "Local Lúmina OS integration"). The signing key comes from `.env.integration.json`, read only with `DEBUG` (`config/settings.py`), and the product's `INTERNAL_COMMERCIAL_PUBLIC_KEYS` takes the entry `python manage.py integrations_signing_key` prints.

## Data dictionary

All replica tables are keyed by `source` plus the producer's identifier; email is never an identifier, and accounts of different products are never merged.

| Table | Key | Fields | Source of truth |
|---|---|---|---|
| `ExternalAccount` | `(source, external_id)` | `account_type`, `status`, `source_created_at`, `source_updated_at`, `deleted_at`, `erased`, `country`, `members_count`, `current_plan_code`, `current_subscription_status`, `acquisition` | Producer |
| | | `client` (link to a CRM client) | Lúmina OS (never written by a sync) |
| | | `synced_at` (last write), `last_seen_at` (last listed by a full reconciliation) | Lúmina OS |
| `CommercialEvent` | `(source, event_id)` | `sequence`, `type`, `occurred_at`, `account_id`, `subject_id`, `data` | Producer, immutable; `data` emptied on erasure |
| `ActivityDaily` | `(source, date)` | Daily aggregates as reported | Producer (IPI-DATA-10) |
| `ProductProfile` | `source` | `display_name`, `summary`, `value_proposition`, `commercial_status`, `in_production`, `launched_on`, `environments` (app, docs and API URLs per environment), `clients` (reference organizations), `links` (repositories and other product links), `generated_at` | Producer (`/profile`, capability `profile`, set from the product's environment variables); replaced whole on every pull, never edited here |
| `ProductCatalog` | `source` | `product` (name, availability, app and docs URLs, support contacts, tagline, summary, value proposition, announcement), `features`, `plans` (prices, limits, feature codes), `faqs`, every text in Spanish and English, `technical` (commercial status, surfaces per environment, repositories, stack, clients, links, backend runtime; mikairo-back ADR 0017, empty when the producer does not offer it), `updated_at` | Producer (`/internal/catalog/v1`, mikairo-back ADR 0016, contract vendored in `contract/catalog/v1`); pulled only when the source has a `catalog_base_url`, replaced whole. `technical` is edited only through the producer: the owner's `PATCH /api/v1/products/<id>/technical/` sends it with scope `catalog:write` and `If-Unmodified-Since` (a stale replica answers 409), and the replica keeps the producer's answer |
| `MetricSnapshot` | `(source, metric, date)` | `value`, `definition_version`, `inputs_hash` | Lúmina OS, derived (IPI-LOS-05) |
| `SyncRun` | id | kind, status, pages, `records` (read), `created`, `updated`, `skipped`, `retries`, `drift_count`, `error_code`, `detail` | Lúmina OS |
| `AlertNotice` | `(source, kind)` | Last alert sent | Lúmina OS |

Not stored: contact data, display names, passwords, user tokens, producer credentials, health data, bank data, or whole producer responses. Contract fields outside the authorized tier (`contact`, `display_name`) are not read. Money fields arrive with the first producer that sells (TerraCore): amounts in minor units with their currency (IPI-DATA-09).

## Synchronization flows

| Job | Default frequency | What it does |
|---|---|---|
| `meta` | 24 h, and before every full reconciliation | Identity, environment, contract major, capabilities |
| `events` | `events_every_minutes` | Pull after `event_cursor`, apply each event once, store the cursor in the same transaction as its batch |
| `incremental` | `incremental_every_minutes` | Accounts with `updated_since = watermark - 10 minutes`, including deleted ones |
| `full` | `full_every_hours`, or when requested or checkpointed | Walk every account, then look up the local accounts the walk did not list |
| `activity` | 6 h | Daily aggregates: 90-day backfill, then the last 7 days on every run |
| `metrics` | 6 h | Derived indicators from the replica |
| `profile` | 6 h, only when `/meta` declares `profile` | Commercial profile; a value off contract (unknown status or environment, a non-http(s) URL, another product) fails the run and keeps the previous replica. Each pull also mirrors the non-local surfaces into `infra.Resource` rows keyed by `catalog_key`, so the uptime probes cover them; rows the producer drops are removed, manual rows are never touched |
| `catalog` | 1 h, only when the source has a `catalog_base_url` | Product, features, plans, FAQs and the technical profile (a 404 on `/technical` leaves it empty) with scope `catalog:read`, signed like every other request; the base URL passes the same `destination_problem` check; a value off contract (unknown enum, a non-http(s) URL, another product) fails the run and keeps the previous replica |

Initial load: the first tick of a new source runs `meta`, `events` (the producer's synthetic events describe every existing account, IPI-DATA-06), `incremental`, `full`, `activity` and `metrics`. The first full reconciliation counts no drift.

Ordering and idempotency rules:

- A snapshot older than the replica's `source_updated_at` is skipped, so an old update never overwrites a newer one; an erased account is never revived.
- Cursors move only after the records they cover are committed. A malformed record fails its whole batch, so nothing is skipped silently.
- After `410 cursor_expired` the event cursor is cleared and `reconcile_requested` set; the scheduler holds `events` until a full reconciliation succeeds, then replays what the producer still retains (IPI-SYNC-06).
- The full walk commits and checkpoints its cursor page by page (`full_cursor`). An interrupted walk resumes from the checkpoint on the next run; accounts listed during the pass are marked `last_seen_at`.
- Absence from a list is never taken as deletion. A local account the walk did not list is looked up by id; only a `404` or an erased tombstone erases it, and any other error fails the run.

Erasure (IPI-LOS-07): an `account.erased` event, an erased tombstone or a `404` on reconciliation turns the account into a tombstone (descriptive fields cleared) and empties the `data` of its account events, including events replayed later. It is applied on the next pull, well within the 72-hour target.

## Scheduling and concurrency

The production `sync` service is the job queue worker: it runs the periodic task `integrations.sync_due` (`integrations/tasks.py`, the same code as `sync_integrations due`) every 5 minutes, with up to 3 attempts. Per source and tick: abandoned runs (30 minutes) are closed, then each due job runs in order. A source is held by one runner at a time through a lease (`lease_until`, 30 minutes, taken with a conditional update): a manual `sync_integrations` run on a source that the scheduler holds reports `busy` and changes nothing, and the scheduler skips a source a manual run holds without counting a failure. A crashed runner's lease expires after 30 minutes.

Errors: retries with backoff and jitter on network errors, `408`, `429` and `5xx`, honouring `Retry-After`, at most 5 attempts (IPI-SYNC-04). Other `4xx` fail at once. A producer outage ends the source's tick; five failed ticks open the circuit for 30 minutes. `401` or `403` disables the source, writes an `integration_auth` audit event and alerts (IPI-ERR-03). The last good data stays in place, and `selectors.source_health` reports how old it is: a failed sync is shown as stale data, never as zero accounts.

## Internal read services

`integrations.selectors` is the only API the rest of Lúmina OS uses to read the replica:

- `source_health(source)`: technical state, `data_as_of` (last successful data pull), `lag`, `stale`, contract version and capabilities.
- `product_commercial_snapshot(product)`: per product, the health, account counts (`None` until the first successful pull, never zero), latest activity row, commercial profile (`None` until pulled or when not offered), the catalog replica (`None` without a catalog base URL or before the first pull), the last 30 days of activity (`activity_trend`, oldest first), and the resources the producer does not offer (`unsupported`: unknown, not zero).

They do not authorize: a view that uses them applies the role rules of IPI-LOS-02 (account-level data needs the `commercial` section on an assigned product). Account counts are commercial aggregates for the purposes authorized in `data-governance.md`; no other use is allowed.

## Security and privacy

| Control | Where |
|---|---|
| M2M authentication, one scope per request, 60 s lifetime, single-use `jti` | `signer.py`, `client.py` |
| Destination allowlist, no redirects, no credentials in URLs (SSRF) | `models.destination_problem`, `client.py` |
| Private network per product; internal API only in production | `deploy/app/compose.production.yml`, ADR-013, IPI-LOS-10 |
| Strict response validation (content type, JSON, timestamps, product and environment) | `client.py`, `sync.py` |
| Minimization: allowlisted fields only, no whole responses | `sync.py`, data dictionary above |
| Access: status page and keys `admin` only; replica rows read-only in admin | `views.py`, `admin.py` |
| Audit: key in use, producer auth failures, staff reads of account-level data (`account_data`), every write | `os_ui/audit.py`, `scheduler.note_signing_key` |
| Retention: sync runs 180 days, audit 365 days | `scheduler.SYNC_RUN_RETENTION`, `purge_audit_events` |
| Secrets never logged: errors carry the problem code, status and request id only | `client.py`, `sync.tracked` |

## Observability

Each request is logged as `integrations.request` (path, status, latency, `request_id`, attempt); the producer keeps the same `request_id` in its access log. Each job writes a `SyncRun` with read, created, updated, skipped, retries, drift, outcome and error code. `/integrations/` shows per source the state, data age, last success per job, drift, event cursor and the recent runs. Alerts are listed in `deploy/docs/operations.md`.

## Deployment and rollback

Migrations `integrations.0004` and `os_ui.0006` only add columns and a choice; every new non-null column has a database default, so the previous image keeps working against the new schema. Rolling back the image is enough; reverting the migrations drops the run counters, the frequencies and the reconciliation checkpoint, never accounts, events or cursors. A rollback in the middle of a resumed reconciliation only makes the next one start over.

## Test evidence

- Unit and integration tests: `integrations/tests/` against a fake producer that verifies every assertion and whose answers are checked against the vendored contract; `test_resilience.py` covers the reconciliation hold, the lease, counters, resumable reconciliation, product separation, the CRM link, restricted fields, frequency bounds, freshness and the account-data audit.
- End to end on a local replica of the production topology (real Mikairo image, its proxy on the private network, synthetic data): see the Phase 5 validation report in the integration audit.

## Known limitations

- Incremental listing by `updated_at` can miss a row whose transaction commits after a later-stamped row was read; events and the daily full reconciliation close the gap (standard design).
- One signing key per Lúmina OS environment, shared by all producers; separation between products comes from `aud`. A compromised key is rotated for every producer at once (IPI-LOS-06 runbook).
- Plans, subscriptions, payments, revenue and FX are not ingested until a producer offers them (TerraCore, later phase).
- No producer nudge (IPI-SYNC-08, MAY): changes arrive within one event interval.
