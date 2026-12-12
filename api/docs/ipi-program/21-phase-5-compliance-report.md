# Phase 5 compliance report (Lúmina OS consumer)

Date: 02-12-2026. Standard LW-STD-IPI 1.2.0, contract 1.0.2. Statuses describe
luminaw-os `dev` after PR #16 (`11396d0`). Production-only items are "Pending
validation" until the integration runs there (IPI-LOS-10).

Legend: Compliant; Partially compliant; Non-compliant; N/A; Pending validation.

## Standard, Lúmina OS rows

| ID | Status | Evidence |
|---|---|---|
| IPI-SYNC-01 Pull only | Compliant | No inbound endpoint; `client.py` is the only caller |
| IPI-SYNC-02 Events every 15 min at most, idempotent, cursor after commit | Compliant | `sync_events`; `events_every_minutes` 5 to 15; `unique_source_event`; replay test |
| IPI-SYNC-03 Incremental hourly with 10-min overlap, full daily, drift recorded | Compliant | `sync_incremental`, `reconcile_full`, frequency bounds; replica scenario 4 |
| IPI-SYNC-04 Retries, `Retry-After`, timeouts | Compliant | `client.py`; replica scenario 5 (4 retries) |
| IPI-SYNC-05 No live calls from pages | Compliant | `test_admin_sees_each_source_and_its_runs` patches the client; selectors read the replica only |
| IPI-SYNC-06 Reconcile before resuming events | Compliant (fixed, G-1) | `test_events_wait_for_the_reconciliation` |
| IPI-SYNC-07 Stale and drift alerts | Compliant in code; Pending validation of e-mail | `alerts.py`; SMTP not configured in the replica |
| IPI-SYNC-08 Nudge (MAY) | N/A | Not planned |
| IPI-LOS-01..03 Fail-closed settings, roles, MFA | Compliant | luminaw-os #5 to #7, `check --deploy` in CI |
| IPI-LOS-04 Own store keyed by `(product, external id)`, immutable events | Compliant | `unique_source_account`, `unique_source_event`; separation test |
| IPI-LOS-05 Versioned indicators | Compliant | `MetricSnapshot.definition_version` |
| IPI-LOS-06 Key in secret store, rotation, revocation runbook | Compliant in code and docs; Pending validation | Runbook in `deploy/docs/operations.md`; production key not created yet |
| IPI-LOS-07 Erasure propagated | Compliant | Tombstones and emptied events; replica scenarios 2 and 3 |
| IPI-LOS-08 Retention | Partially compliant | Sync runs 180 days, audit 365 days, events kept; values await legal review (IPI-GOV-02) |
| IPI-LOS-09 Sync runs and staff access to account data logged | Compliant (fixed, G-7) | `SyncRun`; `account_data` audit; `test_reading_replicated_accounts_is_audited` |
| IPI-LOS-10 Production only | Compliant | `sync` only in `compose.production.yml`; validation on a replica, not staging |
| IPI-LOS-11..12 Encrypted copies, off-host backup, restore test | Partially compliant | Encrypted backups and restore test in CI (#14); off-host copy and live volume encryption to confirm on the VPS |
| IPI-OBS-02 Sync runs with read and applied counts | Compliant (fixed, G-4) | `SyncRun.created/updated/skipped/retries` |
| IPI-OBS-03 Admin status view | Compliant | `/integrations/`: state, data age, last success per job, cursor, drift |
| IPI-OBS-04 Alerts by e-mail | Compliant in code; Pending validation | As IPI-SYNC-07 |
| IPI-ERR-03 `401`/`403` stops the source | Compliant | Replica scenario 7 |
| IPI-ERR-04 `410`, `429`, `5xx` handling | Compliant | Tests and replica scenarios 5 and 6 |
| IPI-ERR-05 Invalid record fails the batch | Compliant | `instant` raises; cursor not advanced |
| IPI-GOV-02 Privacy notice names the purpose | Pending validation | Owner and legal review, before Mikairo's flag goes on |
| IPI-GOV-03..07 Roles, access audit, erasure, rectification, retention purge | Compliant | Roles, `account_data`, erasure, upsert by `updated_at`, purge commands |
| IPI-TEST-07 Roles, MFA, fail-closed settings tested | Compliant | `os_ui/tests.py` |

## Brief items

| Item | Status | Evidence |
|---|---|---|
| Integrations module, separation of layers, new product without redesign | Compliant | `api/docs/integrations.md` module table; jobs driven by `/meta` capabilities |
| Product registry and configuration, technical state apart from product state | Compliant | `ProductSource`, `source_health` |
| Consumer: auth, scopes, validation, pagination, filters, cursors, timeouts, retries, version check, rate limits | Compliant | `client.py`, `sync.py`, contract test |
| Centralized model with traceability; no email as key; no cross-product merge | Compliant | Data dictionary; separation test |
| Normalization and idempotent persistence; local fields preserved | Compliant | `upsert_account`; CRM link test |
| Initial sync with resume | Compliant | Replica scenarios 1 and 6 |
| Incremental sync without omissions or regressions | Compliant within the contract | Replica scenario 2; known commit-order limitation covered by events and reconciliation |
| Scheduled tasks: per product, no overlap, backoff, manual run | Compliant | Lease, frequencies, scheduler tests, scenario 8 |
| Reconciliation, absence not treated as deletion | Compliant | Scenario 4; `test_a_temporary_lookup_failure_never_erases` |
| Resilience, stale data identified | Compliant | Selectors; scenarios 5 to 7 |
| Security and privacy, no restricted data stored | Compliant | Restricted-column test; minimization |
| Integration with existing modules | Compliant | `ProductSource.product`, `ExternalAccount.client`, selectors; no UI redesign |
| Audit and observability with correlation ids | Compliant | `integrations.request` with `request_id` |
| CI | Compliant | #16 green: tests, migrations check, deploy check, gitleaks, commitlint |
| Documentation in English | Compliant | `api/docs/integrations.md` and updates |
| Staging validation | N/A by the standard; replaced by the replica | IPI-LOS-10, doc 20 |
| Production | Pending validation | Owner actions in doc 20 |

No critical or high non-compliance is open. Open items are production-only
validations and the legal review.

## Process notes

- luminaw-os #16 was squash-merged by the repo's auto-merge (`11396d0`): the
  shared `automerge-dev` still squashes until the owner moves the agents tag
  `v4` to `v4.16.0` (pending owner action since 02-12-2026).
