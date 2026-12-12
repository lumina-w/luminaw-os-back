# TerraCore - Operations

> Last updated: 2026-11-13
> Replaces `operations-2026-10-03.md`.
> Manual update of 2026-10-04: added "WhatsApp (Meta Cloud API)" (in `dev`, not yet in `stg` or `main`). The state of the VPS, deploys and backups below was not re-verified and is the one of 2026-10-03.
> Manual update of 2026-10-09: added "Pending on `stg` and production: dev work of 2026-10-06 to 2026-10-09" (migrations to apply, promotion state) and "Brevo SMTP (525 Unauthorized IP)". The state of the VPS, deploys and backups was not re-verified.
> Manual update of 2026-11-12: the promotion state of the October work was corrected in "Pending on `stg` and production", what the `dev` work of 2026-11-12 needs on the VPS was added there, and the stale note on duplicate charges in "Celery" was corrected. The state of the VPS, deploys and backups was not re-verified.
> Manual update of 2026-11-13: what the `dev` work of 2026-11-13 (back #283 and front #250) needs on `stg` and production was added to "Pending on `stg` and production". The state of the VPS, deploys and backups was not re-verified.
> Product audit of 2026-10-02 (read-only, `stg` branch: back `64c2956`, front `14f4a59`, page `90e810f`) contrasted with this document; where they disagreed the audit won and the change is noted below. Nothing in the audit was run against the real stg.
> Source: `terracore-back/docs/DEPLOYMENT.md` on `origin/dev`, the GitHub Actions results of 2026-09-29 to 2026-10-01, the round 5 and 6 notes, and the read-only reports of the VPS session of 2026-09-30 and 2026-10-01.
> Hand-written: the daily sync does not touch this type. Only the section "Verified on the VPS" was checked against the machine, and only for stg and the runner; production was not.

Operational summary for whoever deploys or maintains TerraCore. The full reference and the commands are in `terracore-back/docs/DEPLOYMENT.md`; this document holds the known state at 2026-10-01, what is broken or pending, and what to verify on the VPS.

## Declared state at 2026-09-30

- Production: the app answers at `https://app.terracoreapp.co` (domains and what the apex and `www` are: `context-2026-10-04.md`, Ambientes), Hostinger KVM VPS (IP `77.37.49.224`), Docker Compose (`db`, `web`, `nginx`, `scheduler`, `redis`, `celery`, `celery-beat`, `front`).
- According to the founder there are **no real users in production** and the plan is to start from scratch. That lowers the risk of several items below (stale Celery queue, tenants damaged by earlier behavior, expired-trial notices to old users), but it does not remove the need to test the whole deploy, rollback and restore path before the first customer.
- Decided by the founder on 2026-10-01: production starts with an empty database. The move does not copy the data. The old volumes `backend_postgres_data` and `backend_media_data` (the only copy of the one tenant and one user of 2026-09-30) are removed too, also decided on 2026-10-01: at the end of the window, after the checks pass and with a separate written confirmation; until then they are the rollback. The procedure is the variant "Starting empty" in `terracore-back/docs/DEPLOYMENT.md`.
- The VPS is shared with other projects of the organization. Any TerraCore deploy change must stay within its own containers, volumes, networks, ports, nginx sites, certificates and cron entries. Do not touch the global Docker daemon configuration, the firewall or another project's resources.

## How code reaches each environment

- **stg**: a push to `stg` triggers `cd-staging.yml`: the `pytest` gate and the `image` job, which builds the back image from `backend/Dockerfile.prod`, scans it with Trivy (fails on a fixable CRITICAL) and pushes it to GHCR (`ghcr.io/lumina-w/terracore-back`, tag `stg-<sha>`). The `deploy` job then runs, over SSH as `deploy`, `deploy-stg.sh <digest>` from the path in the GitHub Actions variable `TERRACORE_STG_REPO_PATH`: it pulls the image by digest, runs the migration, records the digest in `.env.stg` and recreates `web`, `scheduler`, `celery` and `celery-beat`. The front publishes its image (`stg-<sha>`) to GHCR and sends a `repository_dispatch` `front-image-updated` to the back; `deploy-on-dispatch.yml` consumes it on a self-hosted runner on the VPS itself.
- **main (production)**: a push to `main` triggers `cd-production.yml` with the same shape (`image` job with tag `main-<sha>`, then SSH and `deploy.sh <digest>` from `TERRACORE_REPO_PATH`); the front publishes `main-<sha>` and dispatches the same way. **Every `stg -> main` merge is a production deploy.** `deploy.sh` refuses to run while `terracore-web` still belongs to the old compose project `backend`, so until production is moved to the isolated stack (`terracore-prod`) a push to `main` builds and publishes the image and the deploy stops at that guard (that red job is expected).
- `deploy.sh` pulls the image by digest while the old stack is still serving, dumps the database before migrating, runs `manage.py migrate --no-input`, records the digest in `.env`, recreates the app and checks `/api/v1/health/` at the end. The rollback is the command it prints on failure, `bash deploy.sh <previous digest>`.
- The self-hosted runner `terracore-vps` (system user `gh-runner`, in the `docker` group, which is root-equivalent on the VPS) belongs only in the `deploy` job of `deploy-on-dispatch.yml`. Never put it in jobs that run on `pull_request`.
- Rollback: `rollback-main-2026-09-26.md`.

## Verified on the VPS (2026-09-30 and 2026-10-01)

Read-only checks run by the VPS session and reported back; they changed nothing. Stg and the runner only: production was checked only for the files named below.

- **Runner `terracore-vps`**: the service `actions.runner.lumina-w-terracore-back.terracore-vps` is active and runs as `gh-runner` (uid 1001, groups `gh-runner` and `docker`), working directory `/home/gh-runner/actions-runner`. It is not in the `deploy` group and has no sudo rules. It uses the system Docker daemon (`default` context, not rootless), so its only path to root is the `docker` group.
- **`docker` group**: `/var/run/docker.sock` is `root:docker`, `srw-rw----`. The group has exactly two members, `deploy` (uid 1000, also in `deploy` and `users`) and `gh-runner`; no account of another project is in it. Both users are therefore root-equivalent on the VPS.
- **GHCR**: `deploy` and `gh-runner` each have their own login and both can pull the private packages.
- **Stg stack**: checkout at `/opt/terracore/staging` (`TERRACORE_STG_REPO_PATH`), at `1a19fbf` (merge of back #246), clean tree. web, scheduler, celery and celery-beat run `ghcr.io/lumina-w/terracore-back@sha256:e24fec7dd9584505722f8ded74af68d2cefc8bc4d50396b1de209ab9a78f6485` and the front runs `ghcr.io/lumina-w/terracore-front@sha256:451049d77d874aff64638ee927c243a8c3ef53f513b378c233231a4f3597c422`; nginx is still built on the host. The stg nginx publishes `2053:443` on all interfaces (`0.0.0.0` and `[::]`). Through `127.0.0.1:2053` with `Host: stg.terracoreapp.co`, `/api/v1/health/` and `/` answer 200. Celery consumes `celery` and `default` on 1 node. It is reachable through Cloudflare (see "Stg from outside" below); whether 2053 also answers directly, outside Cloudflare, was not checked.
- **Env file and directory ACLs**: after the permission cleanup of 2026-09-30 (run by the founder by hand, verified read-only by the VPS session at 9:50 p.m. Colombia) everything matches `DEPLOYMENT.md` (section "Runner permissions"):
  - `.env` (production) and `.env.stg` are `deploy:deploy` with `group::r--`, `mask::rw-`, `other::---` and one named entry, `user:gh-runner:rw-`. `stat` shows `660` because the mask replaces the group bits.
  - `backend/` of both stacks (`deploy:deploy`, `775`, `other::r-x`) and `/home/deploy` (`750`) have no named entry for `gh-runner`.
  - Before the cleanup `.env.stg` had `group::rw-` plus `user:deploy:rw-`, both `backend/` directories had `user:gh-runner:rwx` and `/home/deploy` had `user:gh-runner:--x`.
  - Access tests, without reading contents: `gh-runner` reads and writes both `.env` files and reads both compose files; `docker compose config --quiet` of stg passes as `gh-runner`; `nobody` reads and writes none; `deploy` reads and writes both. `/home/deploy` holds only `certs-stg` (no symlinks, no checkout), so nothing of TerraCore passes through it.
  - Not yet exercised: a real front dispatch to production without those entries. The first one is the real test; if it fails on permissions, restore the entry with `setfacl -m u:gh-runner:rwx <backend directory>`.

### Production inventory (read-only, 2026-09-30)

- **Containers.** Eight, all `running`, in the compose project `backend`; no container of another project. `web`, `celery`, `celery-beat` and `scheduler` are local `backend-*` images started on 2026-09-19. `nginx` started on 2026-09-29. `front` runs `ghcr.io/lumina-w/terracore-front@sha256:444bd10e...19ee`.
- **Data and space.** `backend_postgres_data` 68.57 MB and `backend_media_data` 0 B; one tenant and one user. 82 GB free of 96 GB, so a second copy of both volumes fits easily. The `terracore_prod_*` volumes and network do not exist yet.
- **Migrations.** `finance` is at `0004` and `facilities` at `0003`: `finance 0005` and `facilities 0004` have never run in production.
- **Celery.** `LLEN celery` is 60 and `LLEN default` is 0, most likely stale beat tasks the old workers (which consume `default`) never read. They were not inspected by name. The move recreates Redis without a volume, which drops them.
- **Backups.** The cron `0 2 * * *` of `deploy` runs `/opt/terracore/production/ops/backup-all.sh` (server clock UTC, so 9:00 p.m. Colombia); it last ran on 2026-10-01 02:00 UTC with a 24 KB dump and an empty media tar. The checkout still holds the old scripts, which write to `/opt/backups/{postgres,media}`; `/opt/backups/terracore` does not exist yet. `rclone` is not installed (see "Backups").
- **Certificates.** `app.terracoreapp.co` expires on 2026-12-14 and its renewal file says `authenticator = standalone` with no hooks, so the renewal will fail while nginx holds port 80. `/opt/terracore/acme` exists (`deploy:deploy`, 755) and `certbot.timer` is active. The host also holds the `app.okroot.co` certificate of another project.
- **nginx.** One `server_name`, `app.terracoreapp.co`, and one certificate. The apex `terracoreapp.co` has no `server_name` and is answered by the default server (health 200).
- **`.env`.** Every key of `backend/.env.example` present and none extra; real Wompi production keys (`pub_prod_`, production API).
- **Checkout.** `/opt/terracore/production` is on `main` at `2cb2bbc` (2026-09-23); the staging one is at `1a19fbf`.
- **Email.** Production and staging both send through Brevo's SMTP relay (`smtp-relay.brevo.com:587`) with the same SMTP login and different passwords.
- **Staging against production.** The staging bundle calls `https://stg.terracoreapp.co` with a `pub_test_` key and the Wompi sandbox, and `.env.stg` has `FRONTEND_URL=https://stg.terracoreapp.co` and the staging settings. `SECRET_KEY`, `DB_PASSWORD`, the Google OAuth client, the Wompi keys and webhook secret and the Brevo API key differ between the two stacks. Staging still serves production's canonical, Open Graph and `robots.txt` address (`https://app.terracoreapp.co/`).

## Preparing production (2026-10-01)

Production is being prepared, not opened. The checklist, with who decides each item, is `terracore-back/docs/PRODUCTION_READINESS.md` (back PR #247); the commands are in `terracore-back/docs/DEPLOYMENT.md`, section "Moving production to the isolated stack". Facts that shape it:

- `main` is behind `stg` on both repos. On the back it has no digest support in `deploy.sh`, no `image` job in `cd-production.yml` and no `name:` in `docker-compose.prod.yml`; on the front it differs from `stg` in about 100 files. Both `stg -> main` merges are made by hand by the founder.
- The production `.env` holds `FRONT_IMAGE_TAG=sha256:444bd10e...19ee`, a GHCR digest that `docker manifest inspect` resolves as `deploy` (checked 2026-09-30; the 2026-09-30 audit had suggested it was a local image ID, and that was wrong). `BACK_IMAGE_TAG` is absent until the first image deploy.
- Nothing monitors the service (see "Logs"); restore and offsite state are in "Backups".
- The read-only inventory of production was taken on 2026-09-30 (11:07 p.m. Colombia); it is recorded under "Verified on the VPS" below.
- Staging was rebuilt from zero on 2026-10-01: everything old was removed and a manual CD Staging run (head `1a19fbf`, back digest `sha256:1cca3792...5692cea`) took the first-deploy path. The VPS check at 12:31 a.m. Colombia found the 8 containers running, `web`, `celery`, `celery-beat` and `db` healthy, new volumes and network created that day, all migrations applied, 0 tenants and 0 users, health 200 through loopback and through Cloudflare, and production unchanged. This is the path production takes on its first deploy.

## What is broken or pending

- **Production deploy failed on 2026-09-30.** The `stg -> main` merges of that day triggered two deploys and both failed at once on the same cause, a path that does not exist on the VPS:
  - back `CD Production` (run 36673346893): the `pytest` gate passed, then the SSH step failed with `bash: line 1: cd: /home/deploy/terracore-back: No such file or directory` (SSH user `deploy`, host `77.37.49.224`).
  - `Deploy on Front Image Update` for `main` (run 36674013327, on the `terracore-vps` runner, machine `srv1980758`): `cd: /home/deploy/terracore-back/backend: No such file or directory`.
  - Result: the round 5 and 6 code and the new front image (`main-<sha>`, published to GHCR) are in the `main` branches but **not running in production**, and the migrations `finance` 0005 and `facilities` 0004 have not run there. The previous production run of the back (run 10, 2026-09-25) had failed as well; the last successful one is not recorded here.
  - `TERRACORE_REPO_PATH` was `/home/deploy/terracore-back`, a path that does not exist. Update 2026-10-01: the production checkout and `.env` exist at `/opt/terracore/production` (verified), but production still runs as the old compose project `backend`. The move to the isolated stack `terracore-prod` (stage 3 of the production move in `DEPLOYMENT.md`) is pending, and `deploy.sh` stops at its project guard until then. The variable is changed in GitHub (Settings, Secrets and variables, Actions, Variables), not on the VPS.
- **Staging deploy (fixed 2026-09-30).** On 2026-09-29 `CD Staging` of the back failed in 2 seconds with `cd: /home/deploy/terracore-stg: No such file or directory` (`TERRACORE_STG_REPO_PATH`), and the front dispatch deploy failed too (run 36647262488). The stack now lives at `/opt/terracore/staging`, and the first image deploy (back run 36801155742, 2026-09-30 8:41 p.m. Colombia) went through: `pytest`, image build, Trivy, GHCR push, deploy by digest and health check.
- **Leftover `gh-runner` ACLs (fixed 2026-09-30).** The entries on both `backend/` directories and on `/home/deploy` were removed and `.env.stg` was normalized; see "Verified on the VPS".
- **`.env.stg` permissions (fixed 2026-09-30).** It was `664` and holds secrets. It is now `deploy:deploy`, base `640`, `other::---`, with read/write for `gh-runner` by ACL. An extra `group::rw-` and a `user:deploy:rw-` entry remained after the first fix and were removed the same night.
- **New migrations: rehearsed in stg, not yet in production.** `finance` 0005 (`supplier_tenant_name_live_uniq`) and `facilities` 0004 (`facility_tenant_name_live_uniq`) replace `unique_together` with partial constraints (`deleted_at IS NULL`). They are laxer, so applying them is safe on existing data; the reverse can fail if there is an active record and a deleted one with the same name in the same tenant (the detection SQL is in back #222). They ran in stg on 2026-09-30 (both were already applied when the VPS session checked, and the first image deploy had nothing pending). In production they have not run yet.
- **`deploy-stg.sh` recreated only `web` and `nginx` (fixed by back #244).** It now recreates `web`, `scheduler`, `celery` and `celery-beat` from the same image, and all four were recreated by the 2026-09-30 deploy, so the new `-Q` and the beat expiry reach stg.
- **Stg from outside (reported 2026-10-01, by the founder).** The Cloudflare side was set up by hand: the DNS record of `stg.terracoreapp.co` is proxied, the zone SSL mode is Full (no Configuration Rule was needed) and there is one Origin Rule, `stg a puerto 2053`, with the filter `(http.host eq "stg.terracoreapp.co")` and the action Rewrite port to 2053, leaving the Host header and SNI alone. The first version of the rule had the expression pasted as text into the `URI Full wildcard` field; it was corrected and did no harm. `https://stg.terracoreapp.co/api/v1/health/` answers 200 and the front bundle differs from the production one (`assets/index-DOpEY_pU.js` against `assets/index-CLTO_Vhv.js` at that moment), so the hostname now reaches the stg nginx and not the production one. No change was made to the Hostinger firewall, to DNS or to `app.terracoreapp.co`. This was not observed from the Claude environment, whose outbound proxy rejects the `CONNECT` to `stg.terracoreapp.co`.
- **Front deploy to stg failed on 2026-10-01 (reported by the audit).** "Deploy on Front Image Update" (run 36933854479, 22:14 UTC, runner `terracore-vps`) ended with `error from registry: denied` pulling `ghcr.io/lumina-w/terracore-front@sha256:d147f3bf...`. The new back (migrations `accounts` 0021 and 0022, `billing` 0003, `notifications` 0006) did reach stg and health was OK. Unless it was resolved later, stg serves the new back with the previous front. [NOT VERIFIED] whether it was fixed; this differs from the "Staging deploy (fixed 2026-09-30)" entry above, which covers the earlier failures only.

## WhatsApp (Meta Cloud API)

In `dev` of the back and front since 2026-10-04, not yet in `stg` or `main`. Product behavior: `product-2026-10-04.md`, "Notificaciones por WhatsApp"; code: `context-2026-10-04.md`, Arquitectura. The client lives in `terracore-back/backend/notifications/whatsapp.py` and everything is configured by `WHATSAPP_*` environment variables (names and meaning in `terracore-back/docs/DEPLOYMENT.md`, "WhatsApp notifications"). It fails closed: with the variables missing or the user not opted in, nothing is sent and nothing errors.

It sends nothing until the owner completes this, in order of dependency:

1. Meta Business account with a verified WhatsApp number.
2. A permanent access token (system user), never a temporary one.
3. The message template `terracore_alerta`, approved by Meta.
4. The `WHATSAPP_*` variables set on the VPS (staging and production `.env`; never in the repo or in the logs) and the stack redeployed so `web`, `celery` and `celery-beat` read them.
5. A payment method registered in Meta Business.
6. The Habeas Data text updated on the landing to cover WhatsApp notifications (legal text, owner decision).

Watch after enabling: the Celery `celery` queue runs `notifications.tasks.send_whatsapp_notification` (retries with backoff only on transient failures); there is no Meta delivery-status webhook yet, so delivery cannot be confirmed from the system (`open-findings-2026-10-04.md`).

## Pending on `stg` and production: dev work of 2026-10-06 to 2026-10-09

State at 2026-10-09 about 17:10 UTC: everything below is in `dev` only, pending promotion to `stg` and `main`. The back promotion PR #273 (`dev -> stg`) is open and not merged; the front promotion for that day had not been opened. Nothing here runs in `stg` or production yet. `stg -> main` stays a manual merge by the owner. Update of 2026-11-12: back #273 merged on 2026-10-10 and the front promotion (#238) the same day, so this work is on the `stg` branch of both repos and still not in `main` (checked on `origin/stg`); whether the `stg` deploy applied the migrations was not verified.

- **Migrations to apply** (`deploy-stg.sh` and `deploy.sh` run `manage.py migrate --no-input`; the production script also dumps the database first). Names and effect: `data-model-2026-10-04.md`, "Migraciones nuevas por app". By app: `animals` 0012, `core` 0013 (`name_is_provisional`, with a data backfill), `crops` 0003, `finance` 0006 and 0007, `health` 0011, 0012 (backfill of past next doses of `exitoso` records as applied) and 0013, `inventory` 0013 and 0014, `production` 0010. The decimal migrations widen quantity columns to 3 places and keep the data. After the deploy, check that `migrate` reports them applied and that `makemigrations --check --dry-run` is clean.
- **nginx.** back #265 (CSP with Wompi, JSON 429 and the real IP behind Cloudflare, already in `dev`) needs nginx restarted in `stg` and production and tested behind Cloudflare: see `roadmap-2026-10-19.md`.
- **Test account for the `stg` session.** Use the one the owner provides; do not write personal emails in documents.
- **`dev` work of 2026-11-12** (back #281 and #282, front #249; in `dev`, not in `stg` or `main`). Migrations: `accounts` 0023, `facilities` 0005 (a data backfill that marks the users who already had a facility access) and `billing` 0004. Back and front must reach each stack in the same promotion. What the owner must do on the VPS (`WOMPI_INTEGRITY_SECRET` in `.env` and `.env.stg`, the Redis check after the first `stg` deploy, the Wompi sandbox checklist and the count of legacy cards) is in `roadmap-2026-10-19.md`, Now; the variables and the queries are in `terracore-back/docs/DEPLOYMENT.md`, "Wompi payments" and "Shared cache (throttle counters)".
- **`dev` work of 2026-11-13** (back #283 and front #250; in `dev`, not in `stg` or `main`). Migrations: `health` 0014, `finance` 0008 and `accounts` 0024 and 0025; none backfills data, and the reverse of `finance` 0008 fails while per-facility statement rows exist (`data-model-2026-10-04.md`, "Migraciones nuevas por app"). Back and front must reach each stack in the same promotion: a cached front from before the change against the new back discounts a vaccine dose twice. Once the `scheduler` container runs the new image, its two vaccine jobs (`vacuna_hoy` at 22:00 and `vacuna_vencida` at 00:01, `context-2026-10-04.md`, Tareas programadas) start sending reminders, which they never did before: the overdue one goes out every day for every record whose next dose is overdue and not marked as applied, also by WhatsApp once that is configured. Nothing of this work was run against a deployed environment or against PostgreSQL locally, and the scheduler was not run end to end, so check both jobs in `stg` first. The row count of the three legacy vaccination tables in production is an owner action in `roadmap-2026-10-19.md`, Now.

## Brevo SMTP (525 Unauthorized IP)

Reported by the owner during the VPS session, [NOT VERIFIED] in code or logs: Brevo's SMTP relay answers `525 Unauthorized IP` for the VPS IP (`77.37.49.224`) until that IP is authorized, or IP blocking is disabled, in the Brevo account. It is an external action by the owner, not a code change.

- Effect: since back #267 an invitation, or a resend of access, is atomic. When the email does not leave (timeout `INVITATION_EMAIL_TIMEOUT`, 5 s, or a refusal such as this one) the API answers `400` `invitation_email_failed` and keeps no user and no token, so every invitation in `stg` fails with that message until Brevo accepts the IP. Signup confirmation and password recovery go through the same relay, so [NOT VERIFIED] they are likely affected as well.
- Fix, in order: in Brevo, authorize the VPS IP (or disable IP blocking); then invite a test user from `stg` and confirm `201` with `invitation_sent: true`. Also check that the `EMAIL_HOST*` values of both `.env` files are the Brevo ones (see "Production inventory", Email).

## Celery

- A single queue, `celery` (`CELERY_TASK_DEFAULT_QUEUE`). Before, the worker consumed `-Q default` and nothing published there, so monthly charges, trial expiry and scheduled cancellations were enqueued and never ran.
- Workers: local `-Q celery`; prod and stg `-Q celery,default` during the transition. Remove `default` only when `LLEN default` is 0 and no `PeriodicTask` row names `default`.
- Beat entries carry `expire_seconds` of 43200 (12 h): at most one live copy of each daily task. It only covers what beat publishes after the restart with that change; anything accumulated before does not expire.
- With real users, flushing the `celery` list once before starting the new worker is the founder's decision, because before back #263 extra copies of `charge_single_tenant` charged the card again. back #263 charges a tenant at most once a day (`roadmap-2026-10-19.md`, "Hecho en `dev` el 2026-10-06"); it is on the `stg` branch and not in `main`, so production still runs the code from before it. With no users or cards today it does not apply, but it does from the first customer. The 60 stale messages of production are in "Production inventory"; the move drops them with Redis.
- Read-only queries to inspect a running stack: the "Celery queues" section of `DEPLOYMENT.md`.

## Logs

- Web, scheduler, celery and celery-beat rotate with `json-file` (10 MB by 5 files) in prod and stg. `db`, `nginx`, `redis` and `front` do not rotate; the nginx access log is the one that grows most.
- Container logs are lost when containers are recreated on each deploy. The options to persist them are documented in `DEPLOYMENT.md` and none is implemented.
- Format: stdout with date, level and logger; `django.request` at ERROR level. The double-payment tag is in `context-2026-10-04.md`, Arquitectura.
- There is no error-tracking or external uptime service among the back dependencies (no Sentry in `requirements`) or documented in `DEPLOYMENT.md`.

## Backups

- Since 2026-12-05 the repo's `ops/backup-all.sh` no longer runs: the owner had its unencrypted 02:00 cron and its plaintext files in `/opt/backups/{terracore,postgres,media}` removed. Running `ops/install-cron.sh` again would bring it back.
- Databases `terracore-db` and `terracore-stg-db`: age-encrypted dump daily at 04:30 UTC (`~deploy/bin/db-backup.sh`), kept 30 days in `/opt/backups/encrypted/<container>/` and in Cloudflare R2 (`lumina-w-backups/db/<container>/`).
- Media volumes `terracore_prod_media_data` and `terracore_prod_private_media`: age-encrypted tar daily at 04:40 UTC (`~deploy/bin/volume-backup.sh`), same retention, R2 `lumina-w-backups/volumes/<volume>/`.
- Restore tested on 2026-12-05: the production dump from R2, decrypted off the VPS, restored into a throwaway PostgreSQL 17 with 67 tables and no errors. Restore only against a local or disposable database, never against production. Details and keys: `api/docs/lumina-w/infrastructure-2026-12-05.md`.

## What to verify on the VPS (read-only first)

Items 1 to 4 were done for stg and the runner. For production the inventory of 2026-09-30 covered (see "Verified on the VPS") the containers and image digests (3), the applied migrations (5), the Celery queue lengths (6, but not the queues the worker consumes or the `PeriodicTask` rows), the backup cron and last backup (7), the health and the certificate expiry (8) and the disk space (9, but not memory or log sizes). Still open: the value of the GitHub variable `TERRACORE_REPO_PATH` (1), that a backup restores, and that all of this holds after the move.

1. Where the production and stg stacks really live, and which GitHub Actions variables must point there (`TERRACORE_REPO_PATH`, `TERRACORE_STG_REPO_PATH`).
2. Owner, permissions and ACL of `/home/deploy` and of each `backend/` for `gh-runner`; permissions of `.env` and `.env.stg` (done 2026-09-30, see above).
3. TerraCore containers up, their uptime against the last deploy, and that `FRONT_IMAGE_TAG` and `FRONT_IMAGE_TAG_STG` resolve in GHCR.
4. Runner `terracore-vps` online (it was on 2026-09-30, machine `srv1980758`).
5. Migrations applied in the production database (expected after a good deploy: `finance` 0005 and `facilities` 0004).
6. `LLEN celery`, `LLEN default`, the queues the worker consumes, and the `PeriodicTask` rows.
7. Backup cron installed, last backup, offsite on or off.
8. `/api/v1/health/` of production and the certificate expiry of `app.terracoreapp.co`.
9. Disk, memory and size of the TerraCore Docker logs.

## Before the first customer (open decisions)

- A full test on production or stg: signup, email confirmation, trial start, offline sync, plan change and a low-value payment with real Wompi.
- Production Wompi credentials and the webhook: the front keeps only `pub_test_*` locally; production keys never go in the repo and reach the front build as environment secrets of the CD.
- Transactional email: both stacks and the landing send through Brevo's SMTP relay (see "Production inventory"). Configure SPF, DKIM and DMARC for the domain (without them the emails may land in spam) and decide whether staging and production keep sharing one Brevo account. What the back sends is in `product-2026-10-04.md`, Correos; the stale `docs/PRODUCTION_READINESS.md` is in `open-findings-2026-10-04.md`.
- Offsite backups and a proven restore (state in "Backups"; the landing promise "copia de seguridad automática cada noche" has no verified backing).
- The nginx CSP and the Wompi card tokenization (`open-findings-2026-10-04.md`, High priority): confirm in a browser that saving a card works in stg and, before the first charge, in production.
- Wompi in production: credentials still pending from the founder; check with the sandbox the open questions of the charge payload (`open-findings-2026-10-04.md`, "Wompi charge payload and webhook") and that Cloudflare lets the Wompi webhook POST through [NOT VERIFIED].
- Cloudflare and nginx: which IP nginx and DRF see behind Cloudflare (login quota shared between people), how many gunicorn processes run in stg (DRF counters live per process until back #282 reaches the stack, then they are shared in Redis) and whether port 2053 answers directly by IP outside Cloudflare [NOT VERIFIED].
- Google sign-in: the origin `https://stg.terracoreapp.co` must be authorized in the OAuth client, and in "Testing" mode only listed test users get in [NOT VERIFIED] (the sensitive scope is in `open-findings-2026-10-04.md`).
- Production host: the production app is `app.terracoreapp.co`. Confirm that the production `VITE_API_URL` and the Wompi webhook URL point to that host: an earlier note said `VITE_API_URL` pointed to the apex with unconfirmed routing [NOT VERIFIED].
- Monitoring and alerts: none today (see "Logs").
- Access to `/lw-console/` and `/console/`: only through an SSH tunnel; the first superuser must be created if the database is recreated.
- The VPS is a single point of failure and shares the machine with other projects.
- Legal texts pending: the 90-day retention wording and the backup sentence in Privacy section 8.1.

## Landing (`terracore-page`)

The `#demo` form posts to `/api/lead` (a Vercel function) and stores in Supabase `public.leads`.

- Vercel, Production only: `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (mark Sensitive). Without them it answers 500 `server_misconfigured` and stores nothing. On Preview and local it answers 503 `storage_disabled` on purpose.
- Vercel, Production (optional): `BREVO_API_KEY`, `CONTACT_TO`, `CONTACT_FROM` (a sender verified in Brevo). If any is missing the email is skipped and the lead is still stored.
- Vercel, Production and Preview (optional): `PUBLIC_GA_ID`, `MAIN_CTA_URL`, `CONTACT_WHATSAPP`, `PUBLIC_SITE_URL`.
- Supabase: run `supabase/leads.sql` once in the SQL editor (idempotent, no migration tool). It must leave `public.leads` with RLS on, no policies, no grants to `anon` or `authenticated`, and `unique (product, email)`.
- Check that `service_role` has `insert` on `public.leads` and send a test lead from production with your own email, deleting the row afterwards.
- Still to verify: that a new `sb_secret_...` key is also accepted as `Authorization: Bearer`.
