# Threat model and security analysis

Date: 2026-12-01. Scope: the proposed architecture in `04-integration-architecture.md`. Status: **PROPOSAL.** Method: STRIDE per component plus data-flow review. Findings from the audits are referenced as R1..R12 (see `03-comparative-analysis.md`, section 11).

## 1. Assets

| Asset | Where | Sensitivity |
|---|---|---|
| A1 Product domain data (farm finance, health data, habits) | Product DBs | Critical. Must never leave the product through this integration |
| A2 Commercial facts (plans, subscriptions, payments) | Product DBs, Lumina OS replica | High (business confidential, pseudonymous) |
| A3 Personal data (emails, names, IDs) | Product DBs; Lumina OS only if D6 approved | High (Law 1581 of 2012) |
| A4 Lumina OS signing private key | Lumina OS secret store | Critical (grants read on all products) |
| A5 Product verification public keys and `jti` cache | Products | Medium (integrity matters) |
| A6 Leads | Supabase `public.leads` | High (PII) |
| A7 Metrics and dashboards | Lumina OS | High (business confidential) |
| A8 Audit logs | Products, Lumina OS | Medium (integrity matters) |

## 2. Trust boundaries and data flows

1. Internet to product edge (Cloudflare) to nginx to Django internal view to product DB (read-only queries).
2. Lumina OS (Railway) outbound HTTPS to product edges.
3. Lumina OS staff browser to Lumina OS panel.
4. Lumina OS to Supabase read-only view (leads), Brevo/GA4 (optional connectors).
5. Product to payment providers (unchanged by this integration, but a source of truth for A2).

## 3. STRIDE analysis

| ID | Threat | Component | Likelihood | Impact | Controls `[PROPOSAL]` |
|---|---|---|---|---|---|
| T1 | **Spoofing**: attacker calls `/internal/*` pretending to be Lumina OS | Product internal API | Medium | High | Edge auth (Cloudflare Access service token or mTLS) on `/internal/*`; nginx `location /internal/` denies unless edge header/cert verified; app-level signed JWT assertion (`aud` = product, `exp` 60 s, `kid` pinned); no user auth class accepted on the namespace; deny by default |
| T2 | Spoofing: attacker reaches the VPS origin directly, bypassing Cloudflare | Product nginx | Medium | High | Origin firewall allows 443 only from Cloudflare IP ranges (Mikairo already refreshes them weekly `[VERIFIED]`); Authenticated Origin Pulls; app-layer assertion still required |
| T3 | Spoofing: a stolen user JWT or session used on internal routes | Product | Medium | High | Internal views use only `InternalServiceAuthentication`; tests assert that a valid user token gets `401` |
| T4 | **Tampering**: response altered in transit | Channel | Low | Medium | TLS 1.2+ end to end (Cloudflare Full Strict); HSTS already present in products `[VERIFIED]` |
| T5 | Tampering: forged events injected into Lumina OS | Lumina OS ingestion | Low | High | Pull model: Lumina OS only accepts data from responses to its own authenticated requests to pinned base URLs; no inbound data endpoint in v1; optional nudge webhook carries no data |
| T6 | Tampering: product-side outbox altered to rewrite history | Product DB | Low | Medium | Outbox is append-only (no update/delete grants to the app role except pruning job, or DB trigger rejecting updates); Lumina OS keeps its own immutable copy; reconciliation flags divergence |
| T7 | **Repudiation**: no record of who read what | Both | Medium | Medium | Product logs each internal request (`kid`, `jti`, scope, endpoint, record count, status) to `AuditEvent`/`AuditLog`; Lumina OS logs each `SyncRun` and every staff view of account-level pages |
| T8 | **Information disclosure**: internal endpoint returns domain or health data | Product serializers | Medium | Critical | Dedicated allowlist serializers per resource; never inherit from public serializers; contract test fails if a response contains an unknown field; explicit deny-list test for `User` health fields (OKRoot) and habit content (Mikairo) |
| T9 | Information disclosure: internal routes appear in public OpenAPI or docs | Product schema | Medium | Low | Exclude namespace from drf-spectacular (`SPECTACULAR_SETTINGS` preprocessing hook) and assert it in a test; OKRoot schema endpoint made staff-only (R11) |
| T10 | Information disclosure: Lumina OS breach leaks consolidated data of all products | Lumina OS | Medium | High | Data minimization (pseudonymous IDs, no B2C PII); Lumina OS hardening (R3): fail-closed settings, MFA, roles (viewer, analyst, admin), login throttling, CSP, audit; Postgres encryption at rest `[PENDING Railway]`; backups encrypted |
| T11 | Information disclosure: Lumina OS signing key leaked | Lumina OS secrets | Low | Critical | Key only in Railway secret env (or KMS if adopted); separate keys per environment; per-product audience limits blast radius of misuse; rotation every 90 days with `kid` overlap; immediate revocation by removing `kid` from product key set (config change, no code deploy if keys are read from env) |
| T12 | Information disclosure: verbose errors leak internals | Product | Low | Low | RFC 9457 problem details with stable `code`, no stack traces; `DEBUG=False` enforced at startup |
| T13 | **Denial of service**: Lumina OS bug or attacker floods internal API | Product | Medium | Medium | Edge rate limit; nginx `limit_req` zone for `/internal/` (for example 5 r/s burst 10); DRF throttle scope `internal` per `kid`; `limit` max 500; DB `statement_timeout` (5 s) on the internal path; indexes on `updated_at` and outbox sequence |
| T14 | DoS: product outage stalls Lumina OS | Lumina OS | Medium | Low | Per-source isolation (one failing source does not block others); timeouts 10 s connect/read; circuit breaker after 5 consecutive failures |
| T15 | **Elevation of privilege**: token valid for one product used on another | Products | Low | High | `aud` must equal the product slug; products reject other audiences |
| T16 | EoP: scope escalation to PII | Products | Low | High | `commercial.contacts:read` disabled by default and granted per product by config; contact fields omitted unless scope present |
| T17 | EoP: any Lumina OS user sees everything | Lumina OS | High (today) | High | Introduce roles and object-level permissions before ingestion (R3) |
| T18 | Replay of captured request | Product | Low | Medium | `exp` 60 s, `jti` single use cached 120 s (Redis or DB), `iat` skew 30 s |
| T19 | Supply chain: compromised dependency in auth path | Both | Low | High | Use maintained JWT library (PyJWT with `cryptography`), pinned versions, pip-audit/Dependabot/CodeQL (exists in TerraCore and Mikairo, missing in OKRoot back and Lumina OS) |
| T20 | Shared Supabase leads table abused (R6) | Landings | Medium | High | Lumina OS gets a dedicated read-only role on a restricted view, never the service role key; rate limit and bot protection on `/api/contact` |
| T21 | Environment mix-up: stg Lumina OS reads prod data or vice versa | Both | Medium | High | Separate key pairs, `aud` includes environment (`terracore:prod`), `iss` includes environment, product rejects mismatches; separate base URLs in config |
| T22 | Webhook spoofing on product payment endpoints corrupts commercial data at source (R5, R8) | Products | Low | High | Keep signature checks; add event store with provider event id uniqueness; validate amount, currency and environment against the local payment; answer non-2xx on processing failure (OKRoot) |

## 4. Required control set (summary)

| Control | Requirement |
|---|---|
| Authentication | Signed JWT assertion (EdDSA or ES256), `iss`, `aud`, `scope`, `iat`, `exp` <= 60 s, `jti`; plus edge authentication on `/internal/*` |
| Authorization | Scopes per endpoint; deny by default; read-only verbs only (`GET`, `HEAD`) |
| Network isolation | Cloudflare proxy mandatory; origin accepts only Cloudflare ranges; `/internal/` nginx location with edge verification; never expose Django admin or internal routes on a non-proxied host |
| Credential lifecycle | One key pair per Lumina OS environment; 90-day rotation with two active `kid`s during overlap; revocation runbook; secrets only in platform secret stores, never in repos; documented in each `.env.example` by name |
| Encryption | TLS Full Strict; encryption at rest for Lumina OS DB and backups `[PENDING provider]` |
| Rate limiting | Edge, nginx and DRF throttles on `/internal/`; webhook endpoints exempt from anonymous throttles but protected by signature (OKRoot fix) |
| Audit | Every internal request logged in the product; every sync and every staff access to account-level views logged in Lumina OS; logs retained 1 year |
| Environment separation | Distinct keys, audiences, base URLs and databases per environment; stg Lumina OS only talks to stg products |
| Data minimization | Allowlisted fields; pseudonymous `external_id` (opaque, not the internal PK if that leaks counts, see D7); no B2C PII; aggregates for activity |
| Privacy compliance | See section 5 |
| Monitoring | Alerts on auth failures spike on `/internal/`, sync staleness, reconciliation drift, unexpected fields |

## 5. Personal data protection (Colombia, Law 1581 of 2012 and Decree 1377 of 2013; GDPR where EU users exist)

Facts: TerraCore, OKRoot and Mikairo are operated by Lumina W and the integration moves data between systems of the same controller. `[INFERRED]` that Lumina W is the controller for all products; `[PENDING legal confirmation]`.

Obligations and proposed handling `[PROPOSAL]`:
- **Purpose limitation:** commercial analytics and account management is a new or extended purpose. Update each product's privacy policy and processing notice before go-live; Mikairo's policy explicitly states "no profiling third parties in the app" `[VERIFIED]`, so internal commercial analytics must be described.
- **Sensitive data (art. 5 and 6):** health data (OKRoot) and habit data (Mikairo, classified as sensitive in its own privacy requirements `[VERIFIED]`) are excluded entirely from the integration. Only counts and timestamps leave the product.
- **Minimization and pseudonymization:** B2C accounts are identified by opaque IDs only; B2B billing contact (TerraCore) only if D6 approves, under `commercial.contacts:read`.
- **Data subject rights:** erasure and rectification propagate through `account.erased` and `account.updated` events; Lumina OS keeps only pseudonymous financial facts required by accounting law.
- **Database registration:** check whether Lumina OS constitutes a new database requiring registration in the RNBD (SIC) `[PENDING legal]`.
- **Processors:** Railway (Lumina OS hosting) and Cloudflare become processors of the consolidated data; verify DPA and international transfer basis `[PENDING legal]`.
- **Security measures and incident response:** document in each product's security policy; breach notification to SIC within the legal deadline.

## 6. Pre-existing issues that block or weaken the integration

| Issue | Must fix before | Reference |
|---|---|---|
| Lumina OS fails open (`DEBUG` default true, fallback `SECRET_KEY`) | Any data ingestion | `luminaw-os:config/settings.py:6-7` |
| Lumina OS single-tier authorization, no MFA, no throttling, open redirect after login | Any data ingestion | `02-audit-lumina-os.md` sections 8, 15 |
| OKRoot webhook swallows errors with 200; cancellations and refunds unhandled | OKRoot revenue integration | `okroot-back:apps/payments/views.py:105-108` |
| TerraCore `Payment.tenant` CASCADE | TerraCore go-live | `terracore-back:backend/billing/models.py:77` |
| OKRoot schema endpoint publicly reachable | Adding internal routes to OKRoot | `01-audit-okroot.md` section 4 |
| Shared leads table written with service role, DDL drift | Leads integration | `01-audit-blog.md` section 7 |

## 7. Security tests to include in every phase

- Negative auth matrix on every internal endpoint: no token, expired, wrong `aud`, wrong `iss`, unknown `kid`, replayed `jti`, missing scope, valid user JWT, valid session cookie. All must fail with `401`/`403`.
- Field allowlist test: response keys equal the contract schema exactly.
- Schema exclusion test: public OpenAPI contains no `/internal/` path.
- Edge test (stg): request to `/internal/` without edge credential is blocked at Cloudflare; direct-to-origin request is blocked by firewall.
- Rate limit test (stg): burst above limit returns `429` with `Retry-After`.
- DAST (OWASP ZAP baseline) against stg internal namespace with valid credentials; SAST (CodeQL/bandit) on new code.
- Lumina OS: `manage.py check --deploy` clean; permission tests per role; MFA enforced.
- No intrusive testing against production.
