#!/usr/bin/env bash
# Daily PostgreSQL backup of one environment, kept 14 days (daily) and 8 weeks
# (Sunday copy). Run by cron (deploy/scripts/install-cron.sh).
# Usage: deploy/scripts/backup-db.sh <stg|prod>
set -euo pipefail

ENVIRONMENT="${1:?usage: backup-db.sh <stg|prod>}"
case "$ENVIRONMENT" in stg|prod) ;; *) echo "environment must be stg or prod" >&2; exit 2 ;; esac
DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$DEPLOY_DIR/.env.$ENVIRONMENT"
ROOT="${LUMINAW_OS_BACKUP_ROOT:-/opt/backups/luminaw-os}/$ENVIRONMENT"
case "$ENVIRONMENT" in stg) LONG=staging ;; prod) LONG=production ;; esac
CONTAINER="luminaw-os-$LONG-db-1"

db="$(sed -n 's/^POSTGRES_DB=//p' "$ENV_FILE" | tail -n 1)"
user="$(sed -n 's/^POSTGRES_USER=//p' "$ENV_FILE" | tail -n 1)"
install -d -m 700 "$ROOT/daily" "$ROOT/weekly"

umask 077
file="$ROOT/daily/luminaw-os-$ENVIRONMENT-$(date -u +%Y%m%dT%H%M%SZ).dump"
docker exec "$CONTAINER" pg_dump -U "$user" -d "$db" --format=custom > "$file.partial"
mv "$file.partial" "$file"
[ "$(date -u +%u)" = 7 ] && cp "$file" "$ROOT/weekly/"

find "$ROOT/daily" -name '*.dump' -mtime +14 -delete
find "$ROOT/weekly" -name '*.dump' -mtime +56 -delete
echo "backup written: $file ($(stat -c %s "$file") bytes)"
