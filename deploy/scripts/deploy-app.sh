#!/usr/bin/env bash
# Deploy one image digest of Lúmina OS to an environment, with automatic
# rollback to the previous digest when the new one does not become healthy.
# Usage: deploy/scripts/deploy-app.sh <stg|prod> <sha256:digest>
# Reads deploy/.env.<env> (mode 600, never committed; template: deploy/env.example).
set -euo pipefail

ENVIRONMENT="${1:?usage: deploy-app.sh <stg|prod> <sha256:digest>}"
DIGEST="${2:?usage: deploy-app.sh <stg|prod> <sha256:digest>}"
case "$ENVIRONMENT" in stg|prod) ;; *) echo "environment must be stg or prod" >&2; exit 2 ;; esac
[[ "$DIGEST" =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "digest must be sha256:<64 hex>" >&2; exit 2; }

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$DEPLOY_DIR/.env.$ENVIRONMENT"
STATE_FILE="$DEPLOY_DIR/.deployed-digest.$ENVIRONMENT"
[ -f "$ENV_FILE" ] || { echo "missing $ENV_FILE" >&2; exit 1; }
[ "$(stat -c %a "$ENV_FILE")" = "600" ] || { echo "$ENV_FILE must be mode 600" >&2; exit 1; }

case "$ENVIRONMENT" in stg) LONG=staging ;; prod) LONG=production ;; esac
export COMPOSE_PROJECT_NAME="luminaw-os-$LONG"
export EDGE_ALIAS="luminaw-os-$LONG-web"
export LUMINAW_OS_ENV_FILE="$ENV_FILE"
# Environment standard: the stack is told where it runs, so an env file cannot claim another environment.
export APP_ENV="$ENVIRONMENT"

# Production adds the integration sync and the private product networks
# (LW-STD-IPI ADR-013); staging has no integrations.
FILES=(-f "$DEPLOY_DIR/app/compose.yml")
NETWORKS=(luminaw-os-edge)
if [ "$ENVIRONMENT" = prod ]; then
  FILES+=(-f "$DEPLOY_DIR/app/compose.production.yml")
  NETWORKS+=(luminaw-os-mikairo)
fi
for net in "${NETWORKS[@]}"; do
  docker network inspect "$net" >/dev/null 2>&1 \
    || { echo "network $net is missing: root creates it once with sudo bash deploy/scripts/deploy-edge.sh --create-networks" >&2; exit 1; }
done

compose() {
  IMAGE_DIGEST="$1" docker compose --env-file "$ENV_FILE" "${FILES[@]}" "${@:2}"
}

wait_healthy() {
  local id status
  for _ in $(seq 1 40); do
    id="$(compose "$1" ps -q web)"
    status="$(docker inspect --format '{{.State.Health.Status}}' "$id" 2>/dev/null || true)"
    [ "$status" = healthy ] && return 0
    sleep 3
  done
  return 1
}

previous="$(cat "$STATE_FILE" 2>/dev/null || true)"

compose "$DIGEST" pull web
# The web entrypoint applies migrations before Gunicorn starts.
compose "$DIGEST" up -d --remove-orphans
if wait_healthy "$DIGEST"; then
  echo "$DIGEST" > "$STATE_FILE"
  echo "$COMPOSE_PROJECT_NAME healthy on $DIGEST"
  exit 0
fi

echo "ERROR: web did not become healthy on $DIGEST" >&2
compose "$DIGEST" logs --tail 80 web >&2 || true
if [ -n "$previous" ]; then
  echo "rolling back to $previous (migrations are forward-only: check the schema if this release added any)" >&2
  compose "$previous" up -d --remove-orphans
  wait_healthy "$previous" && echo "rolled back to $previous" >&2
fi
exit 1
