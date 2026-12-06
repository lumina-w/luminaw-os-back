#!/usr/bin/env bash
# Deploy one image digest of the Lúmina OS front (luminaw-os-front) to
# production, with automatic rollback to the previous digest when the new one
# does not become healthy. Lúmina OS has no staging, so there is no environment
# argument.
# Usage: deploy/scripts/deploy-front.sh <sha256:digest>
set -euo pipefail

DIGEST="${1:?usage: deploy-front.sh <sha256:digest>}"
[[ "$DIGEST" =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "digest must be sha256:<64 hex>" >&2; exit 2; }

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STATE_FILE="$DEPLOY_DIR/.deployed-front-digest.prod"
FILES=(-f "$DEPLOY_DIR/front/compose.yml")

docker network inspect luminaw-os-edge >/dev/null 2>&1 \
  || { echo "network luminaw-os-edge is missing: root creates it once with sudo bash deploy/scripts/deploy-edge.sh --create-networks" >&2; exit 1; }

compose() {
  FRONT_IMAGE_DIGEST="$1" docker compose "${FILES[@]}" "${@:2}"
}

wait_healthy() {
  local id status
  for _ in $(seq 1 20); do
    id="$(compose "$1" ps -q front)"
    status="$(docker inspect --format '{{.State.Health.Status}}' "$id" 2>/dev/null || true)"
    [ "$status" = healthy ] && return 0
    sleep 3
  done
  return 1
}

previous="$(cat "$STATE_FILE" 2>/dev/null || true)"

compose "$DIGEST" pull front
compose "$DIGEST" up -d --remove-orphans
if wait_healthy "$DIGEST"; then
  echo "$DIGEST" > "$STATE_FILE"
  echo "luminaw-os-production-front healthy on $DIGEST"
  exit 0
fi

echo "ERROR: front did not become healthy on $DIGEST" >&2
compose "$DIGEST" logs --tail 80 front >&2 || true
if [ -n "$previous" ]; then
  echo "rolling back to $previous" >&2
  compose "$previous" up -d --remove-orphans
  wait_healthy "$previous" && echo "rolled back to $previous" >&2
fi
exit 1
