# Infrastructure and security state

> Last update: 2026-12-06
> Source: changes made and verified on the servers, Hostinger, Cloudflare and GitHub on 2026-12-05.
> This file never holds a secret value, an address or an account identifier: it names where each credential lives. The details are in the Hostinger and Cloudflare dashboards.

## Hosts

| Host | Hostinger VM | Role |
|---|---|---|
| `srv1980758` | 1980758 | Production VPS: shared edge (`deploy/edge`), TerraCore, OKroot, Mikairo and Lúmina OS stacks, the four deploy runners (`terracore-vps`, `okroot-vps`, `lumina-os-vps`, `mikairo-vps`) |
| `srv1986413` | 1986413 | Build host: JIT build runners (listeners `gha-listener-{terracore,mikairo,lumina-w}` and their `-2` slots) and n8n (`dev-agent.luminaw.co`) |

Lúmina OS has no staging environment. `/opt/luminaw-os/staging` on the VPS is a leftover.

## Network exposure

### Production VPS

- Hostinger firewall `cloudflare-only-web` (id 419026), active since 2026-12-05 18:22 UTC. Rules: ICMP from anywhere, TCP 80 to 2087 only from the Cloudflare ranges (<https://www.cloudflare.com/ips/>, IPv4 and IPv6). Everything else is dropped.
- Before it, the VPS had no firewall (`ufw` inactive, no Hostinger firewall): every site answered on the IP with the right `Host` header, bypassing Cloudflare.
- Verified after activation: `app.terracoreapp.co`, `stg.terracoreapp.co`, `app.mikairo.co`, `app.okroot.co`, `stg.okroot.co` and `os.luminaw.co` load through Cloudflare; web ports on the origin IP time out; SSH and outbound traffic (GitHub, GHCR) work; the four deploy runners stay online; `certbot renew --dry-run` passes (webroot through the shared edge).
- When Cloudflare publishes new ranges, add them to firewall 419026 and sync it, and also to the edges' real-IP lists (next section).

### Cloudflare and origin TLS (2026-12-06)

- SSL mode "Full (strict)" on the four zones (`terracoreapp.co`, `okroot.co`, `mikairo.co`, `luminaw.co`). Every origin serves a Let's Encrypt certificate except `stg.terracoreapp.co`, which serves a Cloudflare Origin CA certificate (valid to 2041; key generated on the VPS, in `/opt/terracore/certs/staging`, previous self-signed one kept in `staging.bak-20261206`). Let's Encrypt HTTP-01 cannot validate that hostname because Cloudflare sends it to the TLS-only port 2053.
- WAF: rate limiting rule `login brute force` on every zone (POST whose path contains `login` or `/token`, 5 requests per 10 seconds per IP, block 10 seconds; verified: the 7th attempt gets 429, error 1015). Cloudflare Free Managed Ruleset on. Bot Fight Mode on, except on `luminaw.co`, where it would block the Slack webhooks to `dev-agent.luminaw.co`.
- Visitor IP: every product now sees the visitor's address, not Cloudflare's, so the backends' own login throttles count per visitor. `shared-edge` takes `CF-Connecting-IP` only from the Cloudflare ranges (`snippets/cloudflare-real-ip.conf`, included by the TerraCore, Lúmina OS and, since 2026-12-06, Mikairo sites); `okroot-edge` (ports 2083 and 2087, `/opt/okroot/edge/nginx.conf`, outside any repository) has the same ranges inline since 2026-12-06. Both lists are hardcoded: refresh them when Cloudflare changes its ranges. Backups of the edited files end in `.bak-20261206`.

### Build host

- Hostinger firewall `build-host-ssh-n8n` (id 419032): ICMP only since 2026-12-06 (SSH and ICMP from 2026-12-05 18:36 UTC). The JIT build runners only make outbound connections.
- n8n is reached only through Cloudflare Tunnel `dev-agent-n8n`. The tunnel credentials are in `/etc/cloudflared-n8n` on the build host. The `cloudflared` service replaced Caddy in `/home/deploy/n8n/docker-compose.yml` (previous file kept as `docker-compose.yml.bak-20261205-caddy`). The hostname is unchanged, so n8n needed no change.
- Cloudflare Access (Zero Trust):
  - `n8n editor`: the whole host, Allow for the owner's email, one-time PIN login.
  - `n8n webhooks`: path `webhook/*`, Bypass for everyone, so Slack keeps delivering. The two active workflows (`slack-slash-issue`, `slack-issue-submit`) verify Slack's signature and answer `401` to unsigned calls.
- Root SSH with the temporary key used for the runner work no longer works (revoked). Administration uses the `deploy` user (docker group) over SSH through the tunnel (see "SSH access").

### SSH access

Since 2026-12-06 port 22 is closed on both hosts: SSH reaches them only through Cloudflare Tunnels, behind Cloudflare Access.

| Host | Hostname | Tunnel | cloudflared |
|---|---|---|---|
| Production VPS | `ssh-prod.luminaw.co` | `prod-vps-ssh` | container `cloudflared-ssh` (host network), config in `/etc/cloudflared-ssh` |
| Build host | `ssh-build.luminaw.co` | `build-host-ssh` | container `cloudflared-ssh` (host network), config in `~deploy/cloudflared-ssh` |

- Cloudflare Access app `SSH servers` covers both hostnames: Allow for the owner's email, one-time PIN login.
- Client: install `cloudflared` from Cloudflare's package repository and add to `~/.ssh/config`, per host, `ProxyCommand cloudflared access ssh --hostname %h`. The first connection opens the Access login in the browser; the token is kept in `~/.cloudflared`.
- Keys: `deploy` on the VPS accepts only the owner's admin key, rotated on 2026-12-06; root accepts only the owner's personal key. The CI deploy keys and the GitHub secrets that held them (`HOSTINGER_SSH_KEY`, `HOSTINGER_SSH_KEY_STG`, `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`) were deleted on 2026-12-06; no workflow deploys over SSH. Previous `authorized_keys` files are kept as `authorized_keys.bak-20261206`.
- If the tunnel or Access fails: the Hostinger browser terminal of each VM.

## Backups

All database and volume backups are encrypted before they touch the disk and copied off the VPS to Cloudflare R2, bucket `lumina-w-backups`. The R2 token is scoped to that bucket (Object Read and Write); the owner entered it into the rclone remote `r2` in `/home/deploy/.config/rclone/rclone.conf` (mode 600) on the VPS.

| What | When (UTC, `deploy` crontab) | Tool | Local copy | R2 |
|---|---|---|---|---|
| Lúmina OS production database | 03:15 | `deploy/scripts/backup-db.sh prod` (gpg) | `/opt/backups/luminaw-os/prod/` | `luminaw-os/prod/` |
| Mikairo, OKroot (production and staging), TerraCore (production and staging) databases | 04:30 | `~deploy/bin/db-backup.sh` (age) | `/opt/backups/encrypted/<container>/` | `db/<container>/` |
| TerraCore media volumes (`terracore_prod_media_data`, `terracore_prod_private_media`) | 04:40 | `~deploy/bin/volume-backup.sh` (age) | `/opt/backups/encrypted/volumes/<volume>/` | `volumes/<volume>/` |

- Retention: 30 days, local and R2, for `db-backup.sh` and `volume-backup.sh`; Lúmina OS keeps its own policy (`docs/operations.md`, "Backup"). Log: `~deploy/db-backup.log` and `~deploy/luminaw-os-cron.log`.
- One-off encrypted dumps of the seven databases taken on 2026-12-05 are in R2 under `manual/20261205/`.
- Mikairo's own `deploy/scripts/backup-db.sh` stops on production because its `.env.prod` lacks `INTERNAL_GATEWAY` (production was deployed by hand), so `db-backup.sh` covers Mikairo. `BACKUP_AGE_RECIPIENT` and `BACKUP_REMOTE` are set in that `.env.prod` for when the script runs.
- Removed on 2026-12-05 at the owner's request: TerraCore's unencrypted `ops/backup-all.sh` cron at 02:00 and its plaintext files in `/opt/backups/{terracore,postgres,media}`. The previous crontab is in `~deploy/crontab.bak-20261205`. OKroot's deploy-time dumps in `/opt/backups/okroot` were age-encrypted on 2026-12-06 (plaintext shredded), and okroot-back #120 makes `ops/backup-pg.sh` write only encrypted dumps (`okroot-<timestamp>.sql.gz.age`, public key `/etc/lumina-w-backups/age-backups.pub`); `ops/restore-pg.sh` refuses them, decrypt off the server first.
- Hostinger also keeps weekly backups of the whole VPS.

### Keys

- `age-backups.key` (age, Mikairo, OKroot, TerraCore and volumes) and `luminaw-os-backup-private.asc` (gpg, Lúmina OS) are the private keys. They were created on the owner's machine, never on the VPS, and the owner stores them in her password manager. Without them no backup can be read.
- The VPS holds only the public keys: `/home/deploy/.config/lumina-w-backups/age-backups.pub` and `/home/deploy/luminaw-os-backup-public.asc`.

### Restore test

On 2026-12-05 the TerraCore production dump was downloaded from R2, decrypted off the VPS and restored into a throwaway PostgreSQL 17: 67 tables, no errors. The Mikairo (45 tables) and Lúmina OS (32 tables) dumps were decrypted and listed with `pg_restore --list`. Repeat a full restore at least every 6 months.

## GitHub

- Runner groups (org `lumina-w`): the deploy groups accept public repositories but only the listed workflows. `okroot-deploy` had `restricted_to_workflows` on with an empty list, which blocked every okroot deploy; on 2026-12-05 its list was restored to okroot-back `cd-production.yml` on `stg` and `main` and `deploy-on-dispatch.yml` on `dev`, `stg` and `main`. Build groups accept private repositories only.
- `luminaw-page` and `wavival-coding-config` became public on 2026-12-05 (no runner of their own); their jobs run on `ubuntu-latest` (luminaw-page #45, wavival-coding-config #8). Fork pull requests need approval from any outside contributor. Their full history was scanned for secrets first.
- The public `*-docs` history was not rewritten: the only sensitive value in it is the VPS IP, which current files of public repos also hold, and the firewall now makes it harmless.

## Open items

1. A real Slack slash command through the tunnel, end to end.
2. SAST and DAST of the product backends (tenant isolation, IDOR, permissions).
3. Mikairo's CD on `stg` and `main` skips every deploy (SSH deploy gated by `VPS_DEPLOY_ENABLED`); the runner-based deploy is on `dev` (mikairo-back #60). See the roadmap.
