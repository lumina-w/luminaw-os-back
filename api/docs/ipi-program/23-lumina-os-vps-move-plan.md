# Lúmina OS: move from Railway to the VPS

Date: 02-12-2026. Owner decision (02-12-2026): Lúmina OS leaves Railway and runs
on the shared VPS. Its repo owns the shared edge, which takes the VPS's main IP
(ports 80 and 443). TerraCore, Mikairo and OKroot sit behind the edge on their
own edge networks, as OKroot already does. This document covers the Lúmina OS
move and records the product steps; the products' own changes belong to their
repos and sessions.

## Current state (read 02-12-2026)

| Item | State |
|---|---|
| Lúmina OS production | Railway project `luminaw-os`: service `luminaw-os` (auto-deploys from `main`, last deploy 15-11-2026) and a `Postgres` service. Cloudflare proxies `os.luminaw.co` to it |
| luminaw-os `main` | `517f3a6` (Railway runtime). `dev` carries the VPS deployment, the edge and the integrations app |
| VPS ports 80/443 | `terracore-nginx`, which also serves Mikairo through `mikairo-edge` |
| Shared edge | Not installed (`/opt/shared-edge` has old nginx files, no compose project) |
| Networks | `terracore-edge` 172.30.10.0/24 (no members), `mikairo-edge` 172.30.30.0/24, `okroot-edge` on 172.16.1.0/24 (must move to 172.30.20.0/24), no `luminaw-os-edge` or `luminaw-os-mikairo` |

## Rehearsal (02-12-2026)

- Dump: Railway's Postgres has no public endpoint, so the dump runs inside its
  container (`railway ssh -s Postgres -- pg_dump --format=custom ... | base64`),
  read-only. 62 KB: 1 user, 1 product, 1 external link, 1 session, Django
  tables. Railway runs PostgreSQL 18.6.
- Restored into a throwaway PostgreSQL 18 and migrated with the `dev` image:
  every migration up to `os_ui.0006` and `integrations.0004` applied, rows
  intact. The dump was shredded afterwards.
- Gap found: `deploy/app/compose.yml` uses PostgreSQL 16, and a PostgreSQL 18
  custom dump (format 1.16) cannot be read by `pg_restore` 16. Either move the
  VPS stack to PostgreSQL 18 before the first deploy (no data on the VPS yet,
  so no upgrade cost) or dump as plain SQL. Recommended: PostgreSQL 18.

## Blocking dependency

The edge can only take 80/443 once `terracore-nginx` releases them, which
happens when TerraCore's behind-edge release (terracore-back #308, merged into
`dev`) reaches `main`. Mikairo is served by `terracore-nginx` today, so it moves
behind the edge in the same window. Expected downtime for TerraCore and Mikairo:
about one minute (shared-edge plan v3, step 4).

## Steps

### A. Preparation (no downtime)

1. Promote luminaw-os `dev -> stg -> main` only after step A4: `main`
   redeploys Railway. Before merging `main`, disconnect the Railway service
   from GitHub (Railway, service settings, Source) so production stays on the
   current Railway build until the cutover.
2. Root on the VPS: create `luminaw-os-edge` (172.30.40.0/24) and
   `luminaw-os-mikairo` (172.30.50.0/24); recreate `okroot-edge` on
   172.30.20.0/24 with its members detached (OKroot session, short OKroot
   interruption). `sudo bash deploy/scripts/deploy-edge.sh --check` must pass.
3. As `deploy`: checkouts `/opt/luminaw-os/production` (`main`) and
   `/opt/luminaw-os/staging` (`stg`), `deploy/.env.prod` and `deploy/.env.stg`
   (mode 600), GHCR read-only login (`deploy/docs/operations.md`, "Deployment").
4. GitHub repository settings of `lumina-w/luminaw-os` (Settings, Secrets and
   variables, Actions; no environments on the Free plan): variables
   `VPS_HOST`, `VPS_USER=deploy`, `LUMINAW_OS_REPO_PATH_STG=/opt/luminaw-os/staging`,
   `LUMINAW_OS_REPO_PATH_PROD=/opt/luminaw-os/production`; secrets
   `VPS_SSH_KEY` (a key only for this repo) and `VPS_KNOWN_HOSTS`. Then
   `DEPLOY_ENABLED_STG=true`; `DEPLOY_ENABLED_PROD=true` after step B.
5. Rehearsal: dump the Railway database (`pg_dump --format=custom`), restore
   it into the VPS production stack, run migrations through the deploy, check
   row counts per table against Railway. Delete the rehearsal dump with
   `shred -u`.

### B. Window

1. Freeze writes on Railway (owner stops using it; optionally scale the
   service to zero after the final dump).
2. Final dump from Railway, restore on the VPS production database, deploy
   the `main` image by digest, compare row counts.
3. TerraCore: merge its release to `main` (owner); its CD recreates nginx
   without 80/443.
4. Root: `sudo bash deploy/scripts/deploy-edge.sh --skip-missing-tls`, issue
   certificates for `os.luminaw.co` and `os-stg.luminaw.co` (webroot), migrate
   certbot renewals of the other hostnames to `/opt/shared-edge/acme`, then
   `sudo bash deploy/scripts/deploy-edge.sh`.
5. DNS (Cloudflare, proxied): `os.luminaw.co` A `77.37.49.224` replacing the
   Railway target; create `os-stg.luminaw.co` A `77.37.49.224`.
6. Checklist: `os.luminaw.co/login/` 200 through Cloudflare, sign-in with MFA,
   data present; TerraCore and Mikairo checklist of plan v3 (200, client IP,
   `/lw-console/` 403, catch-all, ACME, 2053, `certbot renew --dry-run`).

### C. After the window

1. Backups: `deploy/scripts/install-cron.sh`, first encrypted backup and an
   off-host copy (IPI-LOS-11/12).
2. Keep Railway stopped (not deleted) for 7 days as a fallback, then delete
   the project and its database.
3. Integration: Mikairo behind the edge with `INTERNAL_NETWORK=luminaw-os-mikairo`,
   production signing key, privacy notice, flag on (doc 20).

## Rollback

| Point | Action |
|---|---|
| Before DNS change | Nothing to undo; Railway still serves |
| After DNS change | Point `os.luminaw.co` back to Railway and scale the service up; data written on the VPS meanwhile must be copied back by hand |
| Edge failure | `docker compose -f /opt/shared-edge/compose.yml down`, re-run TerraCore's CD on the previous sha (plan v3) |

## Product steps (documented, not executed by this program)

| Product | Change | Where |
|---|---|---|
| TerraCore | Behind-edge release to `main` (#308), drop host ports 80/443, join `terracore-edge` with alias `terracore-production-nginx` | terracore-back, owner merge |
| Mikairo | Deploy with `EDGE_ALIAS=mikairo-production-nginx`, leave `terracore-nginx`; later `INTERNAL_NETWORK=luminaw-os-mikairo` | mikairo-back #42 then env |
| OKroot | `okroot-edge` recreated on 172.30.20.0/24; aliases `okroot-production-nginx`, `okroot-staging-nginx` | okroot session |
| All | Certificates renewed through `/opt/shared-edge/acme` | root |
