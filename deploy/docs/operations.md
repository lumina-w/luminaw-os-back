# Deployment and PostgreSQL operations

## Lead intake configuration

Lead intake is disabled when `PUBLIC_LEAD_ORIGINS`, `PUBLIC_LEAD_TURNSTILE_SECRET`, or `PUBLIC_LEAD_TURNSTILE_VERIFY_URL` is unset. Configure each OS environment independently. `PUBLIC_LEAD_ORIGINS` is a JSON object keyed by exact browser origins, each mapping to `product` (an existing active product slug), `form_type` (`contact` or `waitlist`) and `consent_version` (the version of the consent text deployed with that form). Do not put preview, wildcard or development origins in the production map. Production rejects localhost and Vercel preview origins; development origins require debug mode. Register the matching hostnames and action `lead` with Turnstile; set the verify URL from the provider's documentation and keep the secret only in the OS environment. Configure `PUBLIC_LEAD_NOTIFICATION_EMAILS` and SMTP to enable queue notifications. The `work` worker must run; enqueue or mail failure does not roll back the lead. Enqueue failure is logged and requires operator follow-up.

The shared edge applies the lead rate limit and request size limit. Only publish the backend through the trusted edge. Each landing requires `PUBLIC_LEAD_API_URL`, `PUBLIC_LEAD_SITE_ORIGIN`, `PUBLIC_TURNSTILE_SITE_KEY` and `PUBLIC_TURNSTILE_SCRIPT_URL` at build time. The origin must match the exact browser origin and the API URL must be the HTTPS lead endpoint of the same environment. Current landing code enables intake only for Vercel Production builds; preview and local builds do not send. Leave settings blank until OS, the consent version, Turnstile and the allowed origins are configured. The standardized consent text changed, so set a new consent version for each origin when deploying the corresponding form; never label the new text with an older version.

## Historical shared Supabase leads

Do not run an import against production as part of deployment. `public.leads` remains in place for wavival.dev and must not be modified. A future controlled import must read only rows where `product IN ('luminaw', 'okroot', 'terracore')` and explicitly exclude `product = 'wavival'`; do not query all products and filter afterward. Do not export or print contact data. Use a read-only source connection and a separate restricted OS destination connection.

For each eligible source row, derive a deterministic UUIDv5 from a fixed import namespace and the original row UUID, use it as `Lead.submission_id`, and insert only if that ID does not already exist. Run each batch transactionally and retain the namespace across retries; never deduplicate by email. Map the product to its existing OS product, preserve contact fields and region, `need` as `interest`, `stage` as `declared_stage`, `source`, `locale`, `message`, and original consent time. Use empty strings for missing optional values and `legacy` for the unknown form type. Set the CRM stage to `new`; never create a client or opportunity. Historical records have no consent-text version, so use an explicit `legacy-unversioned` marker rather than inventing one. Historical fields without a corresponding Lead field remain in Supabase. Stop and report counts only when a required source value or product mapping is missing; do not invent consent or timestamps. Re-running the same import must leave existing IDs untouched. Verify counts and reconciliation using IDs only, without printing PII, before any separate production change is approved.

## Deployment

Lúmina OS runs on the shared Hostinger VPS (the same machine as TerraCore, Mikairo and OKroot), one Docker Compose project per environment from `deploy/app/compose.yml`:

| | Production | Staging |
|---|---|---|
| Branch | `main` | `stg` |
| Checkout on the VPS | `/opt/luminaw-os/production` | `/opt/luminaw-os/staging` |
| Variables | `deploy/.env.prod` (mode 600) | `deploy/.env.stg` (mode 600) |
| Compose project | `luminaw-os-production` | `luminaw-os-staging` |
| Hostname | `os.luminaw.co` | none: not published on the edge. `DJANGO_ALLOWED_HOSTS=os-stg.luminaw.co` only names the host the health check sends |
| Edge alias of `web` | `luminaw-os-production-web` | `luminaw-os-staging-web` |

Services: `db` (PostgreSQL 18, the major of the Railway database it replaces; volume `luminaw-os-<staging|production>_postgres_data`), `web` (Gunicorn on 8000; the entrypoint applies migrations; WhiteNoise serves static files) and, in production only, `sync` (the procrastinate job queue worker, which runs the periodic `integrations.sync_due` task every 5 minutes, see "Product integrations", and the `work` queue of the task and automation engine; `deploy/app/compose.production.yml`). Nothing publishes a host port: the edge reaches `web` over the `luminaw-os-edge` network. The VPS never builds the image.

The UI is the React front (`lumina-w/luminaw-os-front`), production only, in its own Compose project `luminaw-os-production-front` (`deploy/front/compose.yml`): service `front`, an unprivileged nginx on 8080 serving the built SPA, read-only, edge alias `luminaw-os-production-front`. Its CD (`cd.yml` in that repo), on push to `main`, builds and scans the image, pushes it to GHCR as `ghcr.io/lumina-w/luminaw-os-front` and calls `/usr/local/sbin/luminaw-os-deploy front <digest>` from the same runner, which runs `deploy/scripts/deploy-front.sh <digest>` in the production checkout: pull by digest, `up -d`, wait for the health check, roll back to `deploy/.deployed-front-digest.prod` if it fails. Rollback by hand: `bash deploy/scripts/deploy-front.sh <older digest>`. The edge sends `/api/`, `/admin/` and `/static/` to `web` and every other path to `front`, so the server-rendered `os_ui` panel is no longer published.

CD (`.github/workflows/cd.yml`), on push to `stg` or `main`: builds the image, scans it with Trivy (critical, fixed vulnerabilities fail the run), pushes it to GHCR, then the `deploy` job runs on the VPS's own runner `lumina-os-vps` (see "Deploy runner") and calls `/usr/local/sbin/luminaw-os-deploy <env> <sha> <digest>` as `deploy`, which checks out the built commit in the environment's checkout and runs `deploy/scripts/deploy-app.sh <env> <digest>`. That script pulls the image by digest, brings the stack up, waits for the `web` health check (`/login/` with the first allowed host) and, if it fails, redeploys the previous digest (`deploy/.deployed-digest.<env>`).

Repository settings (private repo on the Free plan: no GitHub environments, so repository variables and secrets with a suffix):

- Variables: `DEPLOY_ENABLED_STG`, `DEPLOY_ENABLED_PROD` (`false` until the VPS is ready, then `true`; while false, CD pushes the image and deploys nothing).
- No deploy secret: the deploy job runs on the VPS, so GitHub holds no SSH key to it. The checkouts are fixed at `/opt/luminaw-os/staging` and `/opt/luminaw-os/production` in `deploy/runner/luminaw-os-deploy`. The old `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`, `VPS_HOST`, `VPS_USER` and `LUMINAW_OS_REPO_PATH_*` and the `luminaw-os-ci` key in `~deploy/.ssh/authorized_keys` were deleted on 2026-12-06.

### Deploy runner

`lumina-os-vps` is a persistent self-hosted runner on the VPS, registered at the organization level in the runner group `lumina-os-deploy` (`docs/runner-standard.md` in `lumina-w/engineering-standards`). The group admits only `cd.yml` of this repo on `stg` and `main` and `cd.yml` of `luminaw-os-front` on `main`, so no pull request reaches it; a workflow is added to the allowlist when it first lands on its branch (the API refuses it before), otherwise its deploy job waits for a runner. It runs as the system user `lumina-os-runner`, which is not in the `docker` group and cannot read the checkouts: the only thing it may run is the deploy entry point, as `deploy`.

Setup, as root on the VPS:

1. Register the runner: `bash register-deploy-runner.sh --product lumina-os` (the script of `runners/` in `lumina-w/engineering-standards`; it reads the registration token without echoing it).
2. Install the entry point: `install -o root -g root -m 0755 deploy/runner/luminaw-os-deploy /usr/local/sbin/luminaw-os-deploy`.
3. Install the sudoers rule: `visudo -cf deploy/runner/sudoers && install -o root -g root -m 0440 deploy/runner/sudoers /etc/sudoers.d/luminaw-os-deploy`.
4. Check it as the runner user: `sudo -u lumina-os-runner sudo -n -l` lists only `/usr/local/sbin/luminaw-os-deploy` as `deploy`.

The entry point validates its arguments and refuses a commit that is not on the environment's branch (`stg` or `main`). Its `front <digest>` form runs `deploy-front.sh` from the production checkout without moving it. Reinstall it from this repo after any change to `deploy/runner/`.

First setup of an environment (as `deploy`, staging first):

1. `git clone git@github.com:lumina-w/luminaw-os.git /opt/luminaw-os/staging && cd /opt/luminaw-os/staging && git checkout stg`.
2. `cp deploy/env.example deploy/.env.stg && chmod 600 deploy/.env.stg`, then fill it (`DJANGO_ALLOWED_HOSTS=os-stg.luminaw.co`; staging has no integrations, so leave the `INTEGRATIONS_*` variables empty).
3. Log in to GHCR once with a read-only token: `docker login ghcr.io -u <user>`.
4. The network `luminaw-os-edge` must exist, and for production also `luminaw-os-mikairo` (root, once: `sudo bash deploy/scripts/deploy-edge.sh --create-networks`).
5. `bash deploy/scripts/deploy-app.sh stg sha256:<digest from the CD summary>`.
6. Create the first administrator and sign in at once (the first sign-in enrols the authenticator app; until then anyone holding that password could enrol theirs): `docker exec -it luminaw-os-staging-web-1 python manage.py createsuperuser`.
7. `bash deploy/scripts/install-cron.sh` (daily backups and the audit purge of both environments), then set `DEPLOY_ENABLED_STG=true`.

Rollback: `bash deploy/scripts/deploy-app.sh <env> <older digest>` (every digest is in the CD run summaries). Migrations are forward-only: if the newer release added one that the older code cannot run with, restore a verified backup first.

## Edge

`deploy/edge` is the VPS's shared edge ("propuesta v3", `/home/deploy/vps-coordination/shared-edge-proposal.md` on the VPS): the only listener on ports 80 and 443, Compose project and container `shared-edge`, official `nginx:1.31-alpine` pinned by digest. It is versioned here and installed by root into `/opt/shared-edge`; no product runner and no CD touches it.

| Hostname | Upstream alias | Network (fixed subnet) | Behind Cloudflare |
|---|---|---|---|
| `os.luminaw.co` | `luminaw-os-production-front:8080`; `/api/`, `/admin/`, `/static/` to `luminaw-os-production-web:8000` | `luminaw-os-edge` (172.30.40.0/24) | yes |
| `app.terracoreapp.co` | `terracore-production-nginx:80` | `terracore-edge` (172.30.10.0/24) | yes |
| `app.okroot.co`, `stg.okroot.co` | `okroot-production-nginx:80`, `okroot-staging-nginx:80` | `okroot-edge` (172.30.20.0/24) | no |
| `app.mikairo.co` | `mikairo-production-nginx:80` | `mikairo-edge` (172.30.30.0/24) | no |

- TerraCore staging is not behind the edge: it keeps `2053:443` and its Cloudflare Origin Rule.
- Each product joins only its own network and trusts `X-Real-IP` only from that subnet. The edge always overwrites `X-Real-IP`, `X-Forwarded-For` and `X-Forwarded-Proto: https`; `CF-Connecting-IP` is accepted only from Cloudflare's ranges and only on the hostnames Cloudflare proxies (`snippets/cloudflare-real-ip.conf`).
- Upstreams resolve per request: the edge starts and keeps serving the rest while one product is down (that hostname answers `502`). Port 80 serves ACME for every hostname (`snippets/acme.conf`, webroot `/opt/shared-edge/acme`), redirects known hostnames to HTTPS and answers `444` to the rest; 443 rejects the handshake of any undeclared hostname.
- Each site is two files: `sites/<product>.conf` (port 80, rate-limit zones) and `sites/<product>.tls.conf` (443). A new hostname goes live in two steps: `sudo bash deploy/scripts/deploy-edge.sh --skip-missing-tls` (port 80 only), `sudo certbot certonly --webroot -w /opt/shared-edge/acme -d <hostname> --deploy-hook 'docker exec shared-edge nginx -s reload -c /etc/nginx/edge/nginx.conf'`, then `sudo bash deploy/scripts/deploy-edge.sh`.
- `/internal/` answers `404` on every product hostname (`snippets/deny-internal.conf`): the internal product API is reached only over the private networks of "Product integrations".
- `deploy-edge.sh` (sudo, from a checkout): checks the edge networks and the private product networks exist on their subnets (`--create-networks` creates missing ones, never touches existing ones), refuses a `*.tls.conf` whose certificate is missing, validates with `nginx -t` in a throwaway container, backs up `/opt/shared-edge` to `backups/<time>`, installs the files root-owned and runs `up -d` plus a reload. `--check` changes nothing.

### Edge certificates

The host certbot issues and renews every certificate by webroot `/opt/shared-edge/acme` with the deploy hook above; certificates live in `/etc/letsencrypt` (mounted read-only). Run `sudo certbot renew --dry-run` after any change.

### Cutover

The order, the window and the rollback are in the VPS plan (step 4: TerraCore's behind-edge release, terracore-back PR #308, frees 80/443; `shared-edge` takes them at once; checklist: 200 through Cloudflare, client IP in TerraCore's logs, `/lw-console/` 403 from outside, catch-all, ACME, 2053). Before the first `deploy-edge.sh`: `okroot-edge` must be recreated on 172.30.20.0/24 (today 172.16.1.0/24) and `luminaw-os-edge` created. Rollback: `docker compose -f /opt/shared-edge/compose.yml down` and re-run TerraCore's CD on the previous sha.

## Access

Collaborators join by invitation from the front (Users module, `/api/v1/invitations/`): the owner sets the email, role, products, sections and `can_request_changes`, and shares the single-use link or its QR code (shown once, valid 1 to 30 days). The person creates the account, enrols TOTP and stays pending until the owner approves or rejects it under Users (`/api/v1/people/`), where the owner also edits grants, suspends and reactivates accounts. Owner accounts are still created in Django admin: add the user to the `os-owner` group. Superusers already have every permission. Who did what is in Django admin under Audit events.

Recovery commands run inside the web container (`docker exec -it luminaw-os-<staging|production>-web-1 python manage.py ...`):

- Lost or replaced phone: `python manage.py reset_mfa <username>` removes the user's authenticator devices; their next sign-in enrols a new one. Confirm the person's identity out of band first.
- Locked username after too many wrong passwords: wait for the cool-off, or run `python manage.py axes_reset_username <username>`. `python manage.py axes_list_attempts` shows recent failures.

Do not use `load_portfolio_data` in production. Do not store credentials in Tool Links or in the database; the password manager is the credential system of record.

## Product integrations

Production only (LW-STD-IPI 1.1.0, ADR-013): staging has no integrations and no `sync` service. The pulls run in the `sync` service of the production Compose project (`deploy/app/compose.production.yml`, same image), which runs the procrastinate worker (`python manage.py procrastinate worker --queues sync,work`). The same worker runs the `work` queue: `work.tick` every minute fires due schedules, dispatches new events to triggers and runs automated tasks with retries, plus the GitHub hub refresh, the platform checks, the orchestrator jobs (daily briefing, security triage, knowledge index), contract renewal reminders and commercial follow-ups, the daily TRM and the monthly finance report, the standards conformance check, the security checks (vulnerability deadlines, dependency policy, access reviews, legal notices) the integration consumption check, the KPI refresh and the knowledge index rebuild with its freshness check; staging has no worker, so automations do not run there. The worker defers the periodic task `integrations.sync_due` every 5 minutes and runs it with up to 3 attempts; a queueing lock keeps at most one pending tick. The job queue tables live in the same PostgreSQL (created by `migrate`) and the job history is in Django admin under Procrastinate. To run the due pulls by hand: `python manage.py sync_integrations due`.

The call never leaves the VPS. Each product has a private network, `luminaw-os-<product>`, joined only by production `web` and `sync` and by that product's production proxy, which allows `/internal/` only from the subnet; the edge answers `404` to `/internal/` on every public hostname. No Cloudflare Access.

| Product | Network (fixed subnet) | Base URL |
|---|---|---|
| Mikairo | `luminaw-os-mikairo` (172.30.50.0/24) | `http://mikairo-production-nginx:8081/internal/commercial/v1` (port 8081: Mikairo's private server, `INTERNAL_NETWORK` in mikairo-back) |
| TerraCore (later) | `luminaw-os-terracore` (172.30.60.0/24) | to add to `compose.production.yml` when it integrates |
| OKRoot (later) | `luminaw-os-okroot` (172.30.70.0/24) | to add to `compose.production.yml` when it integrates |

1. Generate the signing key on a trusted machine: `python manage.py integrations_signing_key --generate` prints an Ed25519 private key. Store it as `INTEGRATIONS_SIGNING_KEY` with a new `INTEGRATIONS_SIGNING_KEY_ID` (for example `lumina-os-prod-2026-12`), then delete the output. Only production has one.
2. Set `INTEGRATIONS_ENVIRONMENT=prod`, the two signing variables and `INTEGRATIONS_ALLOWED_HOSTS` (the network aliases of the table above, for example `mikairo-production-nginx`) in `deploy/.env.prod`; `web` and `sync` read the same file. A base URL whose host is not listed is refused when saved and before any request.
3. Give the producer the public half: `python manage.py integrations_signing_key` (`docker exec luminaw-os-production-web-1 python manage.py integrations_signing_key`) prints `{"<kid>": "<public key PEM>"}` for its `INTERNAL_COMMERCIAL_PUBLIC_KEYS`, with `INTERNAL_COMMERCIAL_AUDIENCE=<product>:prod` and `INTERNAL_COMMERCIAL_ISSUER=lumina-os:prod`.
4. Redeploy production (`deploy-app.sh prod <digest>`) so `web` and `sync` pick up the variables.
5. In Django admin, add a Product source: slug equal to the product's `/meta` name (for example `mikairo`), the base URL from the table above (HTTPS, or plain HTTP only to a private network alias), and enable it. Run `python manage.py sync_integrations meta --source <slug>` once to confirm the handshake.
6. Watch `/integrations/` and the sync logs (`docker logs -f luminaw-os-production-sync-1`). Every alert is logged as `integrations.alert` with its kind and emailed (see "Alerts"). Each request is logged as `integrations.request` with its `request_id`, which the producer keeps in its access log: quote it when tracing a failure on both sides.

### Alerts

Alerts go to `INTEGRATIONS_ALERT_EMAILS` through the Brevo SMTP relay (`EMAIL_HOST=smtp-relay.brevo.com`, port 587, TLS). Create an SMTP key in Brevo used by Lúmina OS only, so it can be revoked without touching the products, and set it as `EMAIL_HOST_PASSWORD` with the Brevo login as `EMAIL_HOST_USER`. The sender domain of `DEFAULT_FROM_EMAIL` must be verified in Brevo (SPF and DKIM). Without `EMAIL_HOST`, mail prints to the console; without recipients, alerts are only logged.

| Kind | Meaning | Action |
|---|---|---|
| `stale` | No successful event pull for 30 minutes | Check the producer and `/integrations/` |
| `drift` | Daily reconciliation corrected more than 0.5 percent of accounts | Compare the run with the producer; look for missed events |
| `reconcile_failed` | Full reconciliation failed | Read the run's error code and request id |
| `circuit_open` | Five failed ticks; the source pauses for 30 minutes | Check producer health |
| `auth_failed` | The producer answered `401` or `403`; the source is disabled | Fix keys, audience or scopes, then re-enable the source in admin |
| `destination` | The base URL host is not in `INTEGRATIONS_ALLOWED_HOSTS` | Fix the base URL or the allowlist |

Recovery:

- Replay events after a suspected gap: `python manage.py sync_integrations events --source <slug> --from-start`. Events are applied once, so a replay is safe.
- Force a reconciliation now: `python manage.py sync_integrations full --source <slug>`. An interrupted one resumes from its checkpoint; the status page shows `Reconciliation pending` until it finishes.
- A manual run that answers `busy` met the scheduler (or another manual run) holding the source: wait for it to finish. A runner that crashed releases the source after 30 minutes.
- Change how often a source is pulled: edit its frequencies in admin (events 5 to 15 minutes, incremental 15 to 60 minutes, full reconciliation 6 to 24 hours).
- Rotate the key (every 90 days, IPI-LOS-06): add the new public key to the producer next to the old one, switch `INTEGRATIONS_SIGNING_KEY` and `INTEGRATIONS_SIGNING_KEY_ID` in `deploy/.env.<env>` and redeploy, then remove the old public key from the producer. The first tick with the new key writes an `integration_key` audit event. A request still signed with the old key after that is refused with `401 unknown_key`, the producer's access log records the `kid` it claimed (trace it with `internal_api_report`), and the OS disables the source on that `401` (IPI-ERR-03): check `/integrations/`, re-enable any disabled source and run `python manage.py sync_integrations events --source <slug>` to confirm it pulls again (Phase 6 drill, R-2).
- Revoke a compromised key: follow LW-STD-IPI section 15.3 (new key first, then remove the old `kid` from every producer and restart it, then review the producer's access log for that `kid`).
- Re-enable a source disabled by `auth_failed`: fix the cause, then tick "enabled" in admin and run `python manage.py sync_integrations meta --source <slug>`.
- Roll back: stop the sync service (`docker stop luminaw-os-production-sync-1`) or disable the source. The replica tables stay; no product is affected. Rolling back the image does not need a migration rollback: columns added since the first release carry database defaults (see `api/docs/integrations.md`).

## Web Push

Notifications (`notifications/`) are always stored in-app; urgent ones (a high or critical task assigned to a person, such as an access request or a WhatsApp handoff, an approval request, an objective report) are also pushed to every device the person subscribed. Nothing is pushed until `WEBPUSH_ENABLED=true` with `WEBPUSH_VAPID_PUBLIC_KEY`, `WEBPUSH_VAPID_PRIVATE_KEY` and `WEBPUSH_VAPID_SUBJECT` (a `mailto:` contact). Generate the pair once with `python manage.py generate_vapid_keys` in the web container, keep the private key in the password manager and `deploy/.env.prod` only, and restart. Rotating the pair invalidates every subscription: devices subscribe again from the front. `WEBPUSH_ALLOWED_HOSTS` lists the push services a subscription may point at; the default covers Chrome, Firefox, Edge and Safari. Pushes run on the `work` queue (`notifications.push`), retried on network errors, 429 and 5xx; an expired subscription (404 or 410) is deleted.

## Backup

`deploy/scripts/backup-db.sh <env>` runs from cron at 03:15 (prod) and 03:25 (stg) UTC (LW-STD-IPI IPI-LOS-11, IPI-LOS-12): `pg_dump --format=custom` from the environment's `db` container, encrypted with `gpg` to the public key in `BACKUP_GPG_RECIPIENT_FILE` while it streams (no plaintext copy touches the disk), into `/opt/backups/luminaw-os/<env>/daily/` (kept 14 days) plus a Sunday copy in `weekly/` (kept 8 weeks), then copied with `rclone` to Cloudflare R2 (`BACKUP_RCLONE_REMOTE`, `daily/` and `weekly/`). Files are mode 600 and the log is `~deploy/luminaw-os-cron.log`. The script refuses to run without the public key and fails (after the local copy) without the remote, so cron logs the gap. `deploy/tests/backup-db.test.sh` covers it in CI.

State on the VPS since 2026-12-05: Lúmina OS has no staging environment, so only the 03:15 prod backup and the 03:45 prod audit purge are in the `deploy` crontab. `BACKUP_GPG_RECIPIENT_FILE=/home/deploy/luminaw-os-backup-public.asc`, `BACKUP_RCLONE_REMOTE=r2:lumina-w-backups/luminaw-os/prod` and `BACKUP_RCLONE_CONFIG=/home/deploy/.config/rclone/rclone.conf` are set in `deploy/.env.prod`; the bucket `lumina-w-backups` is shared with the other products' backups (`api/docs/lumina-w/infrastructure-2026-12-05.md`, "Backups"). The private key is in the owner's password manager.

One-time setup (owner, outside the repo):

1. On a trusted machine, not the VPS: `gpg --quick-gen-key "Lúmina OS backups" default default never`, then `gpg --armor --export "Lúmina OS backups" > luminaw-os-backup-public.asc`. Keep the private key in two places off the VPS; without it no backup can be restored.
2. Copy only the public key to the VPS (`/home/deploy/luminaw-os-backup-public.asc`, mode 644) and set `BACKUP_GPG_RECIPIENT_FILE` in `deploy/.env.prod` and `deploy/.env.stg`.
3. In Cloudflare, create an R2 bucket (for example `luminaw-os-backups`) and an API token with Object Read and Write on that bucket only. Add lifecycle rules: delete `prod/daily/` and `stg/daily/` objects after 15 days, `*/weekly/` after 57 days.
4. `sudo apt install rclone`; as `deploy`, `rclone config` an S3 remote `r2` (provider Cloudflare, the token's access key and secret, endpoint `https://<account id>.r2.cloudflarestorage.com`); the config file stays mode 600. Set `BACKUP_RCLONE_REMOTE=r2:luminaw-os-backups/<env>` and `BACKUP_RCLONE_CONFIG`.
5. Run `bash deploy/scripts/backup-db.sh prod` once and check the object in R2.

Audit retention: `purge_audit_events` deletes audit events older than 365 days (the floor of LW-STD-IPI IPI-LOS-09; it refuses a shorter period), from cron at 03:45 (prod) and 03:50 (stg) UTC inside each `web` container.

A backup is not verified until it has been restored into an isolated database: do it after any change to this procedure and at least every 6 months (IPI-LOS-12).

## Restore

Step by step, with how to verify and roll back: [restore the database](runbooks/restore-database.md).

1. Stop application writes or direct traffic to maintenance mode.
2. Create an empty target database with the expected owner.
3. Restore the backup.

```bash
docker exec luminaw-os-<staging|production>-db-1 createdb -U luminaw_os luminaw_os_restore
# Decrypt on the machine that holds the private key, then copy the dump to the VPS (or fetch it from R2 with rclone first).
gpg --decrypt luminaw-os-<env>-<time>.dump.gpg > restore.dump
docker exec -i luminaw-os-<staging|production>-db-1 pg_restore -U luminaw_os --no-owner --dbname=luminaw_os_restore < restore.dump
shred -u restore.dump
```

4. Point an isolated application environment to the restored database.
5. Sign in, open Home, TerraCore, an opportunity, and a process guide to verify the restore.
6. Switch production only after the verification owner confirms the restored data and application behavior.
