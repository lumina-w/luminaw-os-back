# Phase 5: pilot integration in Lúmina OS (Mikairo), implementation and validation

Date: 02-12-2026. Standard LW-STD-IPI 1.2.0 (dev-standards `v0.9.0`), contract
1.0.2. Repo: luminaw-os PR #16, merged into `dev` as `11396d0` (squashed by the repo
auto-merge, see doc 21). Producer: mikairo-back `dev` `db54a2d`, unchanged in this phase.

## Prerequisites

| Check | Result |
|---|---|
| Standard, contract, ADRs approved | dev-standards `v0.9.0`; contract 1.0.2 vendored in luminaw-os with checksum test |
| Pilot selected | Mikairo: `accounts`, `events`, `activity` (DR-27) |
| M2M auth, scopes, private network | Phases 3 and 4: Ed25519 assertions, scope per endpoint, private server on 8081 with the gateway denied (D-2) |
| Secure HTTP client in Lúmina OS | `integrations/client.py` (luminaw-os #9, #14) |
| Producer API functional | Phase 4 merged (mikairo-back #39, #40); validated again here end to end |
| Environments | Blocked for a real deployment: the VPS cutover and the Lúmina OS production stack are pending (owner). Staging cannot host the integration by design (IPI-LOS-10, ADR-013) |

Consequence: brief section 20 ("validate in staging") runs on a local replica
of the production topology, as in Phase 3. The standard forbids any staging
integration; this is not a deviation.

## Plan: reuse first

The `integrations` app (luminaw-os #9 to #15) already provides the brief's
sections 3 to 13: registry (`ProductSource`), signer and client, jobs, replica
models keyed by `(source, external id)`, idempotent upserts, erasure,
reconciliation, circuit breaker, alerts, status page, `sync` service. Phase 5
closes the gaps found by reviewing it against the brief and the standard. No
new dependency, no infrastructure change, no producer change.

| Gap | Requirement | Change |
|---|---|---|
| G-1 | IPI-SYNC-06: reconcile before resuming events after `cursor_expired` | Scheduler holds `events` while `reconcile_requested` |
| G-2 | Brief 9 and 10: no overlapping runs | Lease per source (`lease_until`, `lease_owner`, conditional update, 30 min) for the scheduler and the manual command |
| G-3 | Brief 8: resume after interruption | Full walk checkpoints `full_cursor` per page; listed accounts get `last_seen_at`; missing ones are looked up, never erased on absence |
| G-4 | IPI-OBS-02, brief 15: read and applied counts, retries | `SyncRun.created`, `updated`, `skipped`, `retries` |
| G-5 | Brief 4 and 10: configurable frequency per product | `events_every_minutes` 5 to 15, `incremental_every_minutes` 15 to 60, `full_every_hours` 6 to 24 |
| G-6 | Brief 4, 12, 14: technical state apart from product state, stale data never shown as zero | `integrations/selectors.py`: `source_health`, `product_commercial_snapshot` |
| G-7 | IPI-LOS-09: staff access to account-level data logged | Audit action `account_data` on admin reads of accounts and events |
| G-8 | Rollback without data loss | Database defaults on every new non-null column |

Migrations: `integrations.0004_sync_frequency_checkpoint_and_counters` (adds
columns, all nullable or with a database default) and
`os_ui.0006_account_data_audit_action` (choice only). No table rewrite, no
lock beyond the brief `ALTER TABLE ... ADD COLUMN` on small tables.

## Files

Created: `integrations/selectors.py`, `integrations/tests/test_resilience.py`,
`integrations/migrations/0004_...`, `os_ui/migrations/0006_...`,
`api/docs/integrations.md`.

Modified: `integrations/models.py`, `sync.py`, `scheduler.py`, `client.py`,
`views.py`, `admin.py`, `management/commands/sync_integrations.py`,
`tests/test_sync.py`; `os_ui/audit.py`, `os_ui/models.py`,
`os_ui/templates/pages/integrations.html`; `api/docs/architecture.md`,
`deploy/docs/operations.md`, `api/docs/roadmap.md`, `README.md`, `CLAUDE.md`.

## Automated tests

`python manage.py test`: 110 tests OK (was 93). `makemigrations --check`
clean, `check --deploy` with production settings clean, CSS build OK. New
tests: reconciliation hold, lease (busy, release, expiry), counters and
retries, resumable reconciliation, temporary lookup failure never erases,
product separation, CRM link preserved, no restricted columns, frequency
bounds and scheduling, freshness (unknown is `None`, stale detection),
account-data audit.

## Replica validation (substitute for staging, IPI-LOS-10)

Topology: Mikairo `dev` image (`db54a2d`) with PostgreSQL and Redis, its nginx
proxy in `behind-edge` mode on the private network `p5r-luminaw-os-mikairo`
(172.30.251.0/24, gateway denied), Lúmina OS image of PR #16 in production mode
(`INTEGRATIONS_ENVIRONMENT=prod`, base URL
`http://mikairo-production-nginx:8081/internal/commercial/v1`). Synthetic data
only: 1,200 users `synthetic-NNNN@example.invalid`, 10 percent inactive, 7
days of activity.

| # | Scenario | Result |
|---|---|---|
| 1 | Initial sync (`sync_integrations due`) | 21 s. meta, events (3 pages, 1,200 created), incremental, full (drift 0), activity (7 days), metrics. Replica 1,080 active and 120 suspended, as the producer |
| 2 | Incremental: 25 new, 10 suspended, 5 reactivated, 3 erased | events 45 applied; replica 1,099 active, 123 suspended, 3 erased tombstones, equal to the producer's 1,222 live users |
| 3 | Erased accounts keep no data | 0 account events of erased accounts with data |
| 4 | Reconciliation after tampering (2 rows deleted, 3 wrong statuses, 1 account unknown to the producer) | full: 2 created, 4 updated, drift 6; the unknown account answered 404 and became a tombstone |
| 5 | Producer outage (API container stopped) | 4 retries with backoff, run failed (`http_error`, request id kept), cursor unchanged; after restart the next pull applied the 5 pending events |
| 6 | Runner killed after the first page of a full walk | Checkpoint kept, run left `running`, lease held; a manual run answered `busy`; after the lease and the abandoned-run window, the next tick resumed from the checkpoint and read 727 of 1,227 accounts; drift 0 |
| 7 | Credential revoked (producer trusts another key) | 401 `unauthenticated`, no retry, source disabled, `integration_auth` audit; the scheduler made 0 requests; after restoring the key and re-enabling, events succeeded |
| 8 | Two manual full runs at once | One succeeded, the other refused as `busy` |
| 9 | Migration rollback (`integrations 0003`, `os_ui 0005`) and forward | Cursors, 1,231 accounts and 1,250 events intact; next pulls created no duplicates (1,250 distinct events) |
| 10 | Image rollback without schema rollback | Previous image (`dev`) ran events and a full reconciliation against the new schema |
| 11 | Regression of the panel | `/login/` 200; protected routes redirect to login; full test suite green |

Not exercised in the replica: alert e-mail (no SMTP; alerts logged), the
producer's 2 r/s throttle under load (unit-tested with `429` and
`Retry-After`).

## Deployment plan

There is nothing to validate in staging for the integration (IPI-LOS-10).
Lúmina OS staging only proves the application starts with migrations
`integrations.0004` and `os_ui.0006`, with no source configured.

Production (needs explicit authorization), in order:

1. Owner: VPS cutover of the shared edge (plan v3 step 4), then Mikairo behind
   the edge, then the Lúmina OS production stack (DNS `os.luminaw.co`,
   certificates, GHCR login, env file, `DEPLOY_ENABLED_PROD`).
2. Owner: promote mikairo-back `dev -> stg -> main` (Phase 4 code) with
   `INTERNAL_COMMERCIAL_API_ENABLED=false`, `INTERNAL_SUBNET=172.30.50.0/24`,
   `INTERNAL_GATEWAY` from `docker network inspect`.
3. Owner: promote luminaw-os `dev -> stg -> main`; assign staff groups and
   enrol MFA right after deploy.
4. Generate the production signing key (`integrations_signing_key --generate`)
   on a trusted machine, store it in `deploy/.env.prod`, give Mikairo the
   public half (`INTERNAL_COMMERCIAL_PUBLIC_KEYS`, audience `mikairo:prod`,
   issuer `lumina-os:prod`).
5. Privacy notice updated for the new purpose (IPI-GOV-02, legal review),
   then turn on `INTERNAL_COMMERCIAL_API_ENABLED=true` in Mikairo.
6. Create the `mikairo` source in admin, run `sync_integrations meta --source
   mikairo`, enable it; watch `/integrations/` through the first full
   reconciliation (target drift 0), then seven days of zero unexplained drift.

## Rollback

| Layer | Action | Data |
|---|---|---|
| Lúmina OS sync | Disable the source in admin or stop the `sync` service | Replica kept, cursors kept |
| Lúmina OS image | `deploy-app.sh` rollback to the previous digest; no migration rollback needed (database defaults) | Kept |
| Migrations | `migrate integrations 0003`, `migrate os_ui 0005` | Drops counters, frequencies and the checkpoint only; verified in the replica |
| Mikairo | Flag off (`INTERNAL_COMMERCIAL_API_ENABLED=false`) | None written by Lúmina OS |

## Risks and limitations

| Risk | Mitigation |
|---|---|
| Clock skew on the VPS (assertion lifetime 60 s) | NTP on the host; `server_time` in `/meta` |
| Wrong subnet or gateway on the private network | `deploy.sh` checks against `docker network inspect` (Phase 4) |
| One signing key for all producers | `aud` binds each token to one product; rotation runbook (IPI-LOS-06) |
| Crashed runner blocks its source up to 30 min | Below the 30-minute stale alert |
| Commit-order skew in incremental listing | Events plus daily full reconciliation (standard design) |
| No billing data | By design for the pilot; TerraCore later |
