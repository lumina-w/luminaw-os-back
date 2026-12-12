# Audit brief (shared by all per-system auditors)

Context: Lumina W runs three products in production (TerraCore, OKRoot, Mikairo), a blog (blog-w) and an internal back-office called Lumina OS. The goal of this phase is to audit each system so a later design can centralize commercial and operational data (customers, users, organizations, plans, subscriptions, trials, payments, revenue, activity, churn) into Lumina OS through a secure, read-only, machine-to-machine integration, without sharing databases and without exposing the existing public APIs.

## Hard rules (read-only phase)

- Do NOT modify, create or delete anything inside any repository. No git checkout/switch/stash/commit/fetch/pull, no installs, no migrations, no builds, no test runs against real services, no network calls to production.
- Working trees may be dirty or on feature branches. Production code is `origin/main` (fall back to local `main` if `origin/main` is absent). Read production code with `git -C <repo> show origin/main:<path>`, `git -C <repo> ls-tree -r --name-only origin/main`, `git -C <repo> grep -n <pattern> origin/main -- <paths>`. Mention material differences you notice in `origin/dev` or the working tree, labelled as such.
- Never copy secrets, tokens, keys, connection strings, real hostnames/IPs of private infra, emails or any personal data into the report. If you find a committed secret or a real data file (e.g. a `db.sqlite3` in git), report its path and kind only, never its content. Do not open or query any `.sqlite3` database.
- Write in English, Markdown. Never use the em-dash character (U+2014); use commas, colons or parentheses.
- Do not assume features exist: everything stated must be backed by a file reference (`repo:path:line` or `repo:path` + symbol).

## Evidence labels (mandatory on every finding)

- `[VERIFIED]` seen in code/config at origin/main, with reference.
- `[INFERRED]` reasoned from code but not directly proven (say why).
- `[PENDING]` cannot be verified from the repo (runtime config, provider dashboard, production data); say what is needed to verify it.

## Report sections (use these headings, in this order)

1. Summary (5 to 10 bullets)
2. Repositories and scope audited (repo, ref + short SHA audited, what each repo is)
3. Stack and backend architecture
4. API structure, organization and versioning (list routers/URL confs, prefixes, versioning scheme, OpenAPI/schema generation if any, public vs internal endpoints)
5. Authentication and authorization (user auth, tokens, sessions, roles/permissions, tenant isolation, any existing service-to-service/API-key/HMAC mechanism)
6. Users, customers and organizations model (models, key fields, relations, multi-tenancy; distinguish user vs account/organization/tenant vs paying customer)
7. Plans, subscriptions, payments and billing model (models and fields, currency, amounts representation, invoices)
8. Subscription states and lifecycle (enumerate exact state values and transitions with references)
9. Free trials
10. User activity tracking (last_login, audit logs, events, analytics SDKs on front/page)
11. Payment provider integrations (provider, flow, SDK, what is stored locally vs at the provider)
12. Webhooks and events (inbound and outbound, signature verification, idempotency, replay protection)
13. Scheduled jobs and async processing (celery/cron/django-q/railway cron/GitHub Actions schedules, etc.)
14. Infrastructure and deployment (hosting, containers, environments dev/stg/prod, CI/CD workflows, env var NAMES only)
15. Existing security controls (CORS, CSRF, rate limiting/throttling, headers, secrets management, logging, dependency scanning, SAST)
16. Commercial data available for tracking (table: metric/datum, source model.field, availability VERIFIED/INFERRED/MISSING)
17. Sensitive data that must stay isolated (PII, payment data, domain data, tokens)
18. Risks, vulnerabilities and limitations relevant to integration (severity High/Medium/Low, reference, why it matters for integration)
19. Reusable vs new work (what can be reused for an internal read-only integration API, what must be built)
20. Open questions and access blockers

Add a short "Evidence index" at the end listing the main files consulted.
