#!/usr/bin/env bash
# Daily PostgreSQL backup of one environment (LW-STD-IPI IPI-LOS-11, IPI-LOS-12).
# The dump is encrypted to a public key while it streams, so no plaintext copy
# ever touches the disk, and the encrypted file is copied to Cloudflare R2.
# Local copies are kept 14 days (daily) and 8 weeks (Sunday copy); the R2
# bucket enforces the same retention with lifecycle rules.
# Run by cron (deploy/scripts/install-cron.sh).
# Usage: deploy/scripts/backup-db.sh <stg|prod>
#
# Reads from deploy/.env.<env>:
#   BACKUP_GPG_RECIPIENT_FILE  public key (ASCII armour) that encrypts backups;
#                              its private key never lives on the VPS
#   BACKUP_RCLONE_REMOTE       rclone destination, e.g. r2:luminaw-os-backups/prod
#   BACKUP_RCLONE_CONFIG       optional rclone config path (default: rclone's own)
set -euo pipefail

ENVIRONMENT="${1:?usage: backup-db.sh <stg|prod>}"
case "$ENVIRONMENT" in stg|prod) ;; *) echo "environment must be stg or prod" >&2; exit 2 ;; esac
DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${LUMINAW_OS_ENV_FILE:-$DEPLOY_DIR/.env.$ENVIRONMENT}"
ROOT="${LUMINAW_OS_BACKUP_ROOT:-/opt/backups/luminaw-os}/$ENVIRONMENT"
case "$ENVIRONMENT" in stg) LONG=staging ;; prod) LONG=production ;; esac
CONTAINER="luminaw-os-$LONG-db-1"

env_value() { sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1; }

db="$(env_value POSTGRES_DB)"
user="$(env_value POSTGRES_USER)"
key="$(env_value BACKUP_GPG_RECIPIENT_FILE)"
remote="$(env_value BACKUP_RCLONE_REMOTE)"
rclone_config="$(env_value BACKUP_RCLONE_CONFIG)"

if [ -z "$key" ] || [ ! -r "$key" ]; then
  echo "error: BACKUP_GPG_RECIPIENT_FILE is not a readable public key; refusing to write an unencrypted backup" >&2
  exit 1
fi

install -d -m 700 "$ROOT/daily" "$ROOT/weekly"
umask 077
name="luminaw-os-$ENVIRONMENT-$(date -u +%Y%m%dT%H%M%SZ).dump.gpg"
file="$ROOT/daily/$name"
gnupg_home="$(mktemp -d)"
trap 'rm -rf "$gnupg_home"; rm -f "$file.partial"' EXIT

docker exec "$CONTAINER" pg_dump -U "$user" -d "$db" --format=custom \
  | gpg --batch --quiet --homedir "$gnupg_home" --trust-model always \
      --recipient-file "$key" --encrypt --output "$file.partial"
mv "$file.partial" "$file"
weekly=""
if [ "$(date -u +%u)" = 7 ]; then
  cp "$file" "$ROOT/weekly/"
  weekly=1
fi

find "$ROOT/daily" -name '*.dump.gpg' -mtime +14 -delete
find "$ROOT/weekly" -name '*.dump.gpg' -mtime +56 -delete
echo "backup written: $file ($(stat -c %s "$file") bytes, encrypted)"

if [ -z "$remote" ]; then
  echo "error: BACKUP_RCLONE_REMOTE is not set; the backup exists only on this VPS (IPI-LOS-12)" >&2
  exit 1
fi
rclone_args=(--quiet)
[ -n "$rclone_config" ] && rclone_args+=(--config "$rclone_config")
rclone copyto "${rclone_args[@]}" "$file" "$remote/daily/$name"
[ -n "$weekly" ] && rclone copyto "${rclone_args[@]}" "$file" "$remote/weekly/$name"
echo "backup copied: $remote/daily/$name"
