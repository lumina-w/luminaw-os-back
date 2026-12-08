# Roadmap

The phased plan of the business operating system (governance, virtual office, AI agents, and the 16 modules) is in [business-os-roadmap.md](business-os-roadmap.md).

- [ ] Implement the [roles, permissions, invitations and approvals](roles-and-permissions.md).

## Product data synchronization

Design: pulled transactional outbox plus reconciliation, as fixed by the Lúmina W integration standard (LW-STD-IPI 1.0.2) and its contract. Lúmina OS pulls; products never call it and Lúmina OS never connects to a product database.

### Done

- `integrations` app: signed pulls, event outbox, incremental and full reconciliation, daily activity, erasure propagation, metrics with a definition version, status page for admins, cron entrypoint (`sync_integrations due`); per-source frequencies, one runner per source, resumable reconciliation, run counters, read services with data freshness, audit of account-level reads. Validated end to end on a local replica of the production topology with synthetic data.
- Mikairo serves the contract for accounts, events and activity.

### Next

- Mikairo pilot in production only (LW-STD-IPI ADR-013): network `luminaw-os-mikairo`, Mikairo's production proxy joined to it with `/internal/` allowed only from that subnet, then seven days with zero unexplained drift before the next product.
- Pending as of 2026-12-03, in order:
  1. Restore GitHub Actions for the `lumina-w` organization (jobs refused for billing). Until then no CI runs and no CD image is built.
  2. Land the open Lúmina OS work in `dev` through CI: #25 (grouped sidebar, product tabs, public catalog API), #24 (retire the TerraCore docs sync config) and a PR for the metrics tab activity card fix (`active_accounts` to `active_users_1d` and `active_accounts_30d`), today only on `feature/os-combined-integration-preview`.
  3. Mikairo production deploy: owner merges mikairo-back #48 (`stg` to `main`, carries the gateway validation fix), CD builds the image, then deploy it by digest and check that `mikairo-production-nginx` is on `luminaw-os-mikairo`.
  4. Lúmina OS production: create the `mikairo` source (`http://mikairo-production-nginx:8081/internal/commercial/v1`), run `sync_integrations meta --source mikairo`, enable it.
  5. Owner registers at app.mikairo.co as the first user and checks the product metrics tab in production.
- TerraCore, then OKRoot: plans, subscriptions and payments (models, sync jobs, revenue metrics, FX in COP with the daily TRM).
- Dashboards of the derived indicators.

### Constraints

- Product databases remain their own source of truth.
- Credentials live only in deployment environment variables, never in links, the database or the repository.
- Lúmina OS keeps only the data the contract allows; personal data is limited to B2B billing contacts, and only once approved.

## Open work

What is still open in `luminaw-os-back`, as of 2026-12-08. Each item says what is missing and who it waits on. Front work lives in the same path of `luminaw-os-front` (`docs/roadmap.md`). Remove an item when it closes; the history stays in git and the pull requests.

### Promotion to production

- [ ] `stg -> main` pull request (`dev -> stg` #175 merged on 2026-12-07). Waits on: the owner merges it by hand.
- [ ] After the deploy, in the production web container: `python manage.py migrate` and `python manage.py seed_office_agents --align-autonomy` (orchestrator, reporting lines and roadmap autonomy levels). Waits on: the owner (SSH to the VPS).
- [ ] Confirm which agents production has today (the owner sees 3). Waits on: the owner.

### Waiting on the owner's review

- [ ] Code owner approval (they touch workflows): #217 (engineering-standards v1.12.0 baseline) and #219 (path standard).
- [ ] Major dependency updates Renovate does not merge by itself: Django 6 (#213), anthropic v2 (#212), `@lumina-w/dev-standards` v1 and v0.36 (#209, #208), postgres 19 (#206), pnpm 12.26 (#196), and GitHub Actions majors that also need code owner approval: checkout 7 (#197), build-push 7 (#200), login 4 (#201), setup-buildx 4 (#205).
- [ ] engineering-standards upgrade pull requests of `lumina-w-release` (#222 v1.14.0, #224 v1.14.1) show as blocked although they should merge without approval. Waits on: Claude, to find the cause.

### Environments and sample data

- [ ] Run the local stack from the `luminaw-os-back-dev` checkout, with its own `.env.local` and `.env.dev`, and retire the `os-back-env` worktree (environment standard and sample data merged with #204). Waits on: Claude.
- Local and dev hold fictitious data only (owner decision, 2026-12-07). Real data and real integrations (GitHub App, the Mikairo source, `INTEGRATIONS_*` keys) live only in production.
- [ ] Slack integration: does not exist yet; define what the OS should show from Slack before building it. Waits on: the owner.

### Offline sync

- [ ] #158: `GET /api/v1/profile/authenticator/` creates a TOTP device and returns the secret without `no-store`. Labelled for the dev agent.
- [ ] #159: version checks and action time for 54 editable resources, in batches labelled `dev-ft-ready` one at a time, since they all edit `VERSION_GAPS`: #167 clients, catalogue and links (first), #168 commercial and finance, #169 platform, #170 security and the GitHub hub, #171 marketing, support and knowledge, #172 engineering, design, executive and people.

### Notifications

- [ ] Web Push in production: run `python manage.py generate_vapid_keys`, put the pair, `WEBPUSH_VAPID_SUBJECT` and `WEBPUSH_ENABLED=true` in `deploy/.env.prod` and restart (`docs/operations.md`, "Web Push"). Until then notifications are in-app only. Waits on: the owner.
- [ ] Front: the bell, the device switch and the service worker push handler on `/api/v1/notifications/` (luminaw-os-front `docs/roadmap.md`). Waits on: Claude.
- [ ] Native Android and iOS apps (Capacitor, FCM/APNs): later. iOS needs an Apple Developer account and a Mac. Waits on: the owner.

### WhatsApp sales agent (Bird)

The number is connected in Bird with coexistence; `BIRD_API_KEY`, `BIRD_API_URL` and `WHATSAPP_FROM_NUMBER` are in `deploy/.env.prod`.

- [ ] Bird webhook to `https://os.luminaw.co/api/public/v1/whatsapp/webhook/` with `whatsapp.received`, `sent`, `delivered`, `read`, `failed`, `rejected`; the owner sets `BIRD_WEBHOOK_SECRET` in `deploy/.env.prod` and restarts. Waits on: production deploy.
- [ ] Real test from another phone; confirm that answers sent from the WhatsApp Business app reach the webhook as outbound events. Waits on: the webhook.
- [ ] Sales limits: raise `daily_run_limit` (30 today) and the monthly budget, shared by email and WhatsApp. Waits on: the owner.
- [ ] Next phases: templates to write first and follow-ups after 24 hours, audio and images.

### Email sales agent

- [ ] Production settings: `SALES_FROM_EMAIL`, `SALES_REPLY_TO`, `SALES_SIGNATURE`, `OS_PUBLIC_URL`, SMTP; SPF, DKIM and DMARC of the sending domain; `PUBLIC_LEAD_ORIGINS` and Turnstile. Waits on: the owner (signature name and title, sending address).
- [ ] Check that `terracore-docs` is indexed and linked to the product, and that TerraCore publishes its `ProductCatalog` (without it the agent quotes no prices and hands the conversation to the owner).

### Orchestrator and agent hierarchy

- [ ] Roadmap agents the seed does not create yet: AppSec (level 1), Architecture (1), DevOps (2), Knowledge. Waits on: the owner's decision.
- [ ] First real run in production: an objective, the orchestrator's plan, approval and the cycle up to the report. Waits on: production deploy.

### Knowledge (RAG)

Phases in [rag-roadmap.md](/docs/rag-roadmap.md); phases 0 and 1 merged in `dev` (#166).

- [ ] Reference questions: 20 to 30 per department, at least 3 traps each. Waits on: the owner and area leads.
- [ ] Load them in production and run the baseline: `python manage.py load_eval_cases <csv>` and `python manage.py evaluate_knowledge --full`. Waits on: the questions and production deploy.
- [ ] Classify the entries the sync does not label (`?unclassified=true`, alert `knowledge-unclassified`). Waits on: the owner.
- [ ] Phases 2 to 6 (live data tools, router, verified answers, hybrid search with Voyage `voyage-4`, operation). Waits on: Claude, after the baseline.
