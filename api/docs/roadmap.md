# Roadmap

The phased plan of the business operating system (governance, virtual office, AI agents, and the 16 modules) is in [business-os-roadmap.md](business-os-roadmap.md).

- [ ] Implement the [roles, permissions, invitations and approvals](roles-and-permissions.md).

## Contents

<!-- toc -->
- [Product data synchronization](#product-data-synchronization)
  - [Done](#done)
  - [Next](#next)
  - [Constraints](#constraints)
- [Open work](#open-work)
  - [Promotion to production](#promotion-to-production)
  - [Waiting on the owner's review](#waiting-on-the-owners-review)
  - [Environments and sample data](#environments-and-sample-data)
  - [Offline sync](#offline-sync)
  - [Notifications](#notifications)
  - [WhatsApp sales agent (Bird)](#whatsapp-sales-agent-bird)
  - [Email sales agent](#email-sales-agent)
  - [Orchestrator and agent hierarchy](#orchestrator-and-agent-hierarchy)
  - [Knowledge (RAG)](#knowledge-rag)
- [Organization and owner](#organization-and-owner)
  - [GitHub organization](#github-organization)
  - [Standards across repositories](#standards-across-repositories)
  - [Hosts and runners](#hosts-and-runners)
- [Engineering standards adoption (audit 2026-12-07)](#engineering-standards-adoption-audit-2026-12-07)
  - [2. Enforcement layers](#2-enforcement-layers)
  - [3. Path standard](#3-path-standard)
  - [4. Pull request flow into dev](#4-pull-request-flow-into-dev)
  - [5. Promotion and release](#5-promotion-and-release)
  - [6. Delivery](#6-delivery)
  - [7. Container dependencies](#7-container-dependencies)
  - [8. AI agents](#8-ai-agents)
  - [10. Environment and API reference](#10-environment-and-api-reference)
  - [Documentation standard](#documentation-standard)
  - [Security testing](#security-testing)
  - [React design system](#react-design-system)
<!-- tocstop -->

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

What is still open in `luminaw-os-back`, as of 2026-12-09. Each item says what is missing and who it waits on. Front work lives in the same path of `luminaw-os-front` (`api/docs/roadmap.md`). Remove an item when it closes; the history stays in git and the pull requests.

### Promotion to production

- [ ] Production was deployed on 2026-12-09 (migrations run on container start, `entrypoint.sh`). Still to run once in the production web container: `python manage.py seed_office_agents --align-autonomy` (orchestrator, reporting lines and roadmap autonomy levels). Waits on: the owner (SSH to the VPS).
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

- [ ] Web Push in production: run `python manage.py generate_vapid_keys`, put the pair, `WEBPUSH_VAPID_SUBJECT` and `WEBPUSH_ENABLED=true` in `deploy/.env.prod` and restart (`deploy/docs/operations.md`, "Web Push"). Until then notifications are in-app only. Waits on: the owner.
- [ ] Front: the bell, the device switch and the service worker push handler on `/api/v1/notifications/` (luminaw-os-front `api/docs/roadmap.md`). Waits on: Claude.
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

## Organization and owner

Work that belongs to no single repository: organization settings and secrets,
hosts and runners, and the owner's own tasks. Product work lives in each
product repository's `api/docs/roadmap.md` (documentation standard, The docs
folder). Items marked "not verified since" come from the session notes of that
date; agents cannot read secrets or the hosts, so the owner confirms them.

### GitHub organization

- [ ] Delete the old organization secrets `PROMOTE_TOKEN`,
  `DEV_STANDARDS_DEPLOY_KEY` and `BRANCH_PROTECTION_TOKEN`; no caller uses
  them since engineering-standards v1.0.1. Waits on: the owner. Not verified
  since 2026-12-07.
- [ ] Delete the private keys of the old runner listener GitHub Apps, unused
  since the build runners moved to the runner standard. Waits on: the owner.
- [ ] Delete the owner's removed SSH key on `github.com/settings/keys` and sign
  GitHub out of tools that are no longer used (GitKraken, VS Code, Claude
  Desktop). Waits on: the owner. Not verified since 2026-12-06.
- [ ] Decide whether to rewrite the git history of the public `*-docs`
  repositories, which still hold internal documentation in old commits.
  Waits on: the owner.
- [ ] Make the repositories private (all public since 2026-12-04; this one
  holds internal documentation). Before each switch its `ubuntu-latest` jobs move to
  the build runners; engineering-standards goes last (its own roadmap).
  Waits on: the owner.

### Standards across repositories

- [ ] Run the standards adoption audit (as of 2026-12-07) on the repositories
  it skipped: `.github`, `agents`,
  `engineering-standards`, `w-ui`, and the personal `wavival/wavival.dev`,
  `wavival/nullbreach` and `wavival/wavival-coding-config`. Each finding goes to that repository's roadmap
  (`mikairo-ui` already records its own). Waits on: Claude.
- [ ] Require `ci / gate` in branch protection of every repository that adopts
  `test-image-target`, through repo-sync. Waits on: each adoption.
- [ ] Container dependencies standard, phase 2 (uv, hardened image, Trivy,
  `.devcontainer`) in the backends, fronts and sites: review the state repo
  by repo and record what is missing in each roadmap. Waits on: Claude.
- [ ] Personal repositories `wavival/wavival.dev` and `wavival/nullbreach`:
  CodeQL through `shared-codeql`, the Renovate App on the personal account,
  and `@lumina-w/w-ui` from the public npm registry. Waits on: the owner for
  the App; Claude for the rest.

### Hosts and runners

- [ ] The build host has 2 vCPU and 7 GB; the runner standard recommends 8 vCPU
  and 32 GB. Parallel jobs queue or get cancelled. Waits on: the owner.
- [ ] Production VPS: decide whether Lúmina OS keeps a staging stack. `cd.yml`
  still deploys every push to `stg` into `/opt/luminaw-os/staging` (last green
  deploy 2026-12-09), so deleting that checkout and the
  `luminaw-os-staging_postgres_data` volume also needs the `stg` deploy job
  removed. Separately, delete OKroot's plaintext deploy-time dumps in
  `/opt/backups/okroot` (encrypted backups go to R2). Waits on: the owner. Not
  verified since 2026-12-05.
- [ ] Find what removed the read-only deploy key `luminaw-os-vps-read` from
  this repository between 22:56 and 23:00 UTC on 2026-12-09 (the production
  deploy failed at `git fetch` with `Permission denied (publickey)`); the owner
  re-added it. Both VPS checkouts fetch through it (`~deploy/.ssh/config` host
  `github-luminaw-os`, key `~deploy/.ssh/luminaw_os_deploy`), so a cleanup of
  deploy keys breaks every deploy. Waits on: the owner.
- [ ] The `luminaw-os-front` production deploy job stays queued on
  `lumina-os-vps`: its `cd.yml` reached `main` for the first time on
  2026-12-09 and run 48430934944 waits for a runner even after the owner added
  the workflow to the `lumina-os-deploy` runner group. Check that the group's
  repository access includes `luminaw-os-front` and that the allowed workflow
  is `lumina-w/luminaw-os-front/.github/workflows/cd.yml@refs/heads/main`, then
  re-run it. Until then production serves the previous front image. Waits on:
  the owner.
- [ ] Cloudflare: SSL mode, WAF and rate limits of every zone were never
  checked (no API access for agents). Waits on: the owner.
- [ ] n8n on the build host: run a real Slack slash command end to end through
  the Cloudflare Tunnel and Access setup. Waits on: the owner.

## Engineering standards adoption (audit 2026-12-07)

Read-only audit of this repository against engineering-standards v1.14.1, taken on 2026-12-08 (UTC). Each item is a gap to close, normally through the repository's `Adopt engineering-standards` issue. Branch protection details (reviews, admins, push allowlist) could not be read and are not listed.

### 2. Enforcement layers

- [ ] Layer 1 has two sources: `.devcontainer/install-standards.sh` `STANDARDS_REF=v1.14.0` (OK, #224 moves it to v1.14.1) but `package.json` still pins `"@lumina-w/dev-standards": "github:lumina-w/engineering-standards#v0.31.0"`; Renovate PRs #208 (v0.36.0) and #209 (v1) are open and not merging. Fix: bump or drop the `package.json` dependency so only the devcontainer installs hooks. Hook behaviour not run locally.
- [ ] **Local git hooks of the owner's clone are dead links**: `.git/hooks/commit-msg`, `pre-commit`, `pre-merge-commit` and `pre-push` point to `~/Projects/luminaw/dev-standards/hooks/`, a folder that no longer exists, so none of them runs (found 2026-12-09). Reinstall them from the current engineering-standards hooks through the devcontainer installer, not by hand on the host. Depends on: Claude, on the owner's machine.

### 3. Path standard

- [ ] No `shared-no-parent-paths.yml` caller (`paths` job). Agent PR #219 `refactor(core): adopt the path standard` open. Fix: merge #219 and make `paths` required.
- [ ] ruff `TID252` / `ban-relative-imports = "all"` not configured (`pyproject.toml` has no `[tool.ruff]`). Today 0 relative Python imports (`git grep '^\s*from \.'`). Fix: add the ruff setting.

### 4. Pull request flow into dev

- [ ] `validate-pr-base.yml` missing `auto_merge_enabled`.
- [ ] `ci / gate` comes from local `product-ci.yml` (Django checks and tests inside the `dev` image, then runtime build) instead of `shared-ci-django.yml` with `test-image-target: dev`. Works (runs green) but is a local copy of a released shared workflow. Fix: call `shared-ci-django.yml`.
- [ ] gitleaks only on `pull_request`.
- [ ] No `update-behind-prs.yml` (0.36.0 Adoption). Fix: add the caller from `docs/shared-workflows.md`.
- [ ] No Claude Code Review caller (`lumina-w/agents` `shared-claude-code-review.yml`). Fix: add the caller.

### 5. Promotion and release

- [ ] No `release.yml` with `shared-release-flow.yml` + `shared-release-image-tags.yml`; no tags or releases. Fix: add the caller of 1.12.0/1.13.0.

### 6. Delivery

- [ ] `cd.yml` is a local build/Trivy/push job (`actions/checkout@v4`, `docker/build-push-action@v6`, `docker/login-action@v3`) instead of `shared-cd-docker-publish.yml`. Trivy step is equivalent (CRITICAL,HIGH, ignore-unfixed, exit 1). Fix: call the shared workflow.

### 7. Container dependencies

- [ ] Two lockfiles: `uv.lock` and `pnpm-lock.yaml` (the latter for the Tailwind `assets` stage); the standard says one lockfile. Fix: record the exception or move CSS to the library.

### 8. AI agents

- [ ] Adoption issue #211: 8 sections pending. The dev agent run `47931283503` finished without a PR (comment on #211); agent PR #217 `complete the engineering-standards v1.12.0 baseline` open. Fix: land #217 and the remaining sections.

### 10. Environment and API reference

- [ ] Local hostnames do not follow `{role}.{product}.localhost`: `compose.yml` alias `luminaw-os-back.localhost`, `.env.example` `DJANGO_ALLOWED_HOSTS=...luminaw-os-back.localhost`, `DJANGO_CSRF_TRUSTED_ORIGINS=http://luminaw-os-front.localhost:5173` (expected `api.os.localhost`, `app.os.localhost`). Port 8001 OK. Agent PR #204 open. Fix: merge #204.
- [ ] No committed `openapi.yaml` at the root (only `contract/*/v1/openapi.yaml` for integrations) and `SPECTACULAR_SETTINGS["VERSION"] = "1.0.0"` is hard-coded (standard: from the release tag); `SERVE_AUTHENTICATION` not set. Fix: commit the generated contract and derive the version.

### Documentation standard

- [ ] Table of contents missing in 87 Markdown files, including `README.md`, `AGENTS.md`, `CLAUDE.md`, `api/docs/architecture.md`, `deploy/docs/operations.md` (74 of them under `api/docs/products/`, `api/docs/ipi-program/`, `api/docs/lumina-w/`). Fix: `docs_toc.py --fix`.
- [ ] `README.md` sections (`Local setup`, `Deployment`, `Application structure`, `Verification`, `Documentation`) do not follow the template: no Contents, badges, Overview, Environments, Stack, Configuration, API, Contributing, Security, License. Fix: restructure from `templates/docs/README.md`.
- [ ] `AGENTS.md` is 19 lines with only "agent standard" and "This repository" sections (no Commands, Architecture map, Conventions, Testing, Constraints, Related repositories); the commands live in `CLAUDE.md`. Fix: move commands and map into `AGENTS.md`.
- [ ] `CLAUDE.md` holds Commands, Architecture and Conventions, does not import `@.agents/agent-standard.md`, and names the copy as `v1.9.0` (line 9). Fix: reduce to Critical/Claude Code per template.
- [ ] No `shared-docs-check.yml` caller. `docs_check.py --offline` reports 27 errors (5 from `.agents/`, 22 undocumented `npm`/`pnpm` scripts in `api/docs/lumina-w/*` and `api/docs/products/*`).

### Security testing

- [ ] No DAST. Lúmina OS has no staging, so the standard asks for the passive baseline against production, unauthenticated until a test account exists. Fix: add `shared-dast-zap.yml` `mode: baseline`.

### React design system

- [ ] Server-rendered templates (`os_ui`) use their own Tailwind build (`package.json` `css:build`, `tailwind.config.js`), not `@lumina-w/w-ui`; the standard covers "backend templates and emails". Fix: source tokens/styles from w-ui.
