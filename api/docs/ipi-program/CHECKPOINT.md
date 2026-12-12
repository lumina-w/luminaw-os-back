# Checkpoint: Lumina OS commercial integration

Read this first when resuming. Last updated: 09-12-2026, Phase 6 accepted locally (see "Phase 6" below).

## State

- Phase 1 (audit and design) is done. Deliverables are in this folder (`README.md` is the index). This folder is not a git repo.
- Phase 2 (formalization) is done. The standard and the contract are official in `lumina-w/dev-standards`:
  - tag `v0.7.0`: standard 1.0.0 (PR #12);
  - tag `v0.7.1`: shared git flow text renamed `kairo-*` to `mikairo-*` (PR #13; #10 closed as stale);
  - tag `v0.7.2`: standard and contract 1.0.1, IPI-DATA-04a "gap-free event cursor" (PR #14).
- Owner decisions of 01-12-2026: every recommendation in `10-pending-decisions.md` approved; all three products are in production; **the pilot is Mikairo**, covering `accounts`, `events` and `activity` only.
- Implementation of the Mikairo pilot is authorized and in progress.
- Owner (02-12-2026): Lúmina OS runs on the VPS, not Railway, and is the repo that versions the shared edge on ports 80/443; TerraCore, Mikairo and OKroot sit behind it (like OKroot). See "Session of 02-12-2026".

## Phase 6 (09-12-2026, accepted locally; production runs pending)

- Authorized by the owner on 09-12-2026, local first. Report: `24-phase-6-validation-report.md`.
- 6.2 erasure, 6.3 key rotation, 6.4 DAST (unauthenticated and authenticated through a signing proxy) and 6.5 staleness alert passed on the local stacks. No open high finding.
- Findings: R-1 refused `kid` not logged (fixed: mikairo-back #138, terracore-back #427); R-2 re-enable the source after a rotation (runbook step); D-1 and D-2 headers to set on the production edge.
- Pending in production: 6.1 (7 days of sync) and the production runs of 6.2, 6.3 and 6.5, all after Phase 3.
- Same day: Mikairo declares plans, subscriptions and payments (mikairo-back #135, merged); TerraCore 7.1 and 7.2 in terracore-back #427; OKRoot 7.5 started without billing.
- Next: Phase 7.3 (OS billing ingestion and TRM), then 8.

## Phase 5 (02-12-2026, done in code; stopped before Phase 6)

- luminaw-os #16 merged into dev (`11396d0`, squashed by the repo auto-merge): events wait for the reconciliation after `cursor_expired` (IPI-SYNC-06), lease per source, resumable full reconciliation, run counters, per-source frequencies, `integrations/selectors.py` (health, data age, unknown is None), `account_data` audit (IPI-LOS-09), database defaults for image rollback, `api/docs/integrations.md`. 110 tests.
- Validation on a local replica of the production topology (IPI-LOS-10 forbids staging): 11 scenarios pass (doc 20). Scripts: scratchpad `p5r/` (`up.sh`, `seed.py`, `mutate.py`, `tamper.py`, `report.py`).
- Docs `20-phase-5-implementation-and-validation.md`, `21-phase-5-compliance-report.md`.
- Production is the only place the integration runs. Order (doc 20): VPS cutover, Mikairo behind the edge, Lúmina OS production stack, promote mikairo-back and luminaw-os to main, production signing key, privacy notice (IPI-GOV-02), Mikairo flag on, source enabled, 7 days of zero unexplained drift.
- Staging promotion of mikairo-back (#41, `9f4ab83`) built the image but skipped the deploy (`VPS_DEPLOY_ENABLED` not true).
- Legal: draft privacy amendment for review in `22-mikairo-privacy-notice-proposal.md` (questions: notice vs fresh authorization, notice period, policy version bump). Not published.
- VPS read 02-12-2026 (read-only): no shared edge yet (`/opt/shared-edge` has no compose), `terracore-nginx` still owns 80/443 and serves Mikairo through `mikairo-edge`, `okroot-edge` still 172.16.1.0/24, no Lúmina OS containers. terracore-back #308 merged to dev only; terracore-back, okroot-back, mikairo-back and luminaw-os all have unpromoted commits on dev. Cutover still needs the owner's window (step 4 of the shared-edge proposal) and the turn agreement with the other VPS sessions.
- Local demo: replica stack `p5r-*` running; Lúmina OS at http://127.0.0.1:8090 (user `admin`, password in scratchpad `p5r/admin-password.txt`, MFA enrolment on first sign-in), sync loop every 5 minutes against the local Mikairo replica.
- 02-12-2026 later: Lúmina OS production runs today on Railway (project `luminaw-os`, service plus Postgres, auto-deploys from `main`, last deploy 15-11-2026) behind Cloudflare at `os.luminaw.co`. No plan exists yet to move its data to the VPS. Merging luminaw-os `main` redeploys Railway with the VPS-era code. Do not repoint `os.luminaw.co` before the data moves.
- Promotion PRs opened: mikairo-back #42 (`stg -> main`), luminaw-os #17 (`dev -> stg`). The luminaw-os promote workflow exists only on `dev`, so the PR was opened by hand. The owner merges them.
- DNS: no Cloudflare credential on this machine; `os-stg.luminaw.co` does not exist yet.
- 03-12-2026: docs PR luminaw-os #18 (`api/docs/ipi-program/`), PostgreSQL 18 PR #19. Railway rehearsal dump restored and migrated OK (doc 23). VPS: networks `luminaw-os-edge` 172.30.40.0/24 and `luminaw-os-mikairo` 172.30.50.0/24 created, `/opt/luminaw-os` owned by deploy, logged in the coordination doc. Blocked on owner approval: creating the repo deploy key (VPS checkout) and the CI SSH key plus GitHub variables and secrets (the auto-mode classifier refuses credential creation without it).
- 03-12-2026 (approved by owner): read-only deploy key on luminaw-os (VPS alias `github-luminaw-os`), checkouts `/opt/luminaw-os/production` (main) and `/opt/luminaw-os/staging` (stg), `deploy/.env.prod` and `.env.stg` (600, generated secrets, backups and SMTP empty), CI key `luminaw-os-ci` in deploy's authorized_keys, repo secrets `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`, variables `VPS_HOST`, `VPS_USER`, `LUMINAW_OS_REPO_PATH_*`. #17, #18, #19 and mikairo-back #42 merged; #20 promotes #18 and #19 to stg. Pending: GHCR login on the VPS (owner token, read:packages), `DEPLOY_ENABLED_STG`, cutover window.
- 03-12-2026 window: owner pointed `os.luminaw.co` (DNS only) to the VPS and removed the Railway project before the final dump; its data (1 user, 1 product, 1 link) is lost (the rehearsal dump had been shredded). No staging for Lúmina OS (owner): `DEPLOY_ENABLED_STG` stays off, edge drops `os-stg` (#21). okroot-edge recreated on 172.30.20.0/24 by the owner's run of the session script; OKroot 200 before and after. Production stack up on the VPS from the `stg` image (`sha256:0356c2a1...`), empty database, portfolio loaded; not reachable until the edge takes 80/443 after terracore-back reaches main (#311 dev -> stg pending CI).
- Phase 6 not started: needs explicit authorization.

## Phase 4 (02-12-2026, done; stopped before Phase 5)

- mikairo-back #39 merged into dev (0746722): catalog (ADR 0016, other session) plus Phase 4: index `accounts/0003` (owner approved for stg and prod), strict parameters (D-4), D-2 `INTERNAL_GATEWAY`, D-3, `internal_api_report`. CI green.
- Staging: promoted (mikairo-back #41, `9f4ab83`); CD built and pushed the image but skipped the deploy (`VPS_DEPLOY_ENABLED` not true in the `staging` environment). Smoke checks pending a staging host.
- mikairo-docs #36 merged into dev: internal API reference and SR-29.
- Docs `18-phase-4-plan-and-deployment.md` (evidence, deploy, rollback, staging plan), `19-phase-4-compliance-report.md`.
- Open: staging deploy needs owner authorization (flag off, 404 check, regression); production needs Phase 3 owner actions; privacy notice (IPI-GOV-02); D-2 check on the real VPS network. Uncommitted `APP_NAME=Mi Kairo` in mikairo-back `.env.example` belongs to someone else.

## Execution order

| Step | Repo | Work | Status |
|---|---|---|---|
| 1 | dev-standards | Standard, contract, ADRs, checklist | **done** (v0.7.0, v0.7.1, v0.7.2) |
| 2 | mikairo-docs | ADR 0015, MVP item 16, `docs/api/internal-commercial.md`, ERD, modules, jobs, SR-27..30, threat model, privacy, glossary | **done**: PR #32 merged 02-12-2026 |
| 3 | mikairo-back | `commercial` app: outbox, tombstone, `ActivityDaily`, beat tasks, synthetic backfill migration | **done**: PR #33 merged into dev (1b3bee8) |
| 4 | mikairo-back | Internal API `/internal/commercial/v1` | **done**: PR #35 merged into dev (7d10704) |
| 5 | luminaw-os | Phase 0.3 hardening (must come before step 6) | **done**: PRs #4 to #8 merged into dev (34c0e5d); not yet promoted to stg/main |
| 6 | luminaw-os | Phase 4: `integrations` app, signer, sync commands, Railway cron, reconciliation | **Merged** (lumina-w/luminaw-os PR #9, squash 25281f9 on dev, 02-12-2026). Railway cron and stg acceptance need the owner |
| 7 | Cloudflare | Access application for `/internal/*` | **dropped** 02-12-2026: replaced by a private Docker network per product (LW-STD-IPI 1.1.0, ADR-013) |
| 8 | TerraCore, then OKRoot | Phases 2 and 3 with billing capabilities | **on hold by the owner** (02-12-2026) until the Phase 2 brief gaps are closed. Proposal kept: design in TerraCore docs, one terracore-back PR (outbox, `Payment.tenant` PROTECT, currency, Wompi events, MRR fix, internal API on `luminaw-os-terracore`:8081), then luminaw-os billing ingestion; Enterprise price per tenant (owner answer pending) |
| 9 | mikairo-docs | Follow-up PR fixing docs drift (see below) | **Merged** (lumina-w/mikairo-docs PR #34, squash f62cded on dev, 02-12-2026): commits fc80e65 (modules, API profile, ERD, SR-29, threat model) and 99759e6 (ADR 0015 names the User signals, owner OK 02-12-2026) |

## Session of 02-12-2026 (what was done and where to resume)

Merged today:
- luminaw-os #11 (role-hidden controls, `.gitleaksignore`, contract 1.0.2 vendored; squash 88f043e, merged without CI during the GitHub Actions incident; 75 tests green locally afterwards). #10 was closed in its favour.
- dev-standards #15 (IPI and contract 1.0.2, `method_not_allowed`) and #16 (release 0.7.3); tag `v0.7.3` on 229bf1b.
- mikairo-back #36 (405 answers `method_not_allowed`; merge commit 16be7b0).
- luminaw-os `dev` branch protection set (pr-title, validate-base, commitlint, gitleaks, `ci / gate`; strict; admins enforced) and `allow_auto_merge=true`.

Owner rule changes today:
- Merge commits, never squash. Global `~/.claude/CLAUDE.md` updated; memory `feedback_merge_not_squash`. Open PRs for the automation: lumina-w/agents#43 (automerge-dev.yml and docs-sync use `--merge`; after merge tag `v4.16.0` and move `v4`) and lumina-w/dev-standards#17 (`rules/flow.json` dev -> merge, git flow text; then release `0.8.0`). The hook blocks Claude from merging into `main`: the owner merges both.
- Lúmina OS deploys to the shared Hostinger VPS (77.37.49.224, user `deploy`), not Railway.

Lúmina OS on the VPS: luminaw-os branch `chore/deploy-on-vps`, commits 4dc55d8 and 32808e4, LOCAL ONLY (not pushed, no PR yet; owner rule: PRs at the end).
- `deploy/app/compose.yml`: projects `luminaw-os-production` / `luminaw-os-staging` (db PostgreSQL 16, web, `sync` running `sync_integrations due` every 5 min), no host ports, `web` on external network `luminaw-os-edge` as `luminaw-os-{production,staging}-web`.
- `deploy/edge`: the shared edge aligned with the VPS plan v3 (`/home/deploy/vps-coordination/shared-edge-proposal.md`): project/container `shared-edge`, nginx 1.31 pinned by digest, installed by root into `/opt/shared-edge` by `sudo deploy/scripts/deploy-edge.sh` (checks networks and certs, `nginx -t`, backup, install, reload; `--check`, `--skip-missing-tls`, `--create-networks`). Sites: terracore (prod only), okroot (prod+stg), mikairo (`app.mikairo.co`), luminaw-os (`os.luminaw.co`, `os-stg.luminaw.co`). Networks: terracore-edge 172.30.10.0/24, okroot-edge 172.30.20.0/24, mikairo-edge 172.30.30.0/24, luminaw-os-edge 172.30.40.0/24 (new). CF real IP only for terracore and luminaw-os hostnames.
- Scripts: `deploy-app.sh` (deploy by digest, rollback to previous), `backup-db.sh` (daily 14 d, weekly 8 w in `/opt/backups/luminaw-os`), `install-cron.sh`. `.github/workflows/cd.yml`: build, Trivy, GHCR, SSH deploy gated by `DEPLOY_ENABLED_{STG,PROD}`; vars `LUMINAW_OS_REPO_PATH_{STG,PROD}`, `VPS_HOST`, `VPS_USER`; secrets `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`.
- Docs updated (README, CLAUDE.md, operations.md, architecture.md, roadmap.md, settings comment, scheduler docstring): no Railway left.
- Verified locally: nginx -t (full and port-80-only), compose config, end to end (login and static 200 through the edge, absent product 502, unknown host rejected on 443 and 444 on 80, ACME served for any host, spoofed CF-Connecting-IP ignored, login 429 after 5), backup and restore, 75 tests.

VPS state read today (read-only SSH, nothing changed): `terracore-nginx` owns 80/443; `terracore-stg-nginx` on 2053; an `okroot-edge` nginx container publishes 2083/2087; mikairo production runs; networks terracore-edge 172.30.10.0/24 (0 members), okroot-edge 172.16.1.0/24 (3 members, must be recreated on 172.30.20.0/24), mikairo-edge 172.30.30.0/24; `/opt/shared-edge` holds only an old nginx.conf and `acme/` (no compose, no container). terracore-back PR #308 (behind-edge, open, merge by hand in the cutover window only) matches this edge.

Resume here:
1. Done: lumina-w/luminaw-os#12 merged into dev (c05718d, 02-12-2026, all checks green). The repo auto-merge still squashed it (`automerge-dev` from agents `@v4` uses squash until lumina-w/agents#43 lands); branch deleted.
2. Done: notice appended to `/home/deploy/vps-coordination/shared-edge-proposal.md` (section "Aviso de la sesión Lúmina OS"; backup at `/tmp/shared-edge-proposal.md.bak-20261202` on the VPS), with the owner's OK.
3. Cutover (owner window, plan v3 step 4) after #308 is on `main`-ready; then okroot and mikairo behind the edge; then Lúmina OS staging and production (DNS `os.luminaw.co`, `os-stg.luminaw.co` proxied in Cloudflare, certificates in two steps, GHCR login, env files, `DEPLOY_ENABLED_*`).
4. Decided 02-12-2026 (owner): no Cloudflare Access. LW-STD-IPI 1.1.0 / ADR-013: a private Docker network per product (`luminaw-os-mikairo` 172.30.50.0/24, `-terracore` .60, `-okroot` .70), the shared edge answers 404 to `/internal/` publicly, and the internal API is production only (no staging integration). Audit retention: 365 days (`purge_audit_events`, daily cron). PRs: lumina-w/dev-standards#18 (base main, owner merges, then `git tag v0.8.0` on the merge commit and push), lumina-w/luminaw-os#13, lumina-w/mikairo-back#37 (Mikairo private server on port 8081, `INTERNAL_COMMERCIAL_EDGE=private-network`), lumina-w/mikairo-docs#35 (ADR 0015 amendment, SR-27, SR-29). Lúmina OS base URL for Mikairo: `http://mikairo-production-nginx:8081/internal/commercial/v1`.
4a. Phase closed 02-12-2026: dev-standards#18 merged (5160fa4) and tagged `v0.8.0` (pushed by Claude with owner OK); luminaw-os#13 merged (2216af5); mikairo-back#37 merged (a232046); mikairo-docs#35 green on commitlint and title, waiting on queued runners, auto-merges to dev. terracore-back `dev` already holds the shared-edge nginx change (476986a, #308).
4c. Phase 2 brief completed 02-12-2026. Owner approved DR-14, DR-21 to DR-27 and DR-30 ("procede tal cual"). Audit folder: `11` validation report, `12` decision register (all approved), `13` pilot selection report, `14` roadmap Phases 3 to 9 (`08` superseded). dev-standards branch `docs/ipi-phase-2-formalization` (from main 5160fa4), commit 303d453, PR lumina-w/dev-standards#19 merged 73d7468, tagged v0.9.0: standard 1.2.0 (sections 14 to 20, IPI-OBS/ERR/EVT/TEST/DEP/GOV, IPI-LOS-11 reworded, LOS-12), `commercial-model.md`, `data-governance.md`, `threat-model.md`, ADR-014, ADR-015, ADR-011 and ADR-013 amendments, checklist with section column, package 0.9.0. Contract unchanged 1.0.2 (structurally validated, checksum OK). Phase 3 brief received 02-12-2026: `15-phase-3-prerequisites-and-plan.md` written, STOPPED for plan approval and decisions P3-D1 to P3-D4 (staging vs ADR-013, keep flagged endpoints, backup encryption tool and target, SMTP for alerts).
4b. agents#43 and dev-standards#17 merged by the owner 02-12-2026. Pending owner action: `v4.16.0` tag on agents 82d1651 and move `v4` (force push of a tag, blocked for the agent).
5. Still pending from earlier: shared git flow resync (also fixes the squash wording in `.claude/shared-git-flow.md` of each repo), audit-row retention, owner items below.

## Next (resume here)

**Phase 3 closed in code on 2026-12-02; waiting for owner authorization for Phase 4.**
- mikairo-back #38 merged to dev (`ac75e7a`).
- luminaw-os #14 merged to dev (`a89eff5`). luminaw-os #15 (D-1 fix: `base_url` CharField) is green, with auto-merge to dev.
- Replica validation: 6 of 6 checks pass (`16-phase-3-replica-validation.md`).
- Compliance report: `17-phase-3-compliance-report.md`. Its last section lists the owner actions before production.
- Open low defects: D-2 (deny the bridge gateway in Mikairo's 8081 server) and D-3 (`STANDARD_VERSION` 1.0.2 in mikairo `views.py`). Both can go in Phase 4.1.
- Do not start Phase 4 or deploy without explicit authorization.

Older notes (before Phase 3):

Step 6 state: luminaw-os branch `feature/integrations-app` (from dev 34c0e5d) holds the `integrations` app: models, Ed25519 signer, httpx client, jobs (meta, events, incremental, full, activity, metrics), scheduler with circuit breaker, admin-only `/integrations/`, `sync_integrations due` for the Railway cron, contract vendored with checksum. 74 tests green; Docker image builds; end-to-end run against the real local Mikairo API (scratchpad `e2e.sh` via `withpg.sh`) succeeded. A review pass found and fixed erasure, activity refresh, circuit breaker and page-cap defects. Not in scope: billing models, FX, revenue metrics (step 8). Owner rule (02-12-2026): one final PR per repo, so commit only, push and open the PR at the end. Rollout needs the owner: Railway cron service (`python manage.py sync_integrations due`, `*/5 * * * *`), signing key per environment, Mikairo `INTERNAL_COMMERCIAL_PUBLIC_KEYS`, Cloudflare Access (step 7). Runbook in luminaw-os `deploy/docs/operations.md`.

Previous notes on step 5:

Step 6: luminaw-os Phase 4 (`integrations` app, signer, sync commands, Railway cron, reconciliation). Repo `lumina-w/luminaw-os`, local clone `~/Projects/luminaw/company/luminaw-os/luminaw-os-back` (moved from ~/Documents/ChatGPT on 02-12-2026). It now follows dev -> stg -> main with auto-merge to `dev` and has a `CLAUDE.md`.

Step 5 landed on dev as five PRs: #4 `CLAUDE.md`; #5 fail-closed settings (`DJANGO_DEBUG` defaults to false, secret key and `DATABASE_URL` required, `sslmode` kept, password validators, CSP middleware, LOGGING, non-root container, `check --deploy` in CI); #6 TOTP MFA for every account (django-otp) plus django-axes lockout by username and safe `next`; #7 roles `os-viewer` / `os-analyst` / `os-admin` (groups, superuser is admin, no group means 403) plus `AuditEvent`; #8 Mikairo in the seed (no public link: its domain is not final).

Before the owner promotes step 5 to `main`: production users without a group lose access (assign groups in admin), every user enrols MFA at the next sign-in (enrol right after deploy), and the Railway variables `DJANGO_DEBUG=false`, `DJANGO_SECRET_KEY`, `DATABASE_URL` must be set (they are, per the README, but were not inspected). Local test venv: `/tmp/claude-1000/-home-wavival-Projects-luminaw/8e7bc0ad-a133-40ec-b7e9-801e6e6219dd/scratchpad/osvenv` (recreate if wiped) (Python 3.11 via uv with `UV_PYTHON_INSTALL_DIR=$TMPDIR/uvpy`); run tests with `DJANGO_DEBUG=true`.

## Known gaps and follow-ups

- **mikairo-docs drift to fix (step 9):**
  - ADR 0015 and `backend-modules.md` say events come from `core.registry` hooks, but the code uses `User` model signals.
  - `backend-modules.md` says `commercial` reads other apps only through their selectors, but `commercial/selectors/activity.py` queries their models.
  - `internal-commercial.md` says account `updated_at` is the latest change of a mapped field, but the code uses `User.updated_at`.
  - The ERD tombstone lacks `account_created_at`.
  - SR-29 says Nginx accepts only Cloudflare ranges. The implementation instead requires the Access header at Nginx and verifies the Access JWT in Django, because real_ip rewrites `$remote_addr`, so an IP allow-list does not work there.
  - The account list returns live accounts only; erased accounts appear only via detail and events.
  - Editing an accepted ADR needs the owner's OK (repo rule).
- **Contract 1.0.2 (`method_not_allowed`):** released: lumina-w/dev-standards#15 and #16 merged, tag `v0.7.3` on 229bf1b (02-12-2026). lumina-w/mikairo-back#36 merged into dev with a merge commit (16be7b0). Merge-commit policy: lumina-w/dev-standards#17 (then release 0.8.0) and lumina-w/agents#43 (then tag v4.16.0, move v4) open; the owner merges them (hook blocks merges into main).
- **luminaw-os follow-up:** PR #11 merged into dev (88f043e, 02-12-2026; replaced #10): write controls hidden by role, `.gitleaksignore`, contract 1.0.2 vendored. It merged without CI (GitHub "Webhooks and Actions" incident; luminaw-os `dev` has no required checks); 75 tests green locally on the merged dev. Branch protection on luminaw-os `dev` set 02-12-2026 (pr-title, validate-base, commitlint, gitleaks, `ci / gate`; strict; admins enforced; auto-merge allowed). Still open: retention policy for audit rows (owner decision).
- **Shared git flow resync:** the delegated agent was stopped on 02-12-2026 and had pushed nothing (no `docs/resync-shared-git-flow-v0-7-1` branch in any repo). Redo it as its own task: 16 repos, one PR each.
- **Local test helper:** `/tmp/claude-1000/-home-wavival-Projects-luminaw/8e7bc0ad-a133-40ec-b7e9-801e6e6219dd/scratchpad/withpg.sh` (TCP only, no Unix socket: the sandbox blocks it) starts a throwaway PostgreSQL 18 on 127.0.0.1:55432 with data in `$TMPDIR/mikairo-pg`, runs the command in mikairo-back with `.venv` on PATH, then stops the server. If the scratchpad was wiped, recreate it. The venv was installed with `UV_CACHE_DIR=$TMPDIR/uvcache uv pip install --python .venv/bin/python -r backend/requirements/dev.txt`, plus PyJWT.

## Open items needing the owner

- Cloudflare plan and an Access application on the Mikairo hostnames (D3); Railway plan: cron, backups, encryption at rest (D15).
- Legal review under Law 1581 (D14). Mikairo's privacy policy must name the new purpose before `INTERNAL_COMMERCIAL_API_ENABLED` is turned on in production.
- The owner will rename `dev-standards` (it becomes the engineering standards repo). Afterwards, update the references in `standard.md`, the contract description and its checksum, and the copy in mikairo-back.

## Repo rules to remember

- Product repos: branch from `dev`, PR to `dev`, merge commit (never squash, owner decision 02-12-2026; lumina-w/agents#43 and lumina-w/dev-standards#17 switch the automation). PRs to `dev` auto-merge when CI is green. Only the owner merges `stg -> main`.
- dev-standards has no `dev`: PR to `main`, then tag. Never pass `--base main` in a command; the global hook blocks it.
- Branch type prefixes allowed by the hook: `feature|fix|chore|refactor|docs|test|security` (not `feat`).
- `gh` and `git fetch/push` only work outside the sandbox.
- Mikairo: design before code; dates `DD-MM-YYYY` in docs; never edit an accepted ADR without the owner.

### Cutover result (03-12-2026)

- terracore-back #311 and #312 merged; TerraCore CD recreated `terracore-nginx` without host ports.
- Shared edge on 80/443. `os.luminaw.co` certificate issued (expires 03-03-2027). Renewals of `app.terracoreapp.co` and `app.mikairo.co` moved to `/opt/shared-edge/acme`, dry-run ok, backups `*.conf.before-shared-edge`.
- Public check: `os.luminaw.co/login/`, `app.terracoreapp.co`, `app.mikairo.co`, `app.okroot.co`, `stg.okroot.co` all 200. TerraCore logs the client IP; TerraCore `/lw-console/` 403; unknown hosts closed on 80 and 443.
- Incident: `deploy-edge.sh` replaced the config directory and the container kept the deleted bind mount; recreated by hand. Fix in luminaw-os #22.
- Open: `app.okroot.co` renewal fails because Cloudflare sends the HTTP challenge to `okroot-edge` (400), not to the shared edge (OKroot session; certificate valid until 01-03-2027). The edge comment in `okroot.conf` saying OKroot is not proxied by Cloudflare is wrong. Mikairo is proxied by Cloudflare but the edge logs Cloudflare's IP. Lúmina OS gunicorn logs the edge IP.

### Product page from the producer API (04-12-2026)

- luminaw-os-back #43 and luminaw-os-front #27 merged into dev: `ProductCatalog` replica of `/internal/catalog/v1` (hourly, scope `catalog:read`, contract vendored in `contract/catalog/v1`), product page of a source-fed product renders every tab from the replica (overview, metrics with 30-day activity, plans, features, FAQs, clients, links, public copy). Fixed the snapshot activity fields (it read `dau`/`wau`/`mau`, which do not exist).
- To light it up in production: Mikairo `INTERNAL_CATALOG_API_ENABLED=true`, `INTERNAL_COMMERCIAL_API_ENABLED=true`, `PRODUCT_PROFILE_*`; OS admin: Mikairo source `catalog_base_url=http://mikairo-production-nginx:8081/internal/catalog/v1`; promote both repos dev -> stg -> main.

### Roadmap (04-12-2026)
- Pending work for the producer-fed product page and the proposed internal commercial API additions are in `14-implementation-roadmap.md`, section "Product page fed by the producer API".
