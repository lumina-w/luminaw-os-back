# Deployment and PostgreSQL operations

## Deployment

1. Provision a PostgreSQL database and a restricted application database user.
2. Set `DATABASE_URL`, `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=false`, and the production `DJANGO_ALLOWED_HOSTS`.
3. Install Python and Node dependencies, then run `npm run css:build`.
4. Run `python manage.py migrate` exactly once for each release environment.
5. Run `python manage.py collectstatic --noinput` when the static file host requires collected assets.
6. Create the first administrator with `python manage.py createsuperuser` through a secure deployment session.
7. Serve Django through a production WSGI server and terminate TLS at the hosting platform or reverse proxy.

Do not use `load_demo_data` in production. Do not store credentials in Tool Links or in the database; the password manager is the credential system of record.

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
