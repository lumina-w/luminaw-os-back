# Runbook: restore the database

Restores an encrypted PostgreSQL backup of Lúmina OS into a new database,
after data loss or as the restore drill that verifies a backup.

## Contents

<!-- toc -->
- [When to use it](#when-to-use-it)
- [Before you start](#before-you-start)
- [Steps](#steps)
- [Verify](#verify)
- [Roll back](#roll-back)
<!-- tocstop -->

## When to use it

- The production database lost or corrupted data and must go back to a backup.
- The restore drill: after any change to the backup procedure and at least
  every 6 months (IPI-LOS-12), since a backup is not verified until it has
  been restored.

Do not use it to undo a single bad write: the change log
(`governance.ChangeRecord`) and the audit trail are the place to start.
How backups are made is in [operations](/docs/operations.md#backup).

## Before you start

- Access needed: SSH as `deploy` on the VPS, the backup's GPG private key
  (owner's password manager, never on the VPS) and the R2 remote of
  `BACKUP_RCLONE_REMOTE` when the dump is not in `/opt/backups/luminaw-os/<env>/`.
- Impact: application writes stop while production is switched; tell the
  owner before step 1.

## Steps

1. Stop application writes or direct traffic to maintenance mode.
2. Create an empty target database with the expected owner.

   ```bash
   docker exec luminaw-os-<staging|production>-db-1 createdb -U luminaw_os luminaw_os_restore
   ```

3. Decrypt the dump on the machine that holds the private key, then copy it
   to the VPS (or fetch it from R2 with rclone first).

   ```bash
   gpg --decrypt luminaw-os-<env>-<time>.dump.gpg > restore.dump
   ```

4. Restore it and delete the plaintext dump.

   ```bash
   docker exec -i luminaw-os-<staging|production>-db-1 pg_restore -U luminaw_os --no-owner --dbname=luminaw_os_restore < restore.dump
   shred -u restore.dump
   ```

5. Point an isolated application environment to the restored database.

## Verify

1. Sign in to the isolated environment.
2. Open Home, TerraCore, an opportunity and a process guide, and check the
   data matches the backup's date.
3. Switch production only after the verification owner confirms the restored
   data and application behavior.

## Roll back

- Before the switch: drop `luminaw_os_restore` and reopen writes on the
  current database; nothing else changed.
- After the switch: point the application back to the previous database,
  which this procedure never modifies, and restart `web` and `sync`.
