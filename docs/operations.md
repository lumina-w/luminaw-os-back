# Deployment and PostgreSQL operations

## Deployment

Lúmina OS runs on the shared Hostinger VPS (the same machine as TerraCore, Mikairo and OKroot), one Docker Compose project per environment from `deploy/app/compose.yml`:

| | Production | Staging |
|---|---|---|
| Branch | `main` | `stg` |
| Checkout on the VPS | `/opt/luminaw-os/production` | `/opt/luminaw-os/staging` |
| Variables | `deploy/.env.prod` (mode 600) | `deploy/.env.stg` (mode 600) |
| Compose project | `luminaw-os-prod` | `luminaw-os-stg` |
| Hostname | `os.luminaw.co` | `os-stg.luminaw.co` (one level under `luminaw.co`, so Cloudflare's Universal SSL covers it) |
| Edge alias of `web` | `luminaw-os-prod-web` | `luminaw-os-stg-web` |

Services: `db` (PostgreSQL 16, volume `luminaw-os-<env>_postgres_data`), `web` (Gunicorn on 8000; the entrypoint applies migrations; WhiteNoise serves static files) and `sync` (`sync_integrations due` every 5 minutes, see "Product integrations"). Nothing publishes a host port: the edge reaches `web` over the `luminaw-os-edge` network. The VPS never builds the image.

CD (`.github/workflows/cd.yml`), on push to `stg` or `main`: builds the image, scans it with Trivy (critical, fixed vulnerabilities fail the run), pushes it to GHCR, then over SSH checks out the built commit in the environment's checkout and runs `deploy/scripts/deploy-app.sh <env> <digest>`. That script pulls the image by digest, brings the stack up, waits for the `web` health check (`/login/` with the first allowed host) and, if it fails, redeploys the previous digest (`deploy/.deployed-digest.<env>`).

Repository settings (private repo on the Free plan: no GitHub environments, so repository variables and secrets with a suffix):

- Variables: `DEPLOY_ENABLED_STG`, `DEPLOY_ENABLED_PROD` (`false` until the VPS is ready, then `true`; while false, CD pushes the image and deploys nothing), `LUMINAW_OS_REPO_PATH_STG`, `LUMINAW_OS_REPO_PATH_PROD`, `VPS_HOST`, `VPS_USER` (`deploy`).
- Secrets: `VPS_SSH_KEY` (a key only for this repo, in `~deploy/.ssh/authorized_keys`), `VPS_KNOWN_HOSTS` (output of `ssh-keyscan <host>`, checked strictly).

First setup of an environment (as `deploy`, staging first):

1. `git clone git@github.com:lumina-w/luminaw-os.git /opt/luminaw-os/staging && cd /opt/luminaw-os/staging && git checkout stg`.
2. `cp deploy/env.example deploy/.env.stg && chmod 600 deploy/.env.stg`, then fill it (`DJANGO_ALLOWED_HOSTS=os-stg.luminaw.co`, `INTEGRATIONS_ENVIRONMENT=stg`).
3. Log in to GHCR once with a read-only token: `docker login ghcr.io -u <user>`.
4. `bash deploy/scripts/deploy-edge.sh --networks` (creates the edge networks; harmless if they exist).
5. `bash deploy/scripts/deploy-app.sh stg sha256:<digest from the CD summary>`.
6. Create the first administrator and sign in at once (the first sign-in enrols the authenticator app; until then anyone holding that password could enrol theirs): `docker exec -it luminaw-os-stg-web-1 python manage.py createsuperuser`.
7. `bash deploy/scripts/install-cron.sh` (daily backups of both environments, weekly certificate renewal), then set `DEPLOY_ENABLED_STG=true`.

Rollback: `bash deploy/scripts/deploy-app.sh <env> <older digest>` (every digest is in the CD run summaries). Migrations are forward-only: if the newer release added one that the older code cannot run with, restore a verified backup first.

## Edge

`deploy/edge` is the VPS's only listener on ports 80 and 443 (Compose project `lumina-edge`, container `lumina-edge-nginx`). It belongs to this repo but serves every product:

| Hostname | Upstream (alias on the network) | Network |
|---|---|---|
| `os.luminaw.co`, `os-stg.luminaw.co` | `luminaw-os-prod-web:8000`, `luminaw-os-stg-web:8000` | `luminaw-os-edge` (172.30.10.0/24) |
| `app.terracoreapp.co`, `stg.terracoreapp.co` | `terracore-prod-nginx:80`, `terracore-stg-nginx:80` | `terracore-edge` (172.30.11.0/24) |
| Mikairo (`sites/mikairo.conf.example`, off until its domain is final) | `mikairo-prod-proxy:80`, `mikairo-stg-proxy:80` | `mikairo-edge` (172.30.12.0/24) |
| `app.okroot.co`, `stg.okroot.co` | `okroot-prod-nginx:80`, `okroot-stg-nginx:80` | `okroot-edge` (172.30.13.0/24) |

- Each product joins only its own network, so products cannot reach each other. Each product's proxy keeps its own routing and rules and trusts `X-Real-IP` only from its network's subnet.
- The edge restores the visitor's address from `CF-Connecting-IP` for Cloudflare's ranges only, then sets `X-Real-IP`, `X-Forwarded-For`, `CF-Connecting-IP` and `X-Forwarded-Proto: https` itself; nothing the client sends in those headers passes through.
- Upstreams are resolved per request, so the edge starts and keeps serving the others while one product is down (that hostname answers `502`). A hostname no site declares gets its TLS handshake rejected. Port 80 serves ACME challenges from `/opt/lumina-edge/acme` and redirects everything else to HTTPS. `/login/` of Lúmina OS is limited to 10 requests a minute per address (burst 5).
- Change it with a PR here, then on the VPS: `cd /opt/luminaw-os/production && git pull && bash deploy/scripts/deploy-edge.sh`. The script creates missing networks, refuses to continue if a certificate a site names is missing, validates the configuration with `nginx -t` in a throwaway container, then brings the edge up and reloads it. `--check` validates without changing anything.
- Adding a product: a site file and a network (with its subnet) in `deploy-edge.sh` and `edge/compose.yml`; the product joins that network with a fixed alias and publishes no host port.

### Edge certificates

Certificates live in the host's `/etc/letsencrypt` (mounted read-only), one per hostname at `live/<hostname>/`. Cloudflare proxies every hostname with SSL/TLS mode Full (strict). Issue a new one once the edge is up (port 80 is the edge's, which serves the challenge directory):

```bash
sudo certbot certonly --webroot -w /opt/lumina-edge/acme -d os.luminaw.co
bash deploy/scripts/deploy-edge.sh
```

Renewal runs weekly from cron (`install-cron.sh`) and reloads the edge. Certificates first issued in `--standalone` mode keep that mode in `/etc/letsencrypt/renewal/<hostname>.conf`; switch them once with `sudo certbot certonly --webroot -w /opt/lumina-edge/acme -d <hostname> --force-renewal`.

### Moving ports 80 and 443 to the edge (one time)

Today TerraCore's production nginx (or a host nginx, as OKroot's docs describe) owns 80 and 443. The move takes a short maintenance window for every hostname on the VPS. In this order:

1. **Find the current owner:** `sudo ss -ltnp '( sport = :80 or sport = :443 )'` and `docker ps --format '{{.Names}} {{.Ports}}' | grep -E ':(80|443)->'`. Write down what serves each hostname and which certificate it uses; that is the rollback.
2. **Prepare, no downtime:** deploy Lúmina OS staging and production (section "Deployment"). Merge and deploy the behind-edge change of TerraCore (terracore-back) and point OKroot at the edge (`OKROOT_EDGE_NETWORK=okroot-edge`, `OKROOT_EDGE_ALIAS=okroot-prod-nginx` / `okroot-stg-nginx`), each only as far as it can go without releasing 80 and 443. In Cloudflare, add proxied DNS records for `os.luminaw.co` and `os-stg.luminaw.co` pointing at the VPS.
3. **Certificates:** `bash deploy/scripts/deploy-edge.sh --check` lists every missing one. Copy or issue them before the window; any not yet issued (for example `os.luminaw.co`, `stg.terracoreapp.co`) are issued inside the window with `sudo certbot certonly --standalone -d <hostname>` while port 80 is free.
4. **Window:** stop the current owner of 80 and 443 (TerraCore: deploy its behind-edge release, which stops publishing them; a host nginx: `sudo systemctl disable --now nginx`), issue the missing certificates in standalone mode, then `bash deploy/scripts/deploy-edge.sh`.
5. **Verify** through Cloudflare: `https://os.luminaw.co/login/`, `https://app.terracoreapp.co/api/v1/health/`, `https://stg.terracoreapp.co/api/v1/health/`, `https://app.okroot.co/`, `https://stg.okroot.co/`.
6. **Cloudflare cleanup:** delete the Origin Rule that sends `stg.terracoreapp.co` to port 2053 (staging now arrives on 443 like everything else); later, the Mikairo staging rule to 8443 once Mikairo moves behind the edge.

Rollback: `docker compose -f deploy/edge/compose.yml down`, then start the previous owner again (TerraCore's previous digest with `deploy.sh`, or `sudo systemctl enable --now nginx`).

## Access

A new account needs a role: in Django admin, open the user and add exactly one of the groups `os-viewer`, `os-analyst` or `os-admin`. Superusers already have every permission. Who did what is in Django admin under Audit events.

Recovery commands run inside the web container (`docker exec -it luminaw-os-<env>-web-1 python manage.py ...`):

- Lost or replaced phone: `python manage.py reset_mfa <username>` removes the user's authenticator devices; their next sign-in enrols a new one. Confirm the person's identity out of band first.
- Locked username after too many wrong passwords: wait for the cool-off, or run `python manage.py axes_reset_username <username>`. `python manage.py axes_list_attempts` shows recent failures.

Do not use `load_portfolio_data` in production. Do not store credentials in Tool Links or in the database; the password manager is the credential system of record.

## Product integrations

The pulls run in the `sync` service of the same Compose project and image, so they ship with the web service: it runs `python manage.py sync_integrations due` every 5 minutes; a failed tick is logged and the next one runs anyway.

1. Generate the signing key on a trusted machine: `python manage.py integrations_signing_key --generate` prints an Ed25519 private key. Store it as `INTEGRATIONS_SIGNING_KEY` with a new `INTEGRATIONS_SIGNING_KEY_ID` (for example `lumina-os-prod-2026-12`), then delete the output. Each environment has its own key.
2. Set `INTEGRATIONS_ENVIRONMENT` (`stg` or `prod`), the two signing variables and the Cloudflare Access service token (`INTEGRATIONS_CF_ACCESS_CLIENT_ID`, `INTEGRATIONS_CF_ACCESS_CLIENT_SECRET`) in `deploy/.env.<env>`; `web` and `sync` read the same file.
3. Give the producer the public half: `python manage.py integrations_signing_key` (`docker exec luminaw-os-<env>-web-1 python manage.py integrations_signing_key`) prints `{"<kid>": "<public key PEM>"}` for its `INTERNAL_COMMERCIAL_PUBLIC_KEYS`, with `INTERNAL_COMMERCIAL_AUDIENCE=<product>:<env>` and `INTERNAL_COMMERCIAL_ISSUER=lumina-os:<env>`.
4. Redeploy the environment (`deploy-app.sh`) so `web` and `sync` pick up the variables.
5. In Django admin, add a Product source: slug equal to the product's `/meta` name (for example `mikairo`), the HTTPS base URL ending in `/internal/commercial/v1`, and enable it. Run `python manage.py sync_integrations meta --source <slug>` once to confirm the handshake.
6. Watch `/integrations/` and the sync logs (`docker logs -f luminaw-os-<env>-sync-1`). `integrations.stale` (no event pull for 30 minutes), `integrations.drift` (more than 0.5 percent of accounts corrected) and `integrations.circuit_open` (five failed ticks in a row; the source pauses for 30 minutes) are the lines to alert on.

Recovery:

- Replay events after a suspected gap: `python manage.py sync_integrations events --source <slug> --from-start`. Events are applied once, so a replay is safe.
- Force a reconciliation now: `python manage.py sync_integrations full --source <slug>`.
- Rotate the key: add the new public key to the producer next to the old one, switch `INTEGRATIONS_SIGNING_KEY` and `INTEGRATIONS_SIGNING_KEY_ID` in `deploy/.env.<env>` and redeploy, then remove the old public key from the producer.
- Roll back: stop the sync service (`docker stop luminaw-os-<env>-sync-1`) or disable the source. The replica tables stay; no product is affected.

## Backup

`deploy/scripts/backup-db.sh <env>` runs from cron at 03:15 (prod) and 03:25 (stg) UTC: `pg_dump --format=custom` from the environment's `db` container into `/opt/backups/luminaw-os/<env>/daily/` (kept 14 days), plus a Sunday copy in `weekly/` (kept 8 weeks). Files are mode 600 and the log is `/var/log/luminaw-os-cron.log`. Run it by hand the same way.

Not done yet: an encrypted copy outside the VPS. Until it exists, losing the VPS loses the backups too. A backup is not verified until it has been restored into an isolated database.

## Restore

1. Stop application writes or direct traffic to maintenance mode.
2. Create an empty target database with the expected owner.
3. Restore the backup.

```bash
docker exec luminaw-os-<env>-db-1 createdb -U luminaw_os luminaw_os_restore
docker exec -i luminaw-os-<env>-db-1 pg_restore -U luminaw_os --no-owner --dbname=luminaw_os_restore < /opt/backups/luminaw-os/<env>/daily/<file>.dump
```

4. Point an isolated application environment to the restored database.
5. Sign in, open Home, TerraCore, an opportunity, and a process guide to verify the restore.
6. Switch production only after the verification owner confirms the restored data and application behavior.
