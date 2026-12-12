# Phase 3: prerequisite validation and implementation plan

Date: 2026-12-02. Sections 1 and 2 of the Phase 3 brief. Nothing was changed
to produce this document. Requirements refer to LW-STD-IPI 1.2.0
(`lumina-w/dev-standards` tag `v0.9.0`).

## 1. Prerequisites

| Prerequisite | Status | Evidence |
|---|---|---|
| Standard approved | Met. The brief names 1.0.0; the approved version is 1.2.0, which supersedes it and only adds requirements | dev-standards `v0.9.0`, PR #19 |
| OpenAPI approved | Met: contract 1.0.2, checksum verified | `contracts/internal-commercial/v1/` |
| Decisions documented as ADRs | Met: ADR-001 to ADR-015 | `docs/internal-product-integration/adr/` |
| Updated threat model | Met | `threat-model.md` |
| Compliance checklist | Met | `compliance-checklist.md` |
| Pilot selected and approved | Met: Mikairo (2026-12-01) | `13-pilot-selection-report.md` |
| Repositories available | Met: mikairo-back, mikairo-docs, luminaw-os, dev-standards read and write through `gh` | this session |
| Development environment | Met: local Docker and PostgreSQL for both repos | earlier end-to-end runs |
| **Staging environment** | **Blocked by an approved decision.** ADR-013 (owner, 2026-12-02) makes the internal API production only: staging products keep `/internal/` disabled and Lúmina OS staging has no integrations. Section 15 of the brief asks for staging validation. | ADR-013, IPI-SEC-15, IPI-LOS-10 |
| Infrastructure compatibility | Partially met: the private networks are not created, `okroot-edge` sits on 172.16.1.0/24 and must move to 172.30.20.0/24, the shared edge cutover is pending, Lúmina OS is not deployed on the VPS | VPS read on 2026-12-02 |
| Secret management | Partially met: no secret manager; secrets live in env files on the VPS (mode 600, outside repos) and in GitHub Actions secrets. That satisfies IPI-SEC-05 and IPI-LOS-06 as written. No off-host encrypted backup yet (IPI-LOS-11, 12) | `luminaw-os/docs/operations.md` |

## 2. What already exists on `dev` (pilot work done ahead of this phase)

The Mikairo pilot implemented most of the brief's sections 3 to 10 on `dev`
before this phase was formalized. None of it is on `main` or deployed.

| Brief section | Already on `dev` | Where |
|---|---|---|
| 3 Service identities | Lúmina OS identity `lumina-os:<env>`; audience `mikairo:<env>`; key per environment; `kid` per key; producers hold public keys only | luminaw-os `integrations/signer.py`; mikairo-back `commercial/authentication.py` |
| 4 M2M authentication | EdDSA assertion with PyJWT, 60 s, `iss`, `aud`, `scope`, `jti` single use (hashed), two `kid` accepted, revocation by config | same |
| 5 Authorization | One scope per endpoint, default deny, `GET`/`HEAD` only (`405`), no user auth on the namespace | mikairo-back `commercial/views.py` |
| 6 Network isolation | Private-network mode: proxy server on 8081 allowing only `INTERNAL_SUBNET`, hop header, edge `404` on `/internal/`, network scripts | mikairo-back #37; luminaw-os #12, #13 |
| 8 Lúmina OS client | httpx client, per-source config in admin, timeouts 10 s, backoff with jitter, `Retry-After`, no redirects, circuit breaker, errors by code, base URL validator | luminaw-os `integrations/client.py`, `models.py`, `sync.py` |
| 9.1 Rate limiting | nginx `kairo_internal` zone 2 r/s; DRF throttle per `kid` | mikairo-back `deploy/nginx`, `commercial/views.py` |
| 9.2 Audit | Every internal request logged (`kid`, hashed `jti`, scope, path, status, records, latency), failures included; Lúmina OS `AuditEvent` and sync runs; 365-day purge | mikairo-back `InternalAccessLog`; luminaw-os `os_ui/audit.py` |
| 10 Connectivity resource | `GET /meta` and `GET /health` already serve this purpose with scope `commercial.meta:read`; no new diagnostic route is needed | contract 1.0.2 |
| Commercial endpoints | **Exist** (accounts, events, activity) behind `INTERNAL_COMMERCIAL_API_ENABLED=false` | mikairo-back #35 |

The brief forbids implementing the commercial endpoints in this phase; they
were built and approved as pilot work earlier. Proposal (decision P3-D2): keep
them, disabled by the flag, and validate them in Phase 4.

## 3. Gaps found against the standard and the brief

| ID | Gap | Requirement | Severity |
|---|---|---|---|
| G1 | Base URL validation allows any HTTPS host and any single-label HTTP host (for example the Lúmina OS `db` container): no allowlist of destinations | Brief 8 (SSRF), threat model T6 | High |
| G2 | No correlation id: Lúmina OS sends none, Mikairo logs none and problems carry no `request_id` | IPI-OBS-05, brief 8 and 9.3 | Medium |
| G3 | Lúmina OS logs only failures; successful requests have no latency or status record | brief 9.3, IPI-OBS-02 | Medium |
| G4 | Dead Cloudflare Access client headers and settings remain in Lúmina OS after ADR-013 | brief 7 (no unnecessary secrets) | Low |
| G5 | Key generation, rotation and revocation leave no audit record; `401`/`403` from a producer is not recorded as a security event | brief 9.2, IPI-ERR-03 | Medium |
| G6 | No alert delivery | IPI-OBS-04 | Medium |
| G7 | Backups unencrypted, on the VPS only | IPI-LOS-11, IPI-LOS-12 (critical in the validation report, V-04) | Critical |
| G8 | Conformance checks IPI-TEST-01 to 10 not yet mapped one by one in Mikairo CI (most exist; mapping and gaps to confirm) | standard 17 | Medium |
| G9 | Private networks, `okroot-edge` subnet, edge cutover and Lúmina OS deployment not done on the VPS | IPI-SEC-08 to 10 | High (owner) |

## 4. Implementation plan

### 4.1 Repositories and branches

| Repo | Branch (from `dev`) | PR to |
|---|---|---|
| luminaw-os | `security/phase-3-integration-hardening` | `dev` |
| mikairo-back | `security/phase-3-request-correlation` | `dev` |
| mikairo-docs | `docs/phase-3-request-correlation` (only if the API doc changes) | `dev` |
| dev-standards | none, unless decision P3-D1 needs an ADR | `main` |

One PR per repo, opened at the end, merge commits only.

### 4.2 Changes

| Gap | Repo | Files | Change |
|---|---|---|---|
| G1 | luminaw-os | `config/settings.py`, `integrations/models.py`, `integrations/client.py`, `.env.example`, tests | `INTEGRATIONS_ALLOWED_HOSTS` (comma list, empty means none allowed). The model validator and the client both reject a base URL whose host is not listed; single-label HTTP stays allowed only if listed |
| G2 | luminaw-os, mikairo-back | `integrations/client.py`; `commercial/views.py`, `commercial/problems.py`, `InternalAccessLog` migration (new nullable column) | Lúmina OS sends `X-Request-ID` (UUID4) per request and logs it; Mikairo validates it (UUID only), stores it in the access log and returns it as `request_id` in problems |
| G3 | luminaw-os | `integrations/client.py` | One log line per request: source, path, status, latency, request id, attempt. Never the token |
| G4 | luminaw-os | `config/settings.py`, `integrations/client.py`, docs, `.env.example` | Remove `INTEGRATIONS_CF_ACCESS_*` |
| G5 | luminaw-os | `integrations/management/commands/integrations_signing_key.py`, `integrations/sync.py` | `AuditEvent` for key generation (kid only); `AuditEvent` when a producer answers `401` or `403` (source, code, request id) |
| G6 | luminaw-os | new `integrations/alerts.py`, `sync_integrations` command, settings | Staleness (30 min), drift (0.5 percent), failed reconciliation, circuit open over 1 hour, auth failures: email to `INTEGRATIONS_ALERT_EMAILS` through Django's mail backend, at most one email per alert and source per hour. Needs SMTP settings (decision P3-D4) |
| G7 | luminaw-os | `deploy/scripts/backup-db.sh`, `deploy/env.example`, `deploy/docs/operations.md` | Encrypt each dump to a public key before it touches disk, keep 14 daily and 8 weekly, copy to an off-host target (decision P3-D3) |
| G8 | mikairo-back | `backend/commercial/tests/` | Map IPI-TEST-01 to 10 to tests, add the missing cases (wrong `iss`, revoked `kid`, user JWT, tampered signature, environment mismatch) |
| G9 | VPS | none in repos | Owner window: `sudo bash deploy/scripts/deploy-edge.sh --create-networks`, recreate `okroot-edge` on 172.30.20.0/24, edge cutover after terracore-back #308 is on `main`, then deploy Lúmina OS production |

No new Python dependency: PyJWT, cryptography and httpx are already pinned in
both repos. G7 needs an encryption tool on the VPS (decision P3-D3).

### 4.3 Tests

- Unit: allowlist (allowed, not allowed, `db`, `localhost`, IP literals, userinfo tricks such as `http://allowed@evil`), correlation header format, log redaction (no `Bearer` in captured logs), audit rows for key events and auth failures, alert throttling.
- Integration, local: the end-to-end script against a local Mikairo with the private network reproduced in Docker (two compose projects on a user-defined network with the production subnet), checking: `/meta` with a valid assertion `200`; wrong `aud`, wrong `iss`, expired, replayed, unknown `kid`, missing scope all rejected; request from a container outside the subnet denied by nginx; `/internal/` through the public server `404`; public API unaffected.
- Security: gitleaks and dependency scans already in both CIs; `check --deploy` in luminaw-os CI; bandit and pip-audit in mikairo-back CI.
- Rotation drill, local: two `kid` accepted, switch signer, remove old `kid`, old assertions rejected.
- No test against production beyond one non-intrusive `404` request per public hostname after the cutover.

### 4.4 CI/CD

Reuse the existing workflows: luminaw-os `ci` (tests, `check --deploy`, gitleaks) and mikairo-back `ci` (tests, ruff, black, mypy, bandit, pip-audit, gitleaks, shellcheck, compose check). No new workflow. The allowlist and settings checks run inside the existing test suites.

### 4.5 Deployment and rollback

| Step | Who | Rollback |
|---|---|---|
| PRs auto-merge to `dev` when green | CI | revert PR |
| Owner promotes `dev -> stg -> main` | owner | revert on `main`, redeploy previous digest |
| Networks and edge cutover | owner with sudo | `deploy-edge.sh` keeps a backup; restore and restart `terracore-nginx` |
| Lúmina OS production deploy | owner (CD by digest) | `deploy-app.sh` rolls back to the previous digest |
| Mikairo production env for private-network mode, flag off | owner | remove env, redeploy |
| Connectivity check: enable the Mikairo source with scope `commercial.meta:read` only | owner | disable the source |

### 4.6 Risks

| Risk | Mitigation |
|---|---|
| Edge cutover breaks every product's public traffic | rehearsed locally; `nginx -t`; backup; two-step certificates; owner window |
| Allowlist misconfiguration stops sync | fails closed with a clear error in the source status; documented in `.env.example` |
| Alert mail spam | one email per alert and source per hour |
| Backup encryption key lost | owner keeps the private key off the VPS in two places; restore drill before relying on it |

## 5. Decisions needed

| ID | Decision | Options | Recommendation |
|---|---|---|---|
| P3-D1 | How to satisfy the brief's staging validation under ADR-013 | (a) keep ADR-013: validate in a local replica of the VPS topology, then a production connectivity check with only `commercial.meta:read` (no commercial data); (b) ADR-016: temporary staging integration with synthetic data on a `luminaw-os-mikairo-stg` network, removed after the phase | (a): it respects the owner's decision, costs no extra network or keys, and `/meta` carries no commercial data |
| P3-D2 | Commercial endpoints already on `dev` | keep them disabled by flag; remove them until Phase 4 | Keep, disabled |
| P3-D3 | Backup encryption tool and off-host target | `gpg` (usually present on the VPS) or `age` (new package); target chosen by the owner | `gpg` to a public key, no new package; target and key custody are the owner's |
| P3-D4 | Alert delivery | Django email through an SMTP account; skip alerts until a monitoring stack exists | SMTP account named by the owner; until then the command logs alerts only |

## 6. Owner answers (2026-12-02)

- Plan approved with P3-D1 (a), P3-D2 keep disabled.
- P3-D3: `gpg` encryption to a public key; off-host target **Cloudflare R2** through `rclone` (new package on the VPS, approved; installed in the owner's window). Bucket lifecycle rules enforce 14 daily and 8 weekly copies.
- P3-D4: **Brevo SMTP relay** (`smtp-relay.brevo.com:587`) with an SMTP key dedicated to Lúmina OS, through Django's SMTP backend (no new dependency).
- Owner wish: every product sends email the same way (roadmap, cross-cutting item).
