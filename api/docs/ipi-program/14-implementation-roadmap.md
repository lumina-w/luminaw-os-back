# Implementation roadmap: Phases 3 to 9

Date: 2026-12-02. Deliverable 12 of the Phase 2 brief. Replaces
`08-implementation-roadmap.md`, whose Phases 0 to 2 are done and whose later
phases assumed TerraCore as pilot, Railway, Cloudflare Access and staging
integrations. Requirements refer to LW-STD-IPI 1.2.0 (`lumina-w/dev-standards`).

Order and scope follow the brief, with one change approved as DR-27: each
phase lists what the Mikairo pilot already delivered on `dev`, so the work
left is smaller than the phase names suggest. Promotion `dev -> stg -> main`
and every VPS change are owner steps.

## Phase 3. Infrastructure and security mechanisms

- **Objective:** the production platform the integration needs, before any data flows.
- **Scope:** private networks, shared edge cutover, Lúmina OS on the VPS, keys, backups, conformance tooling.
- **Already done:** edge configuration, network scripts and the `/internal/` deny versioned in luminaw-os (#12, #13); terracore-back behind-edge change on `dev` (#308).

| Sub-stage | Work | Repo or place |
|---|---|---|
| 3.1 | Create `luminaw-os-mikairo`, `-terracore`, `-okroot` networks; recreate `okroot-edge` on 172.30.20.0/24 | VPS (owner, sudo) |
| 3.2 | Shared edge cutover from `terracore-nginx` (plan v3 step 4), then OKRoot and Mikairo behind the edge | VPS, terracore-back, okroot-back, mikairo-back |
| 3.3 | Lúmina OS production on the VPS: DNS, certificates, GHCR login, env files, `DEPLOY_ENABLED_PROD` | VPS, luminaw-os |
| 3.4 | Encrypted backups to an off-host target, restore drill (IPI-LOS-11, 12) | luminaw-os `backup-db.sh`, owner picks the target |
| 3.5 | Production signing key pair; private key only in the Lúmina OS env file | Lúmina OS production |
| 3.6 | Alert email delivery (IPI-OBS-04) | luminaw-os |
| 3.7 | Shared contract test kit (IPI-TEST-12), optional in this phase | dev-standards or a new repo (ADR) |

- **Dependencies:** owner window; terracore-back #308 promoted to `main`.
- **Deliverables:** networks and edge live; Lúmina OS production running; encrypted off-host backup; key provisioned.
- **Tests:** `deploy-edge.sh --check`; `nginx -t`; one request to `/internal/` on each public hostname answers `404`; restore of an encrypted backup into an isolated database.
- **Acceptance:** all products serve through the edge with no regression; Lúmina OS reachable only by staff; backup restore verified.
- **Risks:** edge cutover outage across products (rehearsed locally, two-step certificates); other sessions changing `/opt/shared-edge`.
- **Deploy and rollback:** edge install keeps a backup and reloads only after `nginx -t`; rollback restores the previous config and restarts `terracore-nginx` on 80/443.

## Phase 4. Pilot internal API (Mikairo)

- **Objective:** Mikairo's internal API live in production behind the private network.
- **Already done on `dev`:** `commercial` app (outbox, tombstone, activity aggregate, synthetic backfill), `/internal/commercial/v1`, `method_not_allowed`, private-network mode on port 8081 (#33, #35, #36, #37); docs (mikairo-docs #32, #34, #35).

| Sub-stage | Work |
|---|---|
| 4.1 | Fill IPI-TEST-01 to 10 gaps in mikairo-back CI, if any, and sign the checklist column |
| 4.2 | Privacy policy names the commercial analytics purpose (IPI-GOV-02) |
| 4.3 | Owner promotes mikairo-back and mikairo-docs to `main` |
| 4.4 | Production env: `INTERNAL_COMMERCIAL_EDGE=private-network`, `INTERNAL_SUBNET`, public key; flag off |

- **Dependencies:** Phase 3.1 to 3.3; legal review for 4.2 (V-11).
- **Deliverables:** production deployment with the flag off; signed checklist column.
- **Tests:** CI conformance; outbox go-live synthetic events counted against account totals.
- **Acceptance:** standard 18 items 1 to 3.
- **Risks:** outbox lock contention (low volume); privacy notice delay.
- **Deploy and rollback:** migrations additive; flag off returns `404` on the namespace; previous image by digest.

## Phase 5. Pilot integration with Lúmina OS

- **Objective:** Lúmina OS ingests Mikairo in production.
- **Already done on `dev`:** `integrations` app, signer, client, jobs, scheduler, circuit breaker, admin view, `sync` container, audit retention purge (luminaw-os #9, #11, #12, #13).

| Sub-stage | Work |
|---|---|
| 5.1 | Owner promotes luminaw-os to `main` (assign staff groups, enrol MFA right after deploy) |
| 5.2 | Configure the Mikairo source (base URL `http://mikairo-production-nginx:8081/internal/commercial/v1`, `kid`, scopes) |
| 5.3 | Turn on Mikairo's flag; first full reconciliation |

- **Dependencies:** Phases 3 and 4.
- **Deliverables:** Mikairo source active; sync runs recorded.
- **Tests:** first reconciliation drift zero; manual `sync_integrations` run per kind.
- **Acceptance:** standard 18 items 4 and 5.
- **Risks:** clock skew on the host (assertion lifetime 60 s); misconfigured subnet.
- **Deploy and rollback:** disable the source in Lúmina OS and the flag in Mikairo; data stays.

## Phase 6. Functional and security validation

- **Objective:** prove the pilot meets the standard in production.

| Sub-stage | Work |
|---|---|
| 6.1 | 7 days of production sync: no unexplained drift or failed run |
| 6.2 | Erasure drill with an account created for it; propagation within 72 hours |
| 6.3 | Key rotation drill (standard 15.3 steps 1 to 3) |
| 6.4 | DAST baseline against a local instance (IPI-TEST-11); no tests against production beyond the single `404` check |
| 6.5 | Alert test: stop the source, confirm the staleness email |

- **Deliverables:** validation report; checklist sign-off for Mikairo and Lúmina OS.
- **Acceptance:** standard 18 integration criteria; no open high finding.
- **Risks:** drift from definitions (fix in a standard PATCH or MINOR).
- **Rollback:** disable the source; findings fixed on `dev`.
- **Status (09-12-2026):** 6.2, 6.3, 6.4 and 6.5 passed on the local stacks; 6.3 raised R-1 (access log without the refused `kid`, fixed in mikairo-back #138 and terracore-back #427) and R-2 (re-enable the source after a rotation, runbook step); DAST raised D-1 to D-3, all low. 6.1 and the production runs wait for Phase 3 in production. Report: `24-phase-6-validation-report.md`.

## Phase 7. Remaining products

| Sub-stage | Product | Work |
|---|---|---|
| 7.1 | TerraCore | Foundations: `Payment.tenant` PROTECT and pseudonymized link (V-09), currency on payments, Wompi event store and checks, outbox, Enterprise price on the subscription (DR-14), console MRR from `commercial-model.md`, stop reading `User.trial_status` for billing |
| 7.2 | TerraCore | Internal API with billing capabilities on `luminaw-os-terracore`:8081, conformance in CI, docs |
| 7.3 | Lúmina OS | Billing ingestion (plans, subscriptions, payments), FX table (TRM) |
| 7.4 | OKRoot | Opaque account id, local invoices and payments from Stripe events, event store, non-2xx on failure, cancellation and refund handling (DR-16, V-10), outbox, schema endpoint made private |
| 7.5 | OKRoot | Internal API on `luminaw-os-okroot`:8081 |
| 7.6 | Leads | Read-only role on a restricted view; stop the service role key in landings (DR-17, V-14) |
| 7.7 | Blog | Reduced profile, aggregates only (DR-29), when a contract MINOR adds the resource |

- **Dependencies:** Phase 6 accepted; OKRoot price decision (DR-14); TerraCore Enterprise prices entered.
- **Tests:** standard 17 per product; TerraCore test that deleting a tenant keeps payments; OKRoot webhook tests per event type including duplicates and signature failure.
- **Acceptance:** standard 18 per product; OKRoot local payments match Stripe test mode over a full subscribe, renew, fail, cancel and refund cycle.
- **Risks:** Stripe retry storm when non-2xx is enabled (ship handler fixes first); Wompi flow regressions.
- **Deploy and rollback:** additive migrations first; flags per product; disable the source.
- **Status (09-12-2026):**
  - 7.1 and 7.2: done in terracore-back #427 (Wompi event store, agreed Enterprise price, erasure that keeps payments, MRR from `commercial-model.md`, trial dates from the tenant, internal commercial and catalog APIs). Left: DR-26 conformance mapping, the `luminaw-os-terracore` network in production, the owner's Enterprise prices.
  - 7.3: not started. Mikairo already serves `plans`, `subscriptions` and `payments` (empty until it charges), so the OS shows zero revenue for it once 7.3 lands.
  - 7.5: started 09-12-2026 without billing (accounts, events, activity, profile, catalog); billing waits for 7.4 and the OKRoot price decision (DR-14).
  - 7.4, 7.6, 7.7: not started.

## Phase 8. Commercial dashboard and indicators

- **Objective:** dashboards in Lúmina OS on replicated data only.
- **Work:** metric catalogue implementing `commercial-model.md` v1 with versions; KPI tiles; per-product and consolidated views; "valid from" markers; CSV export for `analyst` and `admin`.
- **Tests:** metric unit tests on synthetic datasets with hand-computed answers (annual plans, licenses excluded, cancellation at period end, refunds, FX); permission tests.
- **Acceptance:** indicators reproduce hand calculations; no page calls a product.
- **Risks:** misread metrics before enough history (markers mitigate).
- **Rollback:** hide views by flag.

## Phase 9. Automation by events and webhooks

- **Objective:** lower latency and proactive notifications without new data paths.
- **Work:** producer nudge (IPI-EVT-02) and its Lúmina OS endpoint; outbound notifications from Lúmina OS (IPI-EVT-03), for example alerts or CRM updates.
- **Tests:** nudge negative authentication matrix; rate limit; nudge carries no data.
- **Acceptance:** event-to-dashboard latency under 1 minute with nudge; no new inbound data path.
- **Risks:** a new inbound endpoint on Lúmina OS (signed, private network only).
- **Rollback:** disable nudge handling; scheduled pulls continue.

## Product page fed by the producer API (added 2026-12-04)

- **Objective:** every tab of the Mikairo product page in Lúmina OS shows production data from Mikairo's internal APIs only.
- **Already done:** luminaw-os-back #43 and luminaw-os-front #27 on `dev` (catalog replica, producer tabs); mikairo-back `main` (`909e95e`) carries the internal catalog and `/profile`; Mikairo's internal commercial API is on in production (`private-network`, `mikairo:prod`).
- **State found 2026-12-04:** Mikairo production still runs image `6078328` (2026-12-02), without the catalog or `/profile`, because `VPS_DEPLOY_ENABLED` is not `true` in the `production` environment, so CD builds `main` but skips the deploy. `docs.mikairo.co` does not resolve.

| Step | Work | Who |
|---|---|---|
| P.1 | Decide Mikairo's `PRODUCT_PROFILE_COMMERCIAL_STATUS` (`beta` proposed) | Owner |
| P.2 | Mikairo production: back up `.env.prod`, add `INTERNAL_CATALOG_API_ENABLED=true` and the `PRODUCT_PROFILE_*` values, check out `909e95e`, `deploy/scripts/deploy.sh prod sha256:5523a589...`, `seed_catalog`. Prepared as a script; the auto-mode classifier refused to run it | Owner runs it |
| P.3 | Decide whether `VPS_DEPLOY_ENABLED=true` in mikairo-back's `production` environment, so `main` deploys by itself | Owner |
| P.4 | Promote luminaw-os-back (82 commits) and luminaw-os-front (94 commits) `dev -> stg -> main` | Owner merges |
| P.5 | OS admin: Mikairo source `catalog_base_url=http://mikairo-production-nginx:8081/internal/catalog/v1`, then a manual catalog sync | After P.2 and P.4 |
| P.6 | Check every product page tab against production data | After P.5 |

### Internal commercial API: proposed additions (to decide)

1. Deployment map per environment in `/profile` (`surfaces`): kind (landing, app, api, docs, admin), provider (Vercel, VPS, Cloudflare), domain, service or container, internal port, health URL, deployed version and date. Feeds `infra.Resource` in Lúmina OS.
2. Start commands stay in each repo's README or runbook; the API only links them (link kind `runbook`).
3. Profile stored in the database and edited from Lúmina OS through the internal catalog API, instead of `PRODUCT_PROFILE_*` environment variables that need a redeploy.
4. Commercial state per account: `last_active_on` (day), derived `activated`, `active`, `dormant` (30 days without use), `churned`; weekly retention cohorts and the signup to activation funnel.
5. Prospects: the waitlist is a Google Form today and never reaches mikairo-back. Decide whether prospects live in mikairo-back (consented endpoint, counts exposed to Lúmina OS) or in the Lúmina OS leads module.
6. Decided 09-12-2026 (owner): Mikairo declares plans, subscriptions and payments now; subscriptions and payments answer empty pages until it charges, so the OS shows zero instead of "no data" (mikairo-back #135).

### Loose findings

- mikairo-page `dev` still uses `kairo.co` in `SITE_URL`, `robots.txt`, `llms.txt` and `DOCS_URL`.
- Private Django repos: the shared CI `Docker build` job is pinned to `ubuntu-latest`, which billing blocks (the `gate` moved to the caller runner in agents `v4.16.1`).

## Cross-cutting: one email path for every product

- **Objective:** every product and Lúmina OS send transactional email through the Brevo SMTP relay, each with its own revocable SMTP key, through Django's SMTP backend (owner wish, 2026-12-02).
- **Today:** Mikairo uses the Brevo API through `django-anymail`; TerraCore and OKRoot use generic SMTP settings (SendGrid and Gmail defaults in config).
- **Work:** per product, set `EMAIL_BACKEND` to the SMTP backend with `smtp-relay.brevo.com:587` and TLS, a dedicated SMTP key per product and environment, a verified sender domain (SPF, DKIM, DMARC) per product; Mikairo drops `django-anymail` if nothing else needs it; test with the console backend in CI and a real send in staging.
- **When:** after Phase 3, one PR per product, independent of the integration phases. Owner creates the SMTP keys and DNS records.
- **Risks:** deliverability changes while switching; switch one product at a time and watch Brevo's logs.
- **Rollback:** restore the previous email settings.

## Requirements to start Phase 3

1. Owner authorization to start Phase 3.
2. An owner window for the edge cutover and network creation (sudo on the VPS).
3. Off-host backup target decided: Cloudflare R2 through `rclone` (2026-12-02); the owner creates the bucket, a bucket-scoped token and the `gpg` key pair, and keeps the private key off the VPS.
4. terracore-back #308 promoted to `main` before the cutover.
