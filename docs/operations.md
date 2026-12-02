# Deployment and PostgreSQL operations

## Deployment

The production target is Railway. Railway builds the committed `Dockerfile` from `main`. The image builds Tailwind CSS and collects static files. The entrypoint applies migrations before starting Gunicorn.

1. Create a Railway PostgreSQL service and a web service connected to `lumina-w/luminaw-os` on `main`.
2. Set the web service `DATABASE_URL` to the private connection URL supplied by the PostgreSQL service.
3. Set `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=false`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_CSRF_TRUSTED_ORIGINS`, `DJANGO_TRUST_X_FORWARDED_PROTO=true`, and `DJANGO_SECURE_SSL_REDIRECT=true`. After HTTPS is verified, set `DJANGO_SECURE_HSTS_SECONDS=31536000`.
4. Deploy the selected `main` commit and confirm Railway reports the `/login/` health check as healthy.
5. Create the first administrator through a secure Railway shell with `python manage.py createsuperuser`, then sign in at once: the first sign-in enrols the authenticator app, and until then anyone holding that password could enrol theirs.
6. Add `os.luminaw.co` as a Railway custom domain. In Cloudflare, create the CNAME and TXT records Railway provides, enable the proxy, and use SSL/TLS mode `Full`.

To roll back, select a previously healthy Railway deployment and redeploy it. Database migrations are forward-only in this release. If a future migration is incompatible with older code, restore a verified PostgreSQL backup before redeploying the older commit.

## Access

A new account needs a role: in Django admin, open the user and add exactly one of the groups `os-viewer`, `os-analyst` or `os-admin`. Superusers already have every permission. Who did what is in Django admin under Audit events.

Recovery commands run from a Railway shell:

- Lost or replaced phone: `python manage.py reset_mfa <username>` removes the user's authenticator devices; their next sign-in enrols a new one. Confirm the person's identity out of band first.
- Locked username after too many wrong passwords: wait for the cool-off, or run `python manage.py axes_reset_username <username>`. `python manage.py axes_list_attempts` shows recent failures.

Do not use `load_portfolio_data` in production. Do not store credentials in Tool Links or in the database; the password manager is the credential system of record.

## Product integrations

The pulls run in a separate Railway cron service built from the same repository and `Dockerfile`, so it ships with the web service.

1. Generate the signing key on a trusted machine: `python manage.py integrations_signing_key --generate` prints an Ed25519 private key. Store it as `INTEGRATIONS_SIGNING_KEY` with a new `INTEGRATIONS_SIGNING_KEY_ID` (for example `lumina-os-prod-2026-12`), then delete the output. Each environment has its own key.
2. Set `INTEGRATIONS_ENVIRONMENT` (`stg` or `prod`), the two signing variables and the Cloudflare Access service token (`INTEGRATIONS_CF_ACCESS_CLIENT_ID`, `INTEGRATIONS_CF_ACCESS_CLIENT_SECRET`) on both the web service and the cron service, plus the cron service's own `DATABASE_URL`, `DJANGO_SECRET_KEY` and `DJANGO_DEBUG=false`.
3. Give the producer the public half: `python manage.py integrations_signing_key` (in a Railway shell) prints `{"<kid>": "<public key PEM>"}` for its `INTERNAL_COMMERCIAL_PUBLIC_KEYS`, with `INTERNAL_COMMERCIAL_AUDIENCE=<product>:<env>` and `INTERNAL_COMMERCIAL_ISSUER=lumina-os:<env>`.
4. Create the cron service: start command `python manage.py sync_integrations due`, schedule `*/5 * * * *`. It runs the jobs that are due and exits.
5. In Django admin, add a Product source: slug equal to the product's `/meta` name (for example `mikairo`), the HTTPS base URL ending in `/internal/commercial/v1`, and enable it. Run `python manage.py sync_integrations meta --source <slug>` once to confirm the handshake.
6. Watch `/integrations/` and the cron logs. `integrations.stale` (no event pull for 30 minutes), `integrations.drift` (more than 0.5 percent of accounts corrected) and `integrations.circuit_open` (five failed ticks in a row; the source pauses for 30 minutes) are the lines to alert on.

Recovery:

- Replay events after a suspected gap: `python manage.py sync_integrations events --source <slug> --from-start`. Events are applied once, so a replay is safe.
- Force a reconciliation now: `python manage.py sync_integrations full --source <slug>`.
- Rotate the key: add the new public key to the producer next to the old one, switch `INTEGRATIONS_SIGNING_KEY` and `INTEGRATIONS_SIGNING_KEY_ID` on both services, then remove the old public key from the producer.
- Roll back: disable the cron service or the source. The replica tables stay; no product is affected.

## Backup

Run the backup from an environment with PostgreSQL client tools and an authenticated `DATABASE_URL`.

```bash
pg_dump "$DATABASE_URL" --format=custom --file=luminaw-os.backup
```

Store the encrypted backup outside the application host. Define retention and restore ownership before production use. A backup is not verified until it has been restored into an isolated database.

## Restore

1. Stop application writes or direct traffic to maintenance mode.
2. Create an empty target database with the expected owner.
3. Restore the backup.

```bash
createdb luminaw_os_restore
pg_restore --clean --if-exists --no-owner --dbname=luminaw_os_restore luminaw-os.backup
```

4. Point an isolated application environment to the restored database.
5. Sign in, open Home, TerraCore, an opportunity, and a process guide to verify the restore.
6. Switch production only after the verification owner confirms the restored data and application behavior.
