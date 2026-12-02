#!/usr/bin/env bash
# Deploy the shared edge (deploy/edge): create the per-product networks, check
# every certificate a site names, validate the configuration in a throwaway
# container, then start or reload lumina-edge-nginx.
# Usage: deploy/scripts/deploy-edge.sh [--check | --networks]
#   --check     validate only, change nothing.
#   --networks  create the per-product networks and stop (products can join
#               them before the edge takes ports 80 and 443).
set -euo pipefail

EDGE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../edge" && pwd)"
ACME_ROOT="${EDGE_ACME_ROOT:-/opt/lumina-edge/acme}"
CHECK_ONLY=false
NETWORKS_ONLY=false
case "${1:-}" in
  --check) CHECK_ONLY=true ;;
  --networks) NETWORKS_ONLY=true ;;
  "") ;;
  *) echo "usage: deploy-edge.sh [--check | --networks]" >&2; exit 2 ;;
esac

# Fixed subnets: each product's proxy trusts X-Real-IP from its own subnet only.
declare -A SUBNETS=(
  [luminaw-os-edge]=172.30.10.0/24
  [terracore-edge]=172.30.11.0/24
  [mikairo-edge]=172.30.12.0/24
  [okroot-edge]=172.30.13.0/24
)

for net in "${!SUBNETS[@]}"; do
  want="${SUBNETS[$net]}"
  if have="$(docker network inspect "$net" --format '{{range .IPAM.Config}}{{.Subnet}}{{end}}' 2>/dev/null)"; then
    if [ "$have" != "$want" ]; then
      echo "WARNING: network $net exists on $have, not $want. The product behind it must trust $have." >&2
    fi
  elif [ "$CHECK_ONLY" = true ]; then
    echo "network $net is missing (would be created on $want)"
  else
    docker network create --driver bridge --subnet "$want" "$net" >/dev/null
    echo "created network $net on $want"
  fi
done
[ "$NETWORKS_ONLY" = true ] && exit 0

missing=0
while read -r cert; do
  if [ ! -s "$cert" ]; then
    echo "ERROR: missing certificate $cert" >&2
    missing=1
  fi
done < <(sed -n 's/^[[:space:]]*ssl_certificate\(_key\)\{0,1\}[[:space:]]\{1,\}\([^;]*\);.*/\2/p' "$EDGE_DIR"/sites/*.conf | sort -u)
if [ "$missing" -ne 0 ]; then
  echo "Issue the missing certificates first (docs/operations.md, \"Edge certificates\")." >&2
  exit 1
fi

# nginx -t resolves nothing at test time: every upstream is a variable.
docker run --rm \
  -v "$EDGE_DIR/nginx.conf:/etc/nginx/nginx.conf:ro" \
  -v "$EDGE_DIR/sites:/etc/nginx/sites:ro" \
  -v /etc/letsencrypt:/etc/letsencrypt:ro \
  nginx:1.31-alpine nginx -t -q
echo "edge configuration is valid"

[ "$CHECK_ONLY" = true ] && exit 0

install -d -m 755 "$ACME_ROOT"
cd "$EDGE_DIR"
# `up -d` recreates the container only when compose.yml changed; a change to
# nginx.conf or a site needs the reload.
docker compose up -d
docker exec lumina-edge-nginx nginx -s reload
echo "edge up and reloaded"
