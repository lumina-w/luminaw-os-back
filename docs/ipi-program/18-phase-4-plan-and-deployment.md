# Phase 4: pilot internal API (Mikairo), plan, evidence and deployment

Date: 02-12-2026. Standard: LW-STD-IPI 1.2.0 (dev-standards `v0.9.0`),
contract 1.0.2. Repo: mikairo-back PR #39, merged into `dev` as `0746722`; docs in
mikairo-docs PR #36. Owner approved the new index for staging and production
on 02-12-2026.

## Prerequisites

| Check | Result |
|---|---|
| Phase 3 merged on `dev` | mikairo-back #38 (`ac75e7a`), luminaw-os #14 and #15 |
| Approved contract vendored, checksum OK | `contract/internal-commercial/v1`, `test_contract_file_matches_its_checksum` |
| Pilot scope | `accounts`, `events`, `activity` (DR-27); billing resources answer `404 capability_not_supported` (IPI-API-03) |
| Synthetic data only | Local PostgreSQL with 50 000 generated users; no production data read |

## What already existed (reused, not rewritten)

The `commercial` app on `dev` already is the internal API architecture the
brief asks for: its own namespace and URLconf, views, allowlisted selectors,
problem catalogue and exception handler, Ed25519 assertion auth, scopes,
throttle per key, statement timeout, access log and the outbox. Phase 4 closes
gaps instead of building a second layer.

## Changes in this phase

| Area | Change | Why |
|---|---|---|
| D-3 | `/meta` reports `standard_version` 1.2.0 | Was 1.0.2 |
| Performance | Index `user_updated_at_id_idx` on `accounts_user (updated_at, id)`, migration `accounts/0003`, `AddIndexConcurrently` (no write lock) | Every `/accounts` page sorted the whole table |
| Performance | Cursor predicate `updated_at >= t AND NOT (updated_at = t AND id <= x)` instead of `>` OR `=` | The OR form cannot range-scan the index |
| Robustness | Strict parsing: ASCII digits only for `limit` and `after`, `after` within bigint, impossible dates and instants, malformed cursor ids | Each of these was a `500 internal_error`; now `400` |
| D-2 | `INTERNAL_GATEWAY` (required with `INTERNAL_SUBNET`): `deny` the bridge gateway before `allow` the subnet; checked by the entrypoint, `lib.sh` and against `docker network inspect` at deploy | The gateway is the VPS host, inside the allowed subnet |
| Observability | `manage.py internal_api_report --hours N --slow-ms M`: volume, error rate, 401/403/429, 5xx, p50, p95, max, slow requests, per-key and per-path counts, anomalies; exit 1 on an anomaly | IPI-OBS metrics without a new dependency |
| Tests | `test_pagination.py`, `test_parameters.py`, `test_access_report.py`, 6 new `run.sh` checks | See compliance report |

Not changed: the contract, the public API, models other than the index, write
operations, Lúmina OS.

## Performance evidence (local, 50 000 synthetic users, PostgreSQL 16)

| Query | Before | After |
|---|---|---|
| `/accounts` first page | seq scan + sort, about 22 ms | index scan, 0.96 ms |
| Middle page by cursor | 26.7 ms (OR predicate filters every row) | 0.55 ms |
| Full walk, 101 pages of 500 | 4.48 s | 3.88 s, dominated by Python serialization |

Query count per page is constant (`test_query_count_does_not_grow_with_the_page`).

Migration impact: one `CREATE INDEX CONCURRENTLY` on `accounts_user`; no lock
that blocks reads or writes; time proportional to the table (well under a
second at today's size). It cannot run inside a transaction (`atomic = False`);
if it fails it leaves an `INVALID` index that the rollback drops.

## Known limitation

Incremental listing by `updated_at` can miss a row whose transaction commits
after a later-stamped row was already read (commit-order skew). Events
(gap-free watermark, IPI-DATA-04a) and the daily full reconciliation in
Lúmina OS cover it; this is the standard's design, not a new gap.

## Deployment plan

Staging (ADR-013 and IPI-LOS-10: the internal API never runs in staging):

1. `dev -> stg` by the scheduled promotion or the owner.
2. CD deploys the image; `migrate` builds the index concurrently.
3. Checks: `/api/v1/health` 200; `/internal/commercial/v1/meta` on the public
   hostname answers 404 (flag off and edge rule); public regression smoke
   (sign-in, today, habits) by the owner or QA.
4. `INTERNAL_*` variables stay empty in staging.

Authenticated validation runs on the local replica of Phase 3 (synthetic
data), not in staging.

Production (after explicit authorization, with Phase 3 owner actions done):

1. `stg -> main` by the owner.
2. Env: `INTERNAL_COMMERCIAL_EDGE=private-network`, `INTERNAL_NETWORK`,
   `INTERNAL_SUBNET=172.30.50.0/24`, `INTERNAL_GATEWAY` (from
   `docker network inspect`), public key; `INTERNAL_COMMERCIAL_API_ENABLED=false`.
3. Deploy; `deploy.sh` refuses a wrong subnet or gateway.
4. Checks: health 200; public `/internal/` 404; `internal_api_report --hours 1`
   shows no traffic. The flag is turned on in Phase 5.

## Rollback

| Step | Action |
|---|---|
| Application | `deploy.sh` rollback to the previous image digest |
| Index | Harmless to keep. To drop: `migrate accounts 0002` (drops it, no lock beyond a brief exclusive one) |
| D-2 | Removing `INTERNAL_GATEWAY` makes the proxy refuse to start the private server: roll back the image and env together |
| Data | None written by this phase |

## Not done, by design

No write operations, no consumer changes, no central customer store, no sync
jobs, dashboards or webhooks in Lúmina OS, no replication to TerraCore or
OKRoot, no derived indicators in the producer (ADR-010), no "last activity per
account" or plan filter (needs a contract MINOR through an ADR).

## Staging run (02-12-2026)

Owner authorized staging. `promote-dev-to-stg` dispatched: PR #41 merged into
`stg` as `9f4ab83`. `cd-staging` green: image built, scanned and pushed
(`sha256:01a3ec57...`), but the deploy step was skipped because
`VPS_DEPLOY_ENABLED` is not `true` in the GitHub `staging` environment. Nothing
reached a server; the smoke checks are pending until staging has a host.
