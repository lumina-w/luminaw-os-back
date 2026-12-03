# Phase 3 compliance report

Date: 2026-12-02. Standard: LW-STD-IPI 1.2.0 (dev-standards `v0.9.0`), contract 1.0.2.
Scope: the Mikairo pilot (producer) and Lúmina OS (consumer). TerraCore and
OKRoot are out of scope until Phase 7.

The checklist in dev-standards ticks a row only when it is on `main`, and
nothing from Phase 3 is on `main` yet. Statuses here therefore describe the
`dev` branch. Promotion `dev -> stg -> main` is an owner step.

Legend:
- **Compliant**: met on `dev`, with tests.
- **Partial**: met in code, but something listed under "Gap" is missing.
- **Non-compliant**: not met.
- **Pending**: needs an owner or VPS action, not code.
- **N/A**: does not apply.

## Evidence

| Repo | PRs on `dev` |
|---|---|
| mikairo-back | #33, #35, #36, #37 (pilot), #38 (request correlation, section 17 tests; merge `ac75e7a`) |
| luminaw-os | #9, #11, #12, #13 (pilot), #14 (Phase 3 hardening; merge `a89eff5`), #15 (D-1 fix, auto-merge pending) |
| Replica | `16-phase-3-replica-validation.md`: 6 of 6 checks pass, local Docker, 172.30.50.0/24 |

## Producer: Mikairo

| ID | Status | Evidence or gap |
|---|---|---|
| IPI-API-01..02, 04..09 | Compliant | `commercial` app, `test_contract.py`, `test_conformance.py`; 405 with `Allow` on every endpoint |
| IPI-API-03 | N/A | No billing; `NotSupportedView` answers per contract |
| IPI-API-10 | Compliant | `test_internal_paths_are_not_in_the_public_schema` |
| IPI-API-11 | Compliant | Vendored contract, `test_contract_file_matches_its_checksum` |
| IPI-SEC-01..05 | Compliant | Assertion auth; negative matrix on 9 endpoints (expired, `aud`, `iss`, unknown or revoked `kid`, tampered, replayed `jti`, stg against prod); replica check 2 |
| IPI-SEC-06..07 | Compliant | Scope per endpoint, default deny; contacts scope not offered |
| IPI-SEC-08..09 | Partial | Private server on 8081 with `allow INTERNAL_SUBNET; deny all`; public `/internal/` answers 404 (replica checks 3, 4). Gap: VPS networks and edge cutover not done (Pending) |
| IPI-SEC-10 | Partial | No host port published for 8081 (replica check 3). Gap D-2: the bridge gateway (host) is inside the allowed subnet; the assertion still applies |
| IPI-SEC-11 | Partial | TLS and HSTS on public hostnames; private hop is plain HTTP on the Docker network by ADR-013 |
| IPI-SEC-12..13 | Compliant | `InternalThrottle` per `kid`, nginx `kairo_internal` 2 r/s (replica check 3), `statement_timeout` 5 s, `MAX_LIMIT` 500 |
| IPI-SEC-14 | Compliant | `InternalAccessLog` with `kid`, hashed `jti`, scope, status, latency and `request_id`; purge keeps at least 1 year |
| IPI-SEC-15 | Compliant | Audience per environment; integration enabled in production only |
| IPI-SEC-16 | Compliant | gitleaks, bandit and pip-audit in CI |
| IPI-DATA-01..03 | Compliant | UUIDs, allowlist serializers, exact key sets in tests |
| IPI-DATA-04, 04a | Compliant | Outbox; watermark test under a concurrent writer |
| IPI-DATA-05..07 | Compliant | 90-day retention with `cursor_expired`, synthetic backfill, tombstones and `account.erased` |
| IPI-DATA-08, 09, 11 | N/A | No payments |
| IPI-DATA-10 | Compliant | Daily activity aggregate |
| IPI-DATA-12 (SHOULD) | Non-compliant | No acquisition capture; not planned for the pilot |
| IPI-GOV-01 | Compliant | Authorized tier only |
| IPI-GOV-02 | Pending | Privacy notice must name the purpose before production (Phase 4.2, legal review) |
| IPI-OBS-01 | Compliant | `/api/v1/health` (replica check 5) |
| IPI-OBS-05 | Compliant | `X-Request-ID` stored, echoed and in every problem (#38, replica check 1) |
| IPI-ERR-01..02 | Compliant | Catalogue codes, internal 404 and 500 problems, no `detail` on 5xx (#38) |
| IPI-EVT-01 | Compliant | Pull only |
| IPI-TEST-01..10 | Compliant | Mapping in mikairo-back `docs/security.md`; CI `deploy-scripts` runs shellcheck and `run.sh` |
| IPI-DEP-01..04 | N/A | No deprecation yet |

## Consumer: Lúmina OS

| ID | Status | Evidence or gap |
|---|---|---|
| IPI-SYNC-01..03, 05..06 | Compliant | Pull jobs, idempotent events, daily reconciliation, no live calls from pages, cursor recovery |
| IPI-SYNC-04 | Compliant | 10 s connect and read, backoff with jitter, `Retry-After` (#14) |
| IPI-LOS-01..03 | Compliant | Fail-closed settings, roles, TOTP MFA, axes throttling (pilot PRs) |
| IPI-LOS-04..05 | Compliant | Own replica tables; metric definition versions |
| IPI-LOS-06 | Partial | Key generation command, `kid` rotation audited (#14). Gap: production key not provisioned (Pending) |
| IPI-LOS-07..08 | Compliant | Erasure to tombstones; retention purges |
| IPI-LOS-09 | Compliant | Access and sync audit, 365-day purge; `integration_auth` and `integration_key` events (#14) |
| IPI-LOS-10 | Compliant | Integrations production only by configuration |
| IPI-LOS-11 | Partial | Backups encrypted while streaming (#14). Gap: live volume encryption not required until the contacts scope; VPS disk not confirmed |
| IPI-LOS-12 | Partial | Off-host copy to R2 in `backup-db.sh`, tested with stubs. Gap: bucket, token, gpg key and a real restore drill (Pending, owner) |
| SSRF guard (threat model) | Compliant | `INTEGRATIONS_ALLOWED_HOSTS` in validator, client and scheduler (#14, replica check 6); single-label alias accepted (#15) |
| IPI-GOV-03..07 | Compliant | Roles, access audit, erasure, rectification by overwrite, purge jobs |
| IPI-OBS-02..03 | Compliant | `SyncRun`, `/integrations/` status view |
| IPI-OBS-04 | Partial | Alerts emailed through Brevo, throttled (#14). Gap: SMTP key and recipients not configured; real send not tested (Pending) |
| IPI-ERR-03 | Compliant | 401/403 disables the source with audit and alert (#14, replica check 2) |
| IPI-ERR-04..05 | Compliant | Per-code handling; batch fails on an invalid record |
| IPI-TEST-07 | Compliant | Role, MFA and settings tests |

## Defects found in Phase 3

| ID | Repo | Severity | State |
|---|---|---|---|
| D-1 | luminaw-os | High | Fixed in #15: `base_url` refused single-label hosts, so the production source could not be saved from admin |
| D-2 | mikairo-back | Low | Open: the bridge gateway 172.30.50.1 is inside `INTERNAL_SUBNET`; proposal: `deny` the gateway before the `allow` |
| D-3 | mikairo-back | Low | Open: `STANDARD_VERSION` in `views.py` still reports 1.0.2 |

## Pending owner actions before production

1. VPS networks (`luminaw-os-mikairo`, `-terracore`, `-okroot`) and `okroot-edge` on 172.30.20.0/24.
2. Edge cutover after terracore-back #308 reaches `main`.
3. Lúmina OS production: DNS, certificates, env file including `INTEGRATIONS_ALLOWED_HOSTS`, SMTP and `BACKUP_*`.
4. Install rclone; create the R2 bucket, a bucket-scoped token and lifecycle rules; create the gpg key pair with the private key off the VPS; run a restore drill.
5. Create a Brevo SMTP key for Lúmina OS and verify the sender domain.
6. Provision the production signing key pair.
7. Promote both repos `dev -> stg -> main`.
8. One production connectivity check with `commercial.meta:read` only (P3-D1).
