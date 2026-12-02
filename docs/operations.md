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
