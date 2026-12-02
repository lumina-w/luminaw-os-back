#!/usr/bin/env bash
# Install the Lúmina OS cron entries for the current user (the `deploy` user):
# daily database backups of both environments and a weekly certificate renewal
# for the edge. Idempotent: replaces only the lines tagged `# luminaw-os`.
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG=/var/log/luminaw-os-cron.log
ACME_ROOT="${EDGE_ACME_ROOT:-/opt/lumina-edge/acme}"

entries="$(cat <<EOF
15 3 * * * bash $DEPLOY_DIR/scripts/backup-db.sh prod >> $LOG 2>&1 # luminaw-os
25 3 * * * bash $DEPLOY_DIR/scripts/backup-db.sh stg >> $LOG 2>&1 # luminaw-os
40 4 * * 1 sudo certbot renew --webroot -w $ACME_ROOT --quiet --deploy-hook 'docker exec lumina-edge-nginx nginx -s reload' >> $LOG 2>&1 # luminaw-os
EOF
)"

{ crontab -l 2>/dev/null | grep -v '# luminaw-os$' || true; echo "$entries"; } | crontab -
echo "installed:"
crontab -l | grep '# luminaw-os$'
