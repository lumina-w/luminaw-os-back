# Implementation roadmap

> **Superseded on 2026-12-02** by `14-implementation-roadmap.md` (Phases 3 to 9). Kept for history.

Date: 2026-12-01. Status: **PROPOSAL.** Nothing here starts without explicit approval. Every phase follows the existing flow: branch from `dev`, PR to `dev` (squash), promotion `dev -> stg -> main` by the owner, feature flags off by default in production.

Guiding rules:
- Incremental and dark-launched: every product change ships disabled (`INTERNAL_COMMERCIAL_API_ENABLED=false`) and is enabled first in stg.
- Product availability first: no change to public endpoints, no blocking migrations (additive columns and tables only, backfills in batches).
- Pilot with one product (TerraCore: richest commercial data, Celery, local payments), then replicate.
- Each phase is independently reversible.

## Phase 0. Decisions and prerequisites

- **Objective:** approve the design and remove blockers that make ingestion unsafe.
- **Scope:** decisions D1 to D14 (`10-pending-decisions.md`); Lumina OS hardening; legal review.
- **Repos:** luminaw-os, dev-standards (draft only), product docs repos.
- **Dependencies:** none.

| Sub-stage | Activities | Deliverables |
|---|---|---|
| 0.1 Approvals | Review ADR-001 to ADR-012; resolve pending decisions | Approved ADRs (status Accepted), decision log |
| 0.2 Legal | Privacy review under Law 1581 (new purpose, RNBD, processors Railway/Cloudflare), policy text updates per product | Legal memo, updated privacy notices (drafts) |
| 0.3 Lumina OS hardening | Merge or close `feature/portfolio-links-and-sync-roadmap`; fail-closed `DEBUG`/`SECRET_KEY`; password validators; roles (viewer, analyst, admin) with permission checks; MFA; login throttling; validate `next`; CSP; LOGGING + audit; non-root container; fix `DATABASE_URL` parsing (keep `sslmode`); add Mikairo to seed | PRs to luminaw-os |
| 0.4 Lumina OS platform | Staging environment on Railway; CI (tests, `check --deploy`, pip-audit, gitleaks, CodeQL); confirm Railway cron, backups and encryption at rest | stg URL, CI workflow, ops doc |

- **Tests:** functional tests per role; `check --deploy` clean; security: login brute-force throttled, MFA enforced, open redirect closed.
- **Acceptance:** all High findings for Lumina OS (R3) closed; stg exists; ADRs accepted.
- **Risks:** hardening breaks current users' access (mitigate with a pre-announced window and an admin break-glass account).
- **Deploy:** normal promotion; settings changes behind env vars set before deploy.
- **Rollback:** revert PR; env vars restore previous behaviour; MFA enrolment can be disabled per user by admin.

## Phase 1. Standard and contract

- **Objective:** freeze contract v1 and the standard as reviewable artifacts.
- **Repos:** dev-standards (standard), a contract home (D11: dev-standards or a new `lumina-w/contracts`), agents (optional CI job).

| Sub-stage | Activities | Deliverables |
|---|---|---|
| 1.1 Standard | Move `06-internal-product-integration-standard.md` into dev-standards `docs/`, add Mikairo and luminaw-os to scope lists | PR to dev-standards, tag `v0.7.0` |
| 1.2 Contract | Finalize `07-openapi-...yaml`; lint with Spectral/Redocly in CI; publish with SHA-256 | Contract v1.0.0 |
| 1.3 Test kit | Contract test kit (schema validation of responses, negative auth matrix, field allowlist) runnable against any base URL | Test kit + docs |
| 1.4 Django reference package | Auth class (JWT assertion, `kid` set, `jti` cache), cursor paginator, problem renderer, outbox model/writer, spectacular exclusion hook | Private package, tagged |

- **Tests:** package unit tests (100 percent of auth branches); kit self-test against a mock server.
- **Acceptance:** contract lint clean; kit detects injected violations (unknown field, wrong `aud`, replay).
- **Risks:** contract churn once products start; mitigated by pilot feedback window before 1.0.0 final.
- **Deploy/Rollback:** documentation and packages only; rollback by tag.

## Phase 2. Product data foundations (no exposure)

- **Objective:** make products record history and money correctly before anything is exposed. Valuable even if the integration stopped here.
- **Repos:** terracore-back, okroot-back, mikairo-back.

| Sub-stage | Product | Activities |
|---|---|---|
| 2.1 | TerraCore | Outbox table + writes on plan/status/trial/cancellation/payment changes (transactional); `Payment.tenant` to `PROTECT` and tenant soft-delete or pseudonymized link; store currency on `Payment`; persist Wompi events (unique provider id) and verify amount/currency/environment; fix console MRR definition; stop reading `User.trial_status`/`subscription_status` for billing; optional UTM capture at signup |
| 2.2 | OKRoot | `Invoice`/`Payment` model fed by `invoice.paid`, `invoice.payment_failed`, `charge.refunded`; store Stripe customer id; handle `customer.subscription.updated/deleted` (set `canceled`, `past_due`); event-id idempotency table; return non-2xx on processing failure; exempt webhook from anon throttle; outbox; write `last_seen_at`; reconcile price catalogue (D10) |
| 2.3 | Mikairo | Outbox fed by `core.registry` lifecycle hooks (`account.created`, `account.deleted` before purge, `account.erased`); daily activity aggregate selector; rename remaining `kairo` identifiers that would leak into the contract |

- **Dependencies:** Phase 0.1 (event and status definitions), 1.4 package (outbox model) or a local equivalent.
- **Tests:** unit tests per transition emitting exactly one event; migration tests on a prod-sized anonymized copy where available; OKRoot webhook tests for each new event type including signature failure and duplicate delivery; TerraCore test that deleting a tenant no longer deletes payments.
- **Security tests:** webhook replay/duplicate tests; bandit/CodeQL on new code.
- **Acceptance:** every state change in stg produces the expected outbox event; OKRoot local payments match Stripe test-mode for a full subscribe/renew/fail/cancel/refund cycle; zero changes in public API responses (snapshot tests).
- **Risks:** migration lock on large tables (low: current volumes are small `[PENDING]`); webhook behaviour change causing Stripe retries storm (mitigate: deploy handler fixes before enabling non-2xx).
- **Deploy:** additive migrations first, code second; outbox writes behind `COMMERCIAL_OUTBOX_ENABLED` flag (on in stg, then prod).
- **Rollback:** disable flag (writes stop, table stays); revert code; additive migrations are left in place (no destructive down-migrations in prod).

## Phase 3. Internal API pilot (TerraCore)

- **Objective:** first contract-compliant producer in stg, then prod, read by nothing but the test kit.
- **Repos:** terracore-back, terracore infra (nginx conf in repo), Cloudflare config.

| Sub-stage | Activities |
|---|---|
| 3.1 | Implement `/internal/commercial/v1/*` with the reference package and allowlist serializers; spectacular exclusion; DRF `internal` throttle; `statement_timeout`; audit logging |
| 3.2 | nginx `location /internal/` with `limit_req` and edge verification; Cloudflare Access service token or mTLS rule (D3); origin firewall to Cloudflare ranges if not already |
| 3.3 | Key provisioning for stg (Lumina OS stg key pair; public key in TerraCore stg env) |
| 3.4 | Run contract test kit and ZAP baseline against stg; fix findings |
| 3.5 | Enable in prod with the flag; run kit read-only against prod with a prod key held only in Lumina OS prod |

- **Acceptance:** kit green in stg and prod; negative auth matrix all rejected; public schema has no `/internal/`; p95 latency under 300 ms at `limit=500`; no measurable impact on public API latency.
- **Risks:** edge rule misconfiguration exposing the namespace (mitigated by app-layer auth still required and the negative tests); key leakage (rotation runbook tested in stg).
- **Deploy:** flag off in prod until stg passes; enable during low traffic.
- **Rollback:** flag off (namespace returns 404); revoke `kid`; remove edge rule last.

## Phase 4. Lumina OS integrations app

- **Objective:** ingest, store and reconcile TerraCore data in Lumina OS stg, then prod.
- **Repos:** luminaw-os.

| Sub-stage | Activities |
|---|---|
| 4.1 | Models (`ProductSource`, `SyncRun`, `ExternalAccount`, `ExternalSubscription`, `ExternalPayment`, `ExternalPlan`, `CommercialEvent`, `ActivityDaily`, `MetricSnapshot`, `FxRate`) |
| 4.2 | HTTP client (httpx) with JWT signer, retries, timeouts, circuit breaker |
| 4.3 | Management commands `sync_events`, `sync_incremental`, `reconcile_full`, `sync_activity`, `compute_metrics`; Railway cron service using the same image |
| 4.4 | Erasure propagation; retention jobs |
| 4.5 | Operational view: per-source status, last sync, drift, errors (admin role only) |

- **Tests:** unit tests with recorded fixtures; integration tests against TerraCore stg; idempotency (replay the same batch twice, no duplicates); cursor rewind recovery; outage simulation (producer 503 for 1 hour, then catch-up).
- **Security tests:** signer never logs tokens; role checks on new views; secrets only from env.
- **Acceptance:** after 7 days in stg, zero unexplained drift; replay and outage tests pass; erasure propagates within 72 hours.
- **Deploy:** stg first; prod cron enabled after acceptance.
- **Rollback:** disable cron service; data tables remain (no product impact).

## Phase 5. Rollout to OKRoot, Mikairo, blog and leads

| Sub-stage | Scope | Notes |
|---|---|---|
| 5.1 | OKRoot internal API | Requires 2.2 complete; extra allowlist tests for health fields; fix public schema exposure |
| 5.2 | Mikairo internal API | Capabilities: accounts, events, activity only; privacy policy update before prod (D6, legal) |
| 5.3 | Leads | Reconcile `leads.sql` with live schema; create read-only role + view with non-sensitive columns (D12); rate limit `/api/contact` |
| 5.4 | Blog (optional) | Aggregate-only adapter (readers, newsletter counts via Brevo, engagement) under same auth model |

- **Acceptance per product:** same as Phases 3 and 4.
- **Rollback per product:** flag off, disable its `ProductSource`.

## Phase 6. Dashboards and indicators

- **Objective:** commercial dashboards in Lumina OS built only on replicated data.
- **Activities:** metric catalogue with versioned definitions; KPI tiles (reuse `summary-card`); per-product and consolidated views (registered, active, trials, paying, MRR, ARR, churn, retention cohorts, conversion, adoption); "history valid from" markers; CSV export restricted to analyst/admin.
- **Tests:** metric unit tests on synthetic datasets with known answers (MRR with annual plans, licenses excluded, cancellation at period end); permission tests.
- **Acceptance:** metrics reproduce hand-calculated values on a stg dataset; dashboard loads without calling products.
- **Rollback:** hide views by feature flag.

## Phase 7. Operations and hardening

- Alerting (staleness, drift, auth failure spikes); key rotation drill (90 days) executed once end to end; quarterly access review; incident runbook (revocation, cursor rewind, full reconcile); compliance appendix of the standard updated; optional nudge webhooks if latency needs it.

## Indicative sequence

```
Phase 0 ──> Phase 1 ──> Phase 3 (TerraCore) ──> Phase 4 ──> Phase 5 ──> Phase 6 ──> Phase 7
             └──> Phase 2 (all products, in parallel) ──┘
```

Durations are not estimated here; they depend on decisions D1 to D14 and team capacity `[PENDING]`.
