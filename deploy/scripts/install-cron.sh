#!/usr/bin/env bash
# Install the Lúmina OS cron entries for the current user (the `deploy` user):
# daily database backups of both environments. Idempotent: replaces only the
# lines tagged `# luminaw-os`. Certificate renewal is the host certbot's job
# (docs/operations.md, "Edge certificates").
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG="${LUMINAW_OS_CRON_LOG:-$HOME/luminaw-os-cron.log}"

entries="15 3 * * * bash $DEPLOY_DIR/scripts/backup-db.sh prod >> $LOG 2>&1 # luminaw-os
25 3 * * * bash $DEPLOY_DIR/scripts/backup-db.sh stg >> $LOG 2>&1 # luminaw-os"

{ crontab -l 2>/dev/null | grep -v '# luminaw-os$' || true; echo "$entries"; } | crontab -
echo "installed:"
crontab -l | grep '# luminaw-os$'
